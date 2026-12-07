import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const lanes = ['core', 'art', 'systems', 'qa', 'ui-audio', 'balance'];
const resources = ['code', 'gpu'];
export const desktopWorker = 'astral-desktop';
const taskId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const scopePath = /^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*$/;
const positive = value => Number.isSafeInteger(value) && value > 0;
const overlaps = (a, b) => a === b || a.startsWith(b + '/') || b.startsWith(a + '/');
const own = (records, id) => Object.hasOwn(records, id) ? records[id] : undefined;

function requireThat(condition, message) {
  if (!condition) throw Error(message);
}

export function validateManifest(manifest) {
  requireThat([2, 3].includes(manifest.codeSlots), 'codeSlots must be 2 or 3.');
  requireThat(manifest.baseRef === undefined || manifest.baseRef === 'HEAD' ||
    (typeof manifest.baseRef === 'string' && /^refs\/heads\/[A-Za-z0-9][A-Za-z0-9_./-]*$/.test(manifest.baseRef)),
  'baseRef must be HEAD or a branch under refs/heads.');
  requireThat(resources.every(resource => positive(manifest.dailyCredits?.[resource])), 'Set daily credits for code and GPU.');
  requireThat(Array.isArray(manifest.tasks), 'Expected an array of tasks.');
  const tasks = new Map();
  for (const task of manifest.tasks) {
    requireThat(typeof task.id === 'string' && taskId.test(task.id) && !tasks.has(task.id), 'Invalid or duplicate task ID.');
    requireThat(lanes.includes(task.lane) && resources.includes(task.resource), `${task.id}: unknown lane or resource.`);
    requireThat(task.resource !== 'gpu' || task.lane === 'art', `${task.id}: GPU jobs belong to art.`);
    requireThat(typeof task.title === 'string' && task.title.trim(), `${task.id}: title is required.`);
    requireThat(positive(task.credits) && task.credits <= manifest.dailyCredits[task.resource], `${task.id}: invalid credit cost.`);
    requireThat(positive(task.maxAttempts), `${task.id}: invalid retry limit.`);
    requireThat(Array.isArray(task.dependsOn), `${task.id}: specify dependsOn.`);
    requireThat(Array.isArray(task.paths) && task.paths.length && task.paths.every(scope =>
      typeof scope === 'string' && scopePath.test(scope) &&
      scope.split('/').every(segment => !['.', '..', '.git', '.dev-queue'].includes(segment.toLowerCase()))),
    `${task.id}: paths must be relative files or directory prefixes.`);
    tasks.set(task.id, task);
  }
  const visited = new Set();
  function visit(id, ancestors) {
    requireThat(tasks.has(id), `Unknown dependency ${id}.`);
    requireThat(!ancestors.includes(id), `Circular task dependency: ${[...ancestors, id].join(' → ')}.`);
    if (visited.has(id)) return;
    for (const dependency of tasks.get(id).dependsOn) visit(dependency, [...ancestors, id]);
    visited.add(id);
  }
  for (const id of tasks.keys()) visit(id, []);
  return tasks;
}

function git(root, ...args) {
  try {
    return execFileSync('git', ['-C', root, ...args], {
      encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    throw Error(error.stderr?.trim() || error.message, { cause: error });
  }
}

function listWorktrees(root) {
  return git(root, 'worktree', 'list', '--porcelain', '-z').split('\0\0').filter(Boolean).map(record => {
    const fields = record.split('\0');
    return {
      directory: fields[0].slice('worktree '.length),
      commit: fields.find(field => field.startsWith('HEAD '))?.slice(5),
      branch: fields.find(field => field.startsWith('branch '))?.slice(7),
    };
  });
}

async function testPort() {
  const server = net.createServer();
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(error => error ? reject(error) : resolve(String(port)));
    });
  });
}

async function runTests(directory) {
  const port = await testPort();
  return new Promise((resolve, reject) => {
    const child = spawn('npm test', {
      cwd: directory, shell: true, stdio: ['ignore', 2, 2], windowsHide: true,
      env: { ...process.env, CI: 'true', ASTRAL_TEST_PORT: port },
    });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) resolve();
      else reject(Error(`npm test failed (${signal || code}). Fix in the task worktree and verify again.`));
    });
  });
}

export function createQueue(root, manifest, clock = () => new Date()) {
  const tasks = validateManifest(manifest);
  const localBase = path.join(root, '.dev-queue', 'development-base');
  const repository = existsSync(path.join(localBase, '.git')) ? localBase : root;
  const stateDir = path.join(root, '.dev-queue', 'journal');
  const worktreeDir = path.join(root, '.dev-queue', 'worktrees');
  const slots = { code: manifest.codeSlots, gpu: 1 };

  async function versions() {
    const files = await fs.readdir(stateDir).catch(error => {
      if (error.code === 'ENOENT') return [];
      throw error;
    });
    return files.filter(file => /^\d{12}\.json$/.test(file)).sort();
  }

  async function readVersion(file) {
    const name = path.join(stateDir, file);
    const target = (await fs.stat(name)).isDirectory() ? path.join(name, 'record.json') : name;
    return JSON.parse(await fs.readFile(target, 'utf8'));
  }

  async function readState() {
    const latest = (await versions()).at(-1);
    if (!latest) return { sequence: 0, records: {}, spent: {} };
    return readVersion(latest);
  }

  async function update(command, id, change) {
    await fs.mkdir(stateDir, { recursive: true });
    for (let retry = 0; retry < 12; retry++) {
      const state = await readState();
      const time = clock().toISOString();
      const result = change(state, time);
      state.sequence++;
      state.event = { command, id: id || result.id, time };
      if (command !== 'claim') state.event.note = result.note;
      if (result.commit) state.event.commit = result.commit;
      const version = path.join(stateDir, String(state.sequence).padStart(12, '0') + '.json');
      const temp = path.join(stateDir, randomUUID() + '.tmp');
      const handle = await fs.open(temp, 'wx');
      try {
        try {
          await handle.writeFile(JSON.stringify(state, null, 2) + '\n');
          await handle.sync();
        } finally {
          await handle.close();
        }
        // Every version is immutable. Only one claimant can publish the next sequence.
        try {
          await fs.link(temp, version);
        } catch (error) {
          if (!['EPERM', 'ENOTSUP', 'ENOSYS'].includes(error.code)) throw error;
          // Publish a populated directory atomically on filesystems that restrict hard links.
          const staging = await fs.mkdtemp(path.join(stateDir, 'publish-'));
          try {
            await fs.rename(temp, path.join(staging, 'record.json'));
            try { await fs.rename(staging, version); }
            catch (publishError) {
              if (await fs.stat(version).then(() => true, () => false)) continue;
              throw publishError;
            }
          } finally {
            await fs.rm(staging, { recursive: true, force: true });
          }
        }
        return result;
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
      } finally {
        await fs.rm(temp, { force: true });
      }
    }
    throw Error('The queue changed repeatedly. Retry the command.');
  }

  function usage(state, time) {
    const day = time.slice(0, 10);
    return state.spent[day] ?? { code: 0, gpu: 0 };
  }

  function blocker(task, state, time) {
    const record = own(state.records, task.id);
    if (record && record.status !== 'pending') return record.status;
    if ((record?.attempts ?? 0) >= task.maxAttempts) return 'attempt limit';
    const unmet = task.dependsOn.find(id => own(state.records, id)?.status !== 'done');
    if (unmet) return 'awaiting ' + unmet;
    if (usage(state, time)[task.resource] + task.credits > manifest.dailyCredits[task.resource]) return 'daily credit limit';
    const active = Object.values(state.records).filter(item => item.status === 'active');
    if (task.resource === 'code' && active.some(item => item.resource === 'code' && item.worker === desktopWorker)) return 'desktop code worker active';
    if (active.filter(item => item.resource === task.resource).length >= slots[task.resource]) return task.resource + ' slots full';
    const conflict = active.find(item => item.paths.some(a => task.paths.some(b => overlaps(a, b.toLowerCase()))));
    if (conflict) return 'file ownership: ' + conflict.id;
    return null;
  }

  function getTask(id) {
    const task = tasks.get(id);
    requireThat(task, `Unknown task ${id || '(missing ID)'}.`);
    return task;
  }

  function checkActive(state, id) {
    const record = own(state.records, id);
    requireThat(record?.status === 'active', `${id} has no active claim.`);
    return record;
  }

  function noteText(note) {
    requireThat(typeof note === 'string' && note.trim().length > 0, 'Include a checkpoint, result, or error note.');
    return note.trim();
  }

  function expectedCheckout(id) {
    const directory = path.join(worktreeDir, id);
    const branch = 'refs/heads/task/' + id;
    const checkout = listWorktrees(repository).find(item => path.resolve(item.directory) === directory);
    requireThat(!checkout || checkout.branch === branch, `Worktree path is already registered to ${checkout?.branch}.`);
    return { directory, branch, checkout };
  }

  return {
    repository,
    async status() {
      const state = await readState();
      const time = clock().toISOString();
      return {
        day: time.slice(0, 10), slots, spent: usage(state, time), dailyCredits: manifest.dailyCredits,
        tasks: [...tasks.values()].map(task => ({
          id: task.id, lane: task.lane, title: task.title, resource: task.resource, credits: task.credits,
          paths: task.paths, status: 'pending',
          ...own(state.records, task.id), blocker: blocker(task, state, time),
        })),
      };
    },

    async history(id) {
      if (id) getTask(id);
      const events = [];
      for (const file of await versions()) {
        const { event } = await readVersion(file);
        if (!id || event.id === id) events.push(event);
      }
      return events;
    },

    async claim(id, worker = 'local') {
      if (id) getTask(id);
      const head = git(repository, 'rev-parse', '--verify', (manifest.baseRef ?? 'HEAD') + '^{commit}').trim();
      return update('claim', id, (state, time) => {
        const task = id ? tasks.get(id) : [...tasks.values()].find(candidate => !blocker(candidate, state, time));
        requireThat(task, 'No task is ready to claim.');
        const reason = blocker(task, state, time);
        requireThat(!reason, `${task.id}: ${reason}.`);
        if (task.resource === 'code' && worker === desktopWorker) {
          requireThat(!Object.values(state.records).some(item => item.resource === 'code' && item.status === 'active'),
            'Another code worker holds an active claim.');
        }
        const previous = own(state.records, task.id);
        const base = previous?.base ?? head;
        for (const dependency of task.dependsOn) {
          try {
            git(repository, 'merge-base', '--is-ancestor', state.records[dependency].commit, base);
          } catch (error) {
            throw Error(`Integrate tested commit from ${dependency} into the task base first.`, { cause: error });
          }
        }
        const day = time.slice(0, 10);
        const spent = state.spent[day] = usage(state, time);
        spent[task.resource] += task.credits;
        return state.records[task.id] = {
          ...previous, id: task.id, worker: noteText(worker), status: 'active', started: time,
          resource: task.resource, paths: task.paths.map(scope => scope.toLowerCase()),
          attempts: (previous?.attempts ?? 0) + 1, base,
        };
      });
    },

    async worktree(id) {
      getTask(id);
      const record = checkActive(await readState(), id);
      const { directory, branch, checkout } = expectedCheckout(id);
      if (checkout) return { directory, branch, base: record.base, reused: true };
      await fs.mkdir(worktreeDir, { recursive: true });
      // Git owns the actual checkout and branch. Let it fail on permissions or an existing branch.
      git(repository, 'worktree', 'add', '-b', branch.slice('refs/heads/'.length), '--', directory, record.base);
      return { directory, branch, base: record.base, reused: false };
    },

    async record(command, id, note) {
      getTask(id);
      note = noteText(note);
      return update(command, id, (state, time) => {
        const record = own(state.records, id);
        if (command === 'retry') {
          requireThat(record?.status === 'failed', `${id} is not failed.`);
          requireThat(record.attempts < tasks.get(id).maxAttempts, `${id} has exhausted its attempts.`);
          record.status = 'pending';
        } else {
          checkActive(state, id);
          if (command === 'fail') record.status = 'failed';
        }
        record.note = note;
        record.updated = time;
        return record;
      });
    },

    async finish(id, note) {
      const task = getTask(id);
      note = noteText(note);
      const record = checkActive(await readState(), id);
      const { directory, checkout } = expectedCheckout(id);
      requireThat(checkout, `Create the worktree for ${id} first.`);
      requireThat(checkout.commit !== record.base, 'Commit the task changes first.');
      git(directory, 'merge-base', '--is-ancestor', record.base, checkout.commit);
      const changed = git(directory, 'diff', '--no-renames', '--name-only', '-z', record.base, checkout.commit)
        .split('\0').filter(Boolean);
      requireThat(changed.length > 0 && changed.every(file =>
        task.paths.some(scope => file.toLowerCase() === scope.toLowerCase() ||
          file.toLowerCase().startsWith(scope.toLowerCase() + '/'))), 'Commit changes outside assigned paths or no changes.');
      function checkCheckout() {
        requireThat(git(directory, 'rev-parse', 'HEAD').trim() === checkout.commit &&
          git(directory, 'symbolic-ref', 'HEAD').trim() === checkout.branch &&
          !git(directory, 'status', '--porcelain'), 'Task checkout must be clean and stay at the same commit during tests.');
      }
      checkCheckout();
      await runTests(directory);
      checkCheckout();
      return update('finish', id, (state, time) => {
        const current = checkActive(state, id);
        requireThat(current.attempts === record.attempts, 'Task claim changed during tests.');
        Object.assign(current, { status: 'done', note, commit: checkout.commit, verified: 'npm test', updated: time });
        return current;
      });
    },
  };
}

async function main() {
  const local = fileURLToPath(new URL('..', import.meta.url));
  const [command, id, ...message] = process.argv.slice(2);
  if (command === 'check') {
    const manifest = JSON.parse(await fs.readFile(new URL('./dev-tasks.json', import.meta.url), 'utf8'));
    console.log(`Queue manifest valid (${validateManifest(manifest).size} tasks).`);
    return;
  }
  const primary = path.resolve(listWorktrees(local)[0].directory);
  let root = primary;
  if (path.basename(primary) === 'development-base' && path.basename(path.dirname(primary)) === '.dev-queue') {
    root = path.resolve(primary, '../..');
  }
  const manifest = JSON.parse(await fs.readFile(path.join(root, 'tools', 'dev-tasks.json'), 'utf8'));
  const queue = createQueue(root, manifest);
  const note = message.join(' ');
  let result;
  switch (command) {
    case 'status': result = await queue.status(); break;
    case 'history': result = await queue.history(id); break;
    case 'claim': result = await queue.claim(id, note || undefined); break;
    case 'worktree': result = await queue.worktree(id); break;
    case 'checkpoint':
    case 'fail':
    case 'retry': result = await queue.record(command, id, note); break;
    case 'finish': result = await queue.finish(id, note); break;
    default: throw Error('Usage: dev-queue.mjs check|status|history|claim|worktree|checkpoint|fail|retry|finish [id] [note]');
  }
  console.log(JSON.stringify(result, null, 2));
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
