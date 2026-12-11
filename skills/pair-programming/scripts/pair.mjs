#!/usr/bin/env node
// Sends one message to the partner agent of a pair-programming session and prints its reply.
// The partner's session id is kept per worktree, so every call resumes the same conversation
// instead of starting a new one that has to read the repository again.
import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const USAGE = `usage: node pair.mjs <claude|codex> <topic> <message-file>
       node pair.mjs <claude|codex> close`;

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

const [partner, rawTopic, messageFile] = process.argv.slice(2);
// The topic reaches cmd.exe on Windows, where % expands variables and a trailing \ escapes the quote.
const topic = rawTopic?.replace(/[%"\\]/g, '').trim();
if (!['claude', 'codex'].includes(partner) || !topic || (topic !== 'close' && !messageFile)) fail(USAGE);
if (process.env.PAIR_ROLE) fail('this session is itself a pair partner and does not call another one.');

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const gitDir = resolve(git('rev-parse', '--absolute-git-dir'));
const commonDir = resolve(git('rev-parse', '--path-format=absolute', '--git-common-dir'));
// Claude finds a session by the directory it started in, so every call runs from the worktree root.
const worktreeRoot = git('rev-parse', '--show-toplevel');
if (gitDir === commonDir) {
    fail('run this in a git worktree, not the main checkout: git worktree add ../<name> -b <branch>');
}

const pairDir = join(gitDir, 'pair');
const idFile = join(pairDir, `${partner}.id`);
const codexReplyFile = join(pairDir, 'codex-reply.md');

if (topic === 'close') {
    rmSync(idFile, { force: true });
    if (partner === 'codex') rmSync(codexReplyFile, { force: true });
    console.log(`pair: closed the ${partner} session.`);
    process.exit(0);
}

const message = readFileSync(messageFile, 'utf8');
mkdirSync(pairDir, { recursive: true });
const sessionId = existsSync(idFile) ? readFileSync(idFile, 'utf8').trim() : null;
const prompt = sessionId ? message : `PAIR: ${topic}\n\n${NAVIGATOR_BRIEF}\n\n${message}`;
const reply = partner === 'claude' ? askClaude(sessionId, prompt) : askCodex(sessionId, prompt);
rmSync(messageFile);
console.log(reply.trim());

function askClaude(sessionId, prompt) {
    const id = sessionId ?? randomUUID();
    // Nobody can answer a permission prompt in -p, so the read-only git commands a review needs are allowed up front.
    const readOnlyTools = ['Read', 'Grep', 'Glob', ...['status', 'diff', 'log', 'show']
        .flatMap((sub) => [`Bash(git ${sub}:*)`, `PowerShell(git ${sub}:*)`])];
    const args = ['-p', sessionId ? '--resume' : '--session-id', id,
        '--permission-mode', 'plan', '--allowedTools', readOnlyTools.join(',')];
    if (!sessionId) args.push('--name', `PAIR: ${topic}`);
    const reply = run('claude', args, prompt);
    if (!sessionId) writeFileSync(idFile, id);
    return reply;
}

function askCodex(sessionId, prompt) {
    const output = ['--json', '-o', codexReplyFile];
    const args = sessionId
        ? ['exec', 'resume', '-c', 'sandbox_mode=read-only', ...output, sessionId, '-']
        : ['exec', '-s', 'read-only', ...output, '-'];
    rmSync(codexReplyFile, { force: true });
    const events = run('codex', args, prompt);
    if (!sessionId) {
        const threadId = events.match(/"thread_id":"([^"]+)"/)?.[1];
        if (!threadId) fail(`codex printed no thread_id, so the session cannot be resumed:\n${events}`);
        writeFileSync(idFile, threadId);
    }
    return readFileSync(codexReplyFile, 'utf8');
}

function run(command, args, input) {
    // On Windows, codex is an npm .cmd/.ps1 shim that Node can only start through a shell.
    const onWindows = process.platform === 'win32';
    const commandLine = [command, ...args.map((arg) => `"${arg.replaceAll('"', "'")}"`)].join(' ');
    const result = spawnSync(onWindows ? commandLine : command, onWindows ? [] : args, {
        input,
        cwd: worktreeRoot,
        encoding: 'utf8',
        shell: onWindows,
        maxBuffer: 64 * 1024 * 1024,
        // Ends the partner before the driver's 10-minute tool timeout kills this script and orphans it.
        timeout: 9 * 60 * 1000,
        env: { ...process.env, PAIR_ROLE: 'navigator' },
    });
    if (result.error) fail(`could not start ${command}: ${result.error.message}`);
    if (result.status !== 0) fail(`${command} exited with ${result.status}:\n${result.stderr}${result.stdout}`);
    return result.stdout;
}
