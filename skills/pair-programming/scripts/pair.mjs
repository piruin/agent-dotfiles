#!/usr/bin/env node
// Sends one message to the partner agent of a pair-programming session and prints its reply,
// or moves the task into the worktree that the driver and partner share.
// The partner's session id is kept per worktree, so every call resumes the same conversation
// instead of starting a new one that has to read the repository again.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { devNull } from 'node:os';
import { join, resolve } from 'node:path';

const USAGE = `usage: node pair.mjs <claude|codex> <topic> <message-file>
       node pair.mjs <claude|codex> close [topic]
       node pair.mjs worktree <topic>`;

// Below the driver's 10-minute tool timeout, so this script reports the timeout itself.
// PAIR_TIMEOUT_SECONDS overrides it, to test the timeout path.
const timeoutOverride = Number(process.env.PAIR_TIMEOUT_SECONDS);
const PARTNER_TIMEOUT_MS = (timeoutOverride > 0 ? timeoutOverride : 9 * 60) * 1000;

const NAVIGATOR_BRIEF = `You are the navigator in a pair-programming session. Another coding agent, the driver, \
writes the code in this worktree and sends you plans to check and changes to review. This session stays open \
for the whole task, so later messages build on what you have already read.

- Never edit files, commit, or run commands that change anything. Read the code and use read-only commands \
such as git status, git diff and git log.
- You run non-interactively: never ask a question and wait. If something is unclear, state your assumption \
and carry on.
- Question the plan itself and look for a simpler approach, not only for bugs in the details.
- Reply with findings, most important first, each with file:line, what is wrong and what to do instead. \
Leave out style nits. If you find nothing worth changing, say so in one line.`;

function fail(message) {
    console.error(`pair: ${message}`);
    process.exit(1);
}

// The topic reaches cmd.exe on Windows, where % expands variables and a trailing \ escapes the quote.
const cleanTopic = (text) => text?.replace(/[%"\\]/g, '').trim();
const [command, rawTopic, messageFile] = process.argv.slice(2);
const closing = rawTopic === 'close';
const topic = cleanTopic(closing ? messageFile : rawTopic);
if (process.env.PAIR_ROLE) fail('this session is itself a pair partner and does not call another one.');

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const commonDir = resolve(git('rev-parse', '--path-format=absolute', '--git-common-dir'));
const inMainCheckout = resolve(git('rev-parse', '--absolute-git-dir')) === commonDir;
// Maps a task's topic to its worktree, so a driver that stays in the main checkout reaches the worktree.
const worktreeIndexDir = join(commonDir, 'pair-worktrees');

if (command === 'worktree') {
    if (!topic) fail(USAGE);
    moveIntoWorktree();
    process.exit(0);
}

const partner = command;
if (!['claude', 'codex'].includes(partner) || (!closing && (!topic || !messageFile))) fail(USAGE);
// Claude finds a session by the directory it started in, so every call runs from the worktree root.
const worktreeRoot = inMainCheckout ? indexedWorktree(topic) : git('rev-parse', '--show-toplevel');
const gitDir = resolve(git('-C', worktreeRoot, 'rev-parse', '--absolute-git-dir'));

const pairDir = join(gitDir, 'pair');
const idFile = join(pairDir, `${partner}.id`);
const topicFile = join(pairDir, `${partner}.topic`);
const codexReplyFile = join(pairDir, 'codex-reply.md');

if (closing) {
    for (const file of [idFile, topicFile, codexReplyFile]) rmSync(file, { force: true });
    console.log(`pair: closed the ${partner} session.`);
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
const reply = partner === 'claude' ? await askClaude(sessionId, prompt) : await askCodex(sessionId, prompt);
console.log(reply.trim());

// Moves the task from the main checkout into a new worktree under .worktrees/, inside the repository
// so that Codex's sandbox can write there. The worktree is added before anything is stashed, so a
// failed add leaves the user's changes where they were.
function moveIntoWorktree() {
    if (!inMainCheckout) {
        console.log(`worktree: ${git('rev-parse', '--show-toplevel')}\nalready in a worktree; nothing moved`);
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
        console.log(`worktree: ${existing}\nthis topic already has a worktree; nothing moved`);
        return;
    }
    const worktreesDir = join(git('rev-parse', '--show-toplevel'), '.worktrees');
    mkdirSync(worktreesDir, { recursive: true });
    const ignoreFile = join(worktreesDir, '.gitignore');
    if (!existsSync(ignoreFile)) writeFileSync(ignoreFile, '*\n');

    const slug = topicSlug(topic);
    let name = slug;
    for (let n = 2; existsSync(join(worktreesDir, name)) || branchExists(`pair/${name}`); n++) name = `${slug}-${n}`;
    const path = join(worktreesDir, name);
    // Hooks are off: Codex runs this script outside its sandbox, and a hook is often a tracked, writable file.
    git('-c', `core.hooksPath=${devNull}`, 'worktree', 'add', path, '-b', `pair/${name}`);

    if (changes) moveChanges(path);
    // Recorded only once the move worked, so a failed move is not mistaken for a finished one on a re-run.
    mkdirSync(worktreeIndexDir, { recursive: true });
    writeFileSync(indexFile, path);
    console.log(`worktree: ${path}\nbranch: pair/${name}`);
    if (changes) console.log(`moved from the main checkout:\n${changes.trimEnd()}`);
}

// A topic with no ASCII letters or digits, such as Thai, gets a hash so that two such topics differ.
// The stash list is shared by all worktrees, so the move applies the exact stash it created
// instead of whichever entry is newest.
function moveChanges(path) {
    const newestStash = () => spawnSync('git', ['rev-parse', '--quiet', '--verify', 'refs/stash'],
        { encoding: 'utf8' }).stdout.trim();
    const before = newestStash();
    const stash = spawnSync('git', ['stash', 'push', '--include-untracked', '-m', `pair-programming: ${topic}`],
        { encoding: 'utf8' });
    const created = newestStash();
    if (stash.status !== 0 || !created || created === before) {
        fail(`created ${path}, but could not stash the main checkout's changes, so they stay there:\n`
            + `${stash.stderr}${stash.stdout}`);
    }
    const apply = spawnSync('git', ['-C', path, 'stash', 'apply', '--index', created], { encoding: 'utf8' });
    if (apply.status !== 0) {
        fail(`created ${path}, but moving the changes into it failed. They are kept in the stash as `
            + `${created} (git stash list):\n${apply.stderr}`);
    }
    const entry = git('stash', 'list', '--format=%gd %H').split('\n').find((line) => line.endsWith(created));
    if (entry) git('stash', 'drop', entry.split(' ')[0]);
}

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
    return path;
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
    // Nobody can answer a permission prompt in -p, so the read-only git commands a review needs are allowed up front.
    const readOnlyTools = ['Read', 'Grep', 'Glob', ...['status', 'diff', 'log', 'show']
        .flatMap((sub) => [`Bash(git ${sub}:*)`, `PowerShell(git ${sub}:*)`])];
    // The worktree's own .claude settings and .mcp.json are skipped: a sandboxed Codex driver can write them,
    // and this partner runs outside that sandbox.
    const args = ['-p', sessionId ? '--resume' : '--session-id', id,
        '--permission-mode', 'plan', '--allowedTools', readOnlyTools.join(','),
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
        env: { ...process.env, PAIR_ROLE: 'navigator' },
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
