import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as wait } from 'node:timers/promises';
import test from 'node:test';
import { acquireDispatch, dispatchOwner, recoverDispatch } from './astral-art-paths.mjs';

test('shared GPU dispatch serializes holders and resumes after an exited owner', async t => {
  const path = await fs.mkdtemp(join(tmpdir(), 'astral-art-test-'));
  const cache = pathToFileURL(path + sep);
  t.after(async () => {
    for (const name of await fs.readdir(cache)) await fs.unlink(new URL(name, cache));
    await fs.rmdir(cache);
  });
  const release = await acquireDispatch(cache);
  const first = await dispatchOwner(cache);
  let acquired = false;
  const queued = acquireDispatch(cache, { pollMs: 10, timeoutMs: 5000 }).then(unlock => {
    acquired = true;
    return unlock;
  });
  try {
    await assert.rejects(recoverDispatch(cache), /仍在執行/);
    await wait(50);
    assert.equal(acquired, false);
  } finally { await release(); }
  const releaseNext = await queued;
  assert.notEqual((await dispatchOwner(cache)).token, first.token);
  await releaseNext();

  const entry = new URL('./astral-art-paths.mjs', import.meta.url).href;
  const child = spawn(process.execPath, ['--input-type=module', '-e',
    `import { acquireDispatch } from ${JSON.stringify(entry)};
      await acquireDispatch(new URL(process.argv[1]));`, cache.href],
  { stdio: 'inherit' });
  assert.equal((await once(child, 'exit'))[0], 0);
  assert.equal((await dispatchOwner(cache)).pid, child.pid);
  assert.equal(await recoverDispatch(cache), true);
  assert.equal(await dispatchOwner(cache), null);
});
