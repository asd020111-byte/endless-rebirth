import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createQueue, validateManifest } from './dev-queue.mjs';

const fixtureBase = fileURLToPath(new URL('../.dev-queue/test-fixtures/', import.meta.url));
const options = { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] };
const git = (directory, ...args) => execFileSync('git', ['-C', directory, ...args], options).trim();

async function fixture(t) {
  await fs.mkdir(fixtureBase, { recursive: true });
  const base = await fs.realpath(fixtureBase);
  const root = await fs.mkdtemp(path.join(base, 'queue-'));
  t.after(async () => {
    const directory = await fs.realpath(root);
    assert.equal(path.dirname(directory), base);
    assert.match(path.basename(directory), /^queue-/);
    await fs.rm(directory, { recursive: true, force: true });
  });
  git(root, 'init', '--initial-branch=preview');
  git(root, 'config', 'core.autocrlf', 'false');
  git(root, 'config', 'user.name', 'Queue test');
  git(root, 'config', 'user.email', 'queue-test@example.invalid');
  await fs.writeFile(path.join(root, '.gitignore'), '.dev-queue/\n');
  await fs.writeFile(path.join(root, 'package.json'), JSON.stringify({
    private: true,
    scripts: { test: 'node check.cjs' },
  }));
  await fs.writeFile(path.join(root, 'check.cjs'), 'process.exitCode = 1;\n');
  await fs.writeFile(path.join(root, 'baseline.txt'), 'Committed preview\n');
  git(root, 'add', '.');
  git(root, 'commit', '-m', 'Create queue test preview');
  return root;
}

const task = (id, attributes = {}) => ({
  id, lane: 'core', resource: 'code', title: id,
  credits: 1, maxAttempts: 3, dependsOn: [], paths: [id], ...attributes,
});
const manifest = (...tasks) => ({ codeSlots: 2, dailyCredits: { code: 4, gpu: 3 }, tasks });

test('rejects cyclic dependencies, path escapes and excess code slots', () => {
  assert.throws(() => validateManifest(manifest(task('a', { dependsOn: ['b'] }), task('b', { dependsOn: ['a'] }))), /Circular/);
  assert.throws(() => validateManifest(manifest(task('escape', { paths: ['src/../other'] }))), /relative/);
  assert.throws(() => validateManifest({ ...manifest(task('a')), codeSlots: 4 }), /codeSlots/);
});

test('concurrent claims respect code/GPU slots and file ownership', async t => {
  const root = await fixture(t);
  const queue = createQueue(root, manifest(
    task('core-a', { paths: ['public/game'] }),
    task('core-b', { paths: ['PUBLIC/game/combat.js'] }),
    task('third'), task('fourth'),
    task('art-a', { lane: 'art', resource: 'gpu' }),
    task('art-b', { lane: 'art', resource: 'gpu' }),
  ));
  await queue.claim('core-a', 'agent one');
  await assert.rejects(queue.claim('core-b'), /file ownership: core-a/);
  const claims = await Promise.allSettled(['third', 'fourth'].map(id => queue.claim(id)));
  assert.equal(claims.filter(result => result.status === 'fulfilled').length, 1);
  assert.match(claims.find(result => result.status === 'rejected').reason.message, /code slots full/);
  const art = await Promise.allSettled(['art-a', 'art-b'].map(id => queue.claim(id)));
  assert.equal(art.filter(result => result.status === 'fulfilled').length, 1);
  assert.match(art.find(result => result.status === 'rejected').reason.message, /gpu slots full/);
  assert.deepEqual((await queue.status()).spent, { code: 2, gpu: 1 });
});

test('persists checkpoints, limits failed attempts and resets daily credits', async t => {
  const root = await fixture(t);
  let date = new Date('2026-12-07T00:00:00Z');
  const setup = manifest(task('qa', { credits: 4, maxAttempts: 2 }));
  const queue = createQueue(root, setup, () => date);
  await queue.claim('qa');
  await queue.record('checkpoint', 'qa', 'Resume with the Pixel 7 case.');
  const resumed = createQueue(root, setup, () => date);
  assert.equal((await resumed.status()).tasks[0].note, 'Resume with the Pixel 7 case.');
  await resumed.record('fail', 'qa', 'Browser closed unexpectedly.');
  await resumed.record('retry', 'qa', 'Continue from the same checkout.');
  await assert.rejects(resumed.claim('qa'), /daily credit limit/);
  date = new Date('2026-12-08T00:00:00Z');
  assert.equal((await resumed.claim('qa')).attempts, 2);
  await resumed.record('fail', 'qa', 'Reproduced after retry.');
  await assert.rejects(resumed.record('retry', 'qa', 'Try again.'), /exhausted its attempts/);
  assert.deepEqual((await resumed.history('qa')).map(event => event.command),
    ['claim', 'checkpoint', 'fail', 'retry', 'claim', 'fail']);
});

test('worktrees isolate uncommitted edits and only finish a scoped passing commit', async t => {
  const root = await fixture(t);
  const queue = createQueue(root, manifest(
    task('base-task', { paths: ['check.cjs'] }),
    task('dependent-task', { dependsOn: ['base-task'] }),
  ));
  await fs.writeFile(path.join(root, 'baseline.txt'), 'Uncommitted preview changes\n');
  await assert.rejects(queue.claim('dependent-task'), /awaiting base-task/);
  const claim = await queue.claim('base-task');
  const worktree = await queue.worktree('base-task');
  assert.equal(worktree.base, claim.base);
  assert.equal(git(worktree.directory, 'branch', '--show-current'), 'task/base-task');
  assert.equal(await fs.readFile(path.join(worktree.directory, 'baseline.txt'), 'utf8'), 'Committed preview\n');
  assert.equal((await queue.worktree('base-task')).reused, true);
  await assert.rejects(queue.finish('base-task', 'No commit yet.'), /Commit the task changes/);
  await fs.writeFile(path.join(worktree.directory, 'foreign.txt'), 'This path is owned by another task.\n');
  git(worktree.directory, 'add', 'foreign.txt');
  git(worktree.directory, 'commit', '-m', 'Change outside assigned ownership');
  await assert.rejects(queue.finish('base-task', 'The scope should fail.'), /outside assigned paths/);
  git(worktree.directory, 'revert', '--no-edit', 'HEAD');

  const check = path.join(worktree.directory, 'check.cjs');
  await fs.writeFile(check, 'process.exitCode = 2;\n');
  git(worktree.directory, 'add', 'check.cjs');
  git(worktree.directory, 'commit', '-m', 'Record failing example');
  await assert.rejects(queue.finish('base-task', 'The test should fail.'), /npm test failed/);
  assert.equal((await queue.status()).tasks[0].status, 'active');

  await fs.writeFile(check, "if (!process.env.CI || !process.env.ASTRAL_TEST_PORT) process.exitCode = 1;\n");
  git(worktree.directory, 'add', 'check.cjs');
  git(worktree.directory, 'commit', '-m', 'Correct test and verify isolation environment');
  const done = await queue.finish('base-task', 'Verified from the linked worktree.');
  assert.equal(done.commit, git(worktree.directory, 'rev-parse', 'HEAD'));
  assert.equal(done.verified, 'npm test');
  assert.equal(done.status, 'done');
  await assert.rejects(queue.claim('dependent-task'), /Integrate tested commit/);
  assert.equal(await fs.readFile(path.join(root, 'baseline.txt'), 'utf8'), 'Uncommitted preview changes\n');
  git(root, 'merge', '--ff-only', done.commit);
  assert.equal((await queue.claim('dependent-task')).base, done.commit);
});
