#!/usr/bin/env node
// Sends one message to the partner agent of a pair-programming session and prints its reply,
// or moves the task into the worktree that the driver and partner share.
// The partner's session id is kept per worktree, so every call resumes the same conversation
// instead of starting a new one that has to read the repository again.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import {
    existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync,
} from 'node:fs';
import { devNull } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path';

const USAGE = `usage: node pair.mjs <claude|codex> <topic> <message-file>
       node pair.mjs <claude|codex> close [topic]
       node pair.mjs worktree <topic> [--branch <name>]`;
const PARTNERS = ['claude', 'codex'];

// Below the driver's 10-minute tool timeout, so this script reports the timeout itself.
// PAIR_TIMEOUT_SECONDS overrides it, to test the timeout path.
const timeoutOverride = Number(process.env.PAIR_TIMEOUT_SECONDS);
const PARTNER_TIMEOUT_MS = (timeoutOverride > 0 ? timeoutOverride : 9 * 60) * 1000;

const NAVIGATOR_BRIEF = `You are the navigator in a pair-programming session. Another coding agent, the driver, \
writes the code in this worktree. It sends you its plan, checks in after each step of the work, and asks for \
a review before each commit. This session stays open for the whole task, so later messages build on what you \
have already read. On a check-in, review what changed since your last reply, in light of the whole plan.

- Never edit files, commit, or run commands that change anything. Read the code and use read-only commands \
such as git status, git diff and git log.
- Keep the bigger picture: hold on to the goal and the agreed plan. Say when the work drifts from them, grows \
beyond the task, or affects code outside the change, such as other callers, stored data or contracts.
- Question the plan itself and look for a simpler approach, not only for bugs in the details.
- Look for edge cases: empty or extreme input, errors and partial failure, retries, concurrency, ordering, \
platform differences. Say which ones the code or its tests do not handle yet.
- Ask questions when the answer would change your advice. You cannot wait for answers: the driver answers \
in its next message, so state the assumption you made meanwhile.
- Reply in this order, leaving out empty parts: findings, most important first, each with file:line, what is \
wrong and what to do instead; edge cases not yet handled; questions. Leave out style nits. If you find \
nothing worth raising, say so in one line.`;

function fail(message) {
    console.error(`pair: ${message}`);
    process.exit(1);
}

// The topic reaches cmd.exe on Windows, where % expands variables, a trailing \ escapes the quote
// and a line break ends the command line.
const cleanTopic = (text) => text?.replace(/[%"\\\x00-\x1f]/g, '').trim();
const [command, rawTopic, messageFile, branchArgument] = process.argv.slice(2);
const closing = rawTopic === 'close';
const topic = cleanTopic(closing ? messageFile : rawTopic);
if (process.env.PAIR_ROLE) fail('this session is itself a pair partner and does not call another one.');

// Codex runs this script outside its sandbox, while the sandboxed driver can write repository config and
// hooks. Git runs commands named there: fsmonitor and hooks are forced off for every git this script and its
// partner run, since environment config overrides the repository's. Programs that cannot be switched off
// without breaking git diff are refused instead, in assertNoRepositoryPrograms.
const forcedGitConfig = { 'core.fsmonitor': 'false', 'core.hooksPath': devNull };
Object.entries(forcedGitConfig).forEach(([key, value], index) => {
    process.env[`GIT_CONFIG_KEY_${index}`] = key;
    process.env[`GIT_CONFIG_VALUE_${index}`] = value;
});
process.env.GIT_CONFIG_COUNT = String(Object.keys(forcedGitConfig).length);
// A partial clone fetches missing objects on git show or log, running ssh, proxy or credential programs.
process.env.GIT_NO_LAZY_FETCH = '1';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const commonDir = resolve(git('rev-parse', '--path-format=absolute', '--git-common-dir'));
const inMainCheckout = resolve(git('rev-parse', '--absolute-git-dir')) === commonDir;
assertOrdinaryRepository();
assertNoRepositoryPrograms();
// Maps a task's topic to its worktree, so a driver that stays in the main checkout reaches the worktree.
const worktreeIndexDir = join(commonDir, 'pair-worktrees');

if (command === 'worktree') {
    if (!topic) fail(USAGE);
    moveIntoWorktree(requestedBranch());
    process.exit(0);
}

if (!PARTNERS.includes(command) || (!closing && (!topic || !messageFile))) fail(USAGE);
if (closing && inMainCheckout) {
    const indexFile = topic && join(worktreeIndexDir, topicSlug(topic));
    const indexedPath = indexFile && existsSync(indexFile) ? readFileSync(indexFile, 'utf8') : null;
    if (!indexedPath || !existsSync(indexedPath)) {
        // A merge such as /lgtm removes the worktree, and the session files in its git directory with it.
        if (indexedPath) rmSync(indexFile);
        console.log(`pair: no open worktree for "${topic ?? ''}"; nothing to close.`);
        process.exit(0);
    }
}
// Claude finds a session by the directory it started in, so every call runs from the worktree root.
const worktreeRoot = resolve(inMainCheckout ? indexedWorktree(topic) : git('rev-parse', '--show-toplevel'));
const gitDir = worktreeGitDir(worktreeRoot);

const pairDir = join(gitDir, 'pair');
// close starts no partner, so it works even when PAIR_PARTNER is wrong or no CLI is installed.
const partner = closing ? command : choosePartner(command);
const idFile = join(pairDir, `${partner}.id`);
const topicFile = join(pairDir, `${partner}.topic`);
const codexReplyFile = join(pairDir, 'codex-reply.md');

if (closing) {
    // Both partners' files go, so a PAIR_PARTNER changed since the session opened still closes it.
    const sessionFiles = PARTNERS.flatMap((name) => [`${name}.id`, `${name}.topic`]);
    for (const file of [...sessionFiles, 'codex-reply.md']) rmSync(join(pairDir, file), { force: true });
    // A later task with the same topic then gets a worktree of its own instead of this one.
    const indexFile = topic && join(worktreeIndexDir, topicSlug(topic));
    if (indexFile && existsSync(indexFile) && resolve(readFileSync(indexFile, 'utf8')) === worktreeRoot) {
        rmSync(indexFile);
    }
    console.log('pair: closed the partner session.');
    process.exit(0);
}

const sessionId = existsSync(idFile) ? readFileSync(idFile, 'utf8').trim() : null;
if (sessionId && !existsSync(topicFile)) {
    fail(`the open ${partner} session was saved without a topic. Run close first to start a new one.`);
}
const sessionTopic = sessionId ? readFileSync(topicFile, 'utf8').trim() : topic;
if (sessionTopic !== topic) {
    fail(`the open ${partner} session is about "${sessionTopic}". Reuse that topic to continue it, `
        + `or run close first to start a new session for "${topic}".`);
}

const message = readMessage(messageFile);
mkdirSync(pairDir, { recursive: true });
const prompt = sessionId ? message : `PAIR: ${topic}\n\n${NAVIGATOR_BRIEF}\n\n${message}`;
assertNoRepositoryPrograms({ env: { ...process.env, GIT_DIR: gitDir, GIT_WORK_TREE: worktreeRoot } });
if (!sessionId && partner !== command) {
    console.log(`pair: the partner is ${partner}, not ${command}: ${partnerReason(command)}.\n`);
}
const startedAt = Date.now();
const reply = partner === 'claude' ? await askClaude(sessionId, prompt) : await askCodex(sessionId, prompt);
const elapsedSeconds = Math.round((Date.now() - startedAt) / 1000);
console.log(`${reply.trim()}\n\npair: ${partner} replied in ${Math.floor(elapsedSeconds / 60)}m ${elapsedSeconds % 60}s.`);

// Most people subscribe to only one of the two agents, so the driver's requested partner (the other agent)
// gives way to PAIR_PARTNER, then to a partner whose session is already open, so that a CLI installed
// mid-task does not drop the context, and last to the driver's own agent when the requested one is missing.
function choosePartner(requested) {
    const forced = forcedPartner();
    if (forced) {
        if (!PARTNERS.includes(forced)) fail(`PAIR_PARTNER is "${forced}"; set it to claude or codex.`);
        return forced;
    }
    const openSession = PARTNERS.find((name) => existsSync(join(pairDir, `${name}.id`)));
    if (openSession) return openSession;
    if (isInstalled(requested)) return requested;
    const other = PARTNERS.find((name) => name !== requested);
    if (!isInstalled(other)) {
        fail('neither the claude nor the codex CLI is on PATH. The CLI bundled in a desktop app is not; '
            + 'install the CLI of the agent you subscribe to.');
    }
    return other;
}

function forcedPartner() {
    return process.env.PAIR_PARTNER?.trim().toLowerCase();
}

function partnerReason(requested) {
    return forcedPartner() ? 'PAIR_PARTNER says so' : `${requested} is not on PATH`;
}

// Looks only at absolute PATH entries: where.exe and a relative entry such as . also search the current
// folder, where the driver can plant a codex.cmd.
function isInstalled(name) {
    const extensions = process.platform === 'win32'
        ? (process.env.PATHEXT ?? '.EXE;.CMD;.BAT').split(';').filter(Boolean)
        : [''];
    const folders = (process.env.PATH ?? '').split(process.platform === 'win32' ? ';' : ':')
        .filter((folder) => isAbsolute(folder));
    return folders.some((folder) => extensions.some((extension) => existsSync(join(folder, name + extension))));
}

// Moves the task from the main checkout into a new worktree under .worktrees/, inside the repository
// so that Codex's sandbox can write there. The worktree is added before anything is stashed, so a
// failed add leaves the user's changes where they were.
function moveIntoWorktree(branchName) {
    if (!inMainCheckout) {
        reportExistingWorktree(git('rev-parse', '--show-toplevel'), 'already in a worktree; nothing moved', branchName);
        return;
    }
    const changes = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' });
    const indexFile = join(worktreeIndexDir, topicSlug(topic));
    const existing = existsSync(indexFile) ? readFileSync(indexFile, 'utf8') : null;
    if (existing && existsSync(existing)) {
        if (changes) {
            fail(`this topic already has the worktree ${existing}, but the main checkout has new uncommitted `
                + 'changes. Use a new topic to move them into a worktree of their own.');
        }
        assertInsideRepository(existing);
        reportExistingWorktree(existing, 'this topic already has a worktree; nothing moved', branchName);
        return;
    }
    const worktreesDir = join(git('rev-parse', '--show-toplevel'), '.worktrees');
    mkdirSync(worktreesDir, { recursive: true });
    assertInsideRepository(worktreesDir);
    try {
        // wx never follows an existing link, so it cannot overwrite a file outside the repository.
        writeFileSync(join(worktreesDir, '.gitignore'), '*\n', { flag: 'wx' });
    } catch (error) {
        if (error.code !== 'EEXIST') throw error;
    }

    if (branchName && branchExists(branchName)) {
        fail(`the branch ${branchName} already exists. Pass a new name with --branch.`);
    }
    const slug = topicSlug(topic);
    let name = slug;
    const nameTaken = () => existsSync(join(worktreesDir, name)) || (!branchName && branchExists(`pair/${name}`));
    for (let n = 2; nameTaken(); n++) name = `${slug}-${n}`;
    const path = join(worktreesDir, name);
    const branch = branchName ?? `pair/${name}`;
    // Checked out only after the check: filters configured for the pair branch would run on checkout.
    git('worktree', 'add', '--no-checkout', path, '-b', branch);
    // Deletes the branch too, so a retry with the same --branch is not refused for a branch this run made.
    const removeUnfinishedWorktree = () => {
        spawnSync('git', ['worktree', 'remove', '--force', path]);
        spawnSync('git', ['branch', '-D', branch]);
    };
    // .worktrees could have been swapped for a link between the check above and the add.
    if (!realpathSync(path).startsWith(realpathSync(worktreesDir) + sep)
        || lstatSync(worktreesDir).isSymbolicLink()) {
        removeUnfinishedWorktree();
        fail(`${worktreesDir} changed while the worktree was being created; removed it and stopped.`);
    }
    // Until the reset, the worktree has no index, and a commit there would delete every file.
    assertNoRepositoryPrograms({ cwd: path }, removeUnfinishedWorktree);
    // Like worktree add's own checkout, submodules are left out even when submodule.recurse is set.
    const checkout = spawnSync('git', ['-C', path, 'reset', '--hard', '--no-recurse-submodules', '--quiet'],
        { encoding: 'utf8' });
    if (checkout.status !== 0) {
        removeUnfinishedWorktree();
        fail(`could not check out ${path}; removed it, and the main checkout's changes stay there:\n`
            + checkout.stderr);
    }

    if (changes) moveChanges(path, branch, removeUnfinishedWorktree);
    // Recorded only once the move worked, so a failed move is not mistaken for a finished one on a re-run.
    mkdirSync(worktreeIndexDir, { recursive: true });
    writeFileSync(indexFile, path);
    console.log(`worktree: ${path}\nbranch: ${branch}`);
    if (changes) console.log(`moved from the main checkout:\n${changes.trimEnd()}`);
}

// The stash list is shared by all worktrees, so the move applies the exact stash it created
// instead of whichever entry is newest.
function moveChanges(path, branch, removeUnfinishedWorktree) {
    const newestStash = () => spawnSync('git', ['rev-parse', '--quiet', '--verify', 'refs/stash'],
        { encoding: 'utf8' }).stdout.trim();
    const before = newestStash();
    const stash = spawnSync('git', ['stash', 'push', '--include-untracked', '-m', `pair-programming: ${topic}`],
        { encoding: 'utf8' });
    const created = newestStash();
    if (stash.status !== 0 || !created || created === before) {
        removeUnfinishedWorktree();
        fail(`could not stash the main checkout's changes, so they stay there; removed the new worktree:\n`
            + `${stash.stderr}${stash.stdout}`);
    }
    const apply = spawnSync('git', ['-C', path, 'stash', 'apply', '--index', created], { encoding: 'utf8' });
    if (apply.status !== 0) {
        fail(`created ${path}, but moving the changes into it failed. They are kept in the stash as `
            + `${created} (git stash list). Remove the half-made worktree and its branch with `
            + `git worktree remove --force "${path}" and git branch -D "${branch}" before trying again:\n`
            + apply.stderr);
    }
    const entry = git('stash', 'list', '--format=%gd %H').split('\n').find((line) => line.endsWith(created));
    if (entry) git('stash', 'drop', entry.split(' ')[0]);
}

// Some repositories run CI only on branches that match a pattern, such as 16.0-*, so the driver can name the
// branch instead of taking pair/<topic>.
function requestedBranch() {
    if (messageFile === undefined) return null;
    if (messageFile !== '--branch' || !branchArgument || process.argv.length > 6) fail(USAGE);
    // check-ref-format expands names such as @{-1}, so a name it changes is not a plain branch name.
    const check = spawnSync('git', ['check-ref-format', '--branch', branchArgument], { encoding: 'utf8' });
    if (check.status !== 0 || check.stdout.trim() !== branchArgument || branchArgument.startsWith('refs/')) {
        fail(`"${branchArgument}" is not a plain branch name.`);
    }
    return branchArgument;
}

// --branch applies only to a new worktree, so an existing one on another branch is reported, not renamed.
function reportExistingWorktree(path, note, branchName) {
    const branch = git('-C', path, 'branch', '--show-current') || '(detached HEAD)';
    if (branchName && branchName !== branch) {
        fail(`${path} is on the branch ${branch}, so --branch ${branchName} was not applied. `
            + `Rename it with: git -C "${path}" branch -m "${branchName}"`);
    }
    console.log(`worktree: ${path}\nbranch: ${branch}\n${note}`);
}

// A topic with no ASCII letters or digits, such as Thai, gets a hash so that two such topics differ.
function topicSlug(text) {
    const ascii = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return ascii || `task-${createHash('sha1').update(text).digest('hex').slice(0, 8)}`;
}

function indexedWorktree(taskTopic) {
    const indexFile = taskTopic && join(worktreeIndexDir, topicSlug(taskTopic));
    const path = indexFile && existsSync(indexFile) ? readFileSync(indexFile, 'utf8') : null;
    if (!path || !existsSync(path)) {
        fail(`no worktree for "${taskTopic ?? ''}". Run this inside the task's worktree, `
            + 'or create one first with: node pair.mjs worktree <topic>');
    }
    assertInsideRepository(path);
    return path;
}

// The driver chooses the folder this script runs in, and Codex's sandbox does not protect a .git folder
// below its start folder. So the repository must look like an ordinary checkout: a real .git folder next
// to the working tree, not inside another repository.
function assertOrdinaryRepository() {
    const repositoryRoot = resolve(commonDir, '..');
    const gitFolder = lstatSync(commonDir);
    const outer = spawnSync('git', ['-C', dirname(repositoryRoot), 'rev-parse', '--is-inside-work-tree'],
        { encoding: 'utf8' });
    if (basename(commonDir) !== '.git' || gitFolder.isSymbolicLink() || !gitFolder.isDirectory()
        || (inMainCheckout && resolve(git('rev-parse', '--show-toplevel')) !== repositoryRoot)
        || outer.stdout.trim() === 'true') {
        fail(`${repositoryRoot} is not an ordinary checkout (its .git is out of place, or it sits inside `
            + 'another repository); pair-programming does not run there.');
    }
}

// Filter, diff, textconv, merge and signature programs named in the repository's own config run on checkout,
// stash, git diff and git log. Forcing them off would break git diff, so a repository that names any is
// refused. Includes can depend on the branch or git dir, so the check runs in the git context that will run
// the program. System and user config are trusted: Git for Windows itself sets filter.lfs and diff.astextplain.
function assertNoRepositoryPrograms(context = {}, beforeRefusing = () => {}) {
    const programKeys = '^(diff\\.external|diff\\..+\\.(command|textconv)|filter\\..+|merge\\..+\\.driver'
        + '|gpg\\.(.+\\.)?program|extensions\\.partialclone|remote\\..+\\.promisor)$';
    const listed = spawnSync('git', ['config', '--show-scope', '--includes', '--name-only', '--get-regexp', programKeys],
        { encoding: 'utf8', ...context });
    const named = listed.stdout.split('\n').filter((line) => /^(local|worktree)\t/.test(line))
        .map((line) => line.split('\t')[1]);
    if (named.length) {
        beforeRefusing();
        fail(`this repository's config names programs that git would run outside Codex's sandbox `
            + `(${named.join(', ')}); pair-programming does not run here.`);
    }
}

// Codex runs this script outside its sandbox, but the sandboxed driver can write anything under
// .worktrees/. A link there must not lead this script, or the partner it starts, outside the repository.
function assertInsideRepository(path) {
    const repositoryRoot = realpathSync(resolve(commonDir, '..'));
    const worktreesDir = join(repositoryRoot, '.worktrees');
    const real = realpathSync(path);
    if (lstatSync(join(repositoryRoot, '.worktrees')).isSymbolicLink()
        || (real !== worktreesDir && !real.startsWith(worktreesDir + sep))) {
        fail(`${path} resolves to ${real}, outside ${worktreesDir}; refusing to use it.`);
    }
}

// The worktree's .git file can be rewritten from inside the worktree to point at a git directory whose
// config runs commands. The git directory is therefore taken from the main repository's own list of
// worktrees, and pinned for the partner through GIT_DIR.
function worktreeGitDir(root) {
    // Run from inside the worktree, even commonDir comes from that .git file, so for a worktree this
    // script made it must be the .git folder next to .worktrees/.
    const madeHere = basename(dirname(resolve(root))) === '.worktrees';
    if (madeHere && resolve(dirname(dirname(resolve(root))), '.git') !== commonDir) {
        fail(`${root}/.git does not lead back to its repository; refusing to use it.`);
    }
    const worktreesAdmin = join(commonDir, 'worktrees');
    const dotGit = resolve(root, '.git');
    const name = existsSync(worktreesAdmin) && readdirSync(worktreesAdmin).find((entry) => {
        const gitdirFile = join(worktreesAdmin, entry, 'gitdir');
        return existsSync(gitdirFile) && resolve(readFileSync(gitdirFile, 'utf8').trim()) === dotGit;
    });
    if (!name) fail(`${root} is not a worktree of ${resolve(commonDir, '..')}.`);
    return join(worktreesAdmin, name);
}

function branchExists(branch) {
    return spawnSync('git', ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]).status === 0;
}

// Windows PowerShell 5.1 writes UTF-16LE with `>` and Out-File, and the ANSI code page with Set-Content.
function readMessage(path) {
    if (!existsSync(path)) fail(`message file not found: ${path}`);
    const bytes = readFileSync(path);
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return bytes.subarray(2).toString('utf16le');
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
        fail(`${path} is neither UTF-8 nor UTF-16LE; write the message as UTF-8.`);
    }
}

function saveSession(id) {
    writeFileSync(idFile, id);
    writeFileSync(topicFile, topic);
}

async function askClaude(sessionId, prompt) {
    const id = sessionId ?? randomUUID();
    // Claude Code's own read-only check already lets git status, diff and log run and checks their flags.
    // Allowing git commands by prefix would also allow --output=<file>, which writes anywhere.
    // The worktree's own .claude settings and .mcp.json are skipped: a sandboxed Codex driver can write them,
    // and this partner runs outside that sandbox.
    const args = ['-p', sessionId ? '--resume' : '--session-id', id,
        '--permission-mode', 'plan', '--allowedTools', 'Read,Grep,Glob',
        '--setting-sources', 'user', '--strict-mcp-config'];
    if (!sessionId) args.push('--name', `PAIR: ${topic}`);
    const reply = await run('claude', args, prompt);
    if (!sessionId) saveSession(id);
    return reply;
}

async function askCodex(sessionId, prompt) {
    const output = ['--json', '-o', codexReplyFile];
    const args = sessionId
        ? ['exec', 'resume', '-c', 'sandbox_mode=read-only', ...output, sessionId, '-']
        : ['exec', '-s', 'read-only', ...output, '-'];
    rmSync(codexReplyFile, { force: true });
    const events = await run('codex', args, prompt);
    if (!sessionId) {
        const threadId = events.match(/"thread_id":"([^"]+)"/)?.[1];
        if (!threadId) fail(`codex printed no thread_id, so the session cannot be resumed:\n${events}`);
        saveSession(threadId);
    }
    return readFileSync(codexReplyFile, 'utf8');
}

function run(command, args, input) {
    // On Windows, codex is an npm .cmd/.ps1 shim that Node can only start through a shell.
    const onWindows = process.platform === 'win32';
    const commandLine = [command, ...args.map((arg) => `"${arg.replaceAll('"', "'")}"`)].join(' ');
    const child = spawn(onWindows ? commandLine : command, onWindows ? [] : args, {
        cwd: worktreeRoot,
        shell: onWindows,
        // Its own process group on Linux and macOS, so a timeout can stop everything it started.
        detached: !onWindows,
        env: {
            ...partnerEnvironment(),
            PAIR_ROLE: 'navigator',
            GIT_DIR: gitDir,
            GIT_WORK_TREE: worktreeRoot,
            // cmd.exe otherwise runs a claude.bat or codex.cmd the driver planted in the worktree.
            NoDefaultCurrentDirectoryInExePath: '1',
        },
    });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (chunk) => { stdout += chunk; });
    child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk; });
    // A partner that exits before reading its prompt breaks the pipe; its exit code tells the reason.
    child.stdin.on('error', () => {});
    child.stdin.end(input);
    // Its own process group no longer receives the driver's Ctrl-C, kill or hang-up, so pass them on.
    // A SIGKILL of this script cannot be passed on; the partner then runs until it finishes.
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
        process.on(signal, () => {
            stopProcessTree(child.pid);
            process.exit(1);
        });
    }

    let timedOut = false;
    const timer = setTimeout(() => {
        timedOut = true;
        stopProcessTree(child.pid);
    }, PARTNER_TIMEOUT_MS);

    return new Promise((resolveReply) => {
        child.on('error', (error) => fail(`could not start ${command}: ${error.message}`));
        child.on('close', (code, signal) => {
            clearTimeout(timer);
            if (timedOut) {
                fail(`${command} did not answer within ${PARTNER_TIMEOUT_MS / 1000} seconds and was stopped. `
                    + 'Its session may lack this message; send it again or run close.');
            }
            if (code !== 0) fail(`${command} exited with ${code ?? signal}:\n${stderr}${stdout}`);
            resolveReply(stdout);
        });
    });
}

// A Claude Code driver hands its partner its own session's identity and host channels; a Claude partner
// would then act as part of the driver's session. Sign-in settings such as CLAUDE_CODE_OAUTH_TOKEN stay.
function partnerEnvironment() {
    const driverSessionKeys = new Set(['CLAUDECODE', 'CLAUDE_PID', ...[
        'ENTRYPOINT', 'SESSION_ID', 'HOST_SESSION_ID', 'SESSION_ATTENDED', 'CHILD_SESSION', 'CHILD_NOTES_DIR',
        'MESSAGING_SOCKET', 'MESSAGING_TOKEN', 'SDK_HAS_HOST_AUTH_REFRESH',
    ].map((name) => `CLAUDE_CODE_${name}`)]);
    return Object.fromEntries(Object.entries(process.env)
        .filter(([key]) => !driverSessionKeys.has(key.toUpperCase())));
}

// Killing only the direct child would leave the partner running: on Windows the child is the shell.
function stopProcessTree(pid) {
    if (process.platform === 'win32') {
        spawnSync('taskkill', ['/pid', String(pid), '/T', '/F']);
        return;
    }
    try {
        process.kill(-pid, 'SIGKILL');
    } catch (error) {
        if (error.code !== 'ESRCH') throw error;
    }
}
