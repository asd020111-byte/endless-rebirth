import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const toolRoot = new URL('../', import.meta.url);

export function artCache() {
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
    cwd: fileURLToPath(toolRoot), encoding: 'utf8',
  }).trim();
  return pathToFileURL(join(dirname(common), '.art-factory') + '/');
}

export async function dispatchOwner(cache) {
  try { return JSON.parse(await fs.readFile(new URL('dispatch.lock', cache), 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; return null; }
}

export async function acquireDispatch(cache, { timeoutMs = 600_000, pollMs = 1000 } = {}) {
  await fs.mkdir(cache, { recursive: true });
  const lock = new URL('dispatch.lock', cache);
  const token = randomUUID();
  const ticket = new URL('dispatch-' + token + '.tmp', cache);
  const owner = { pid: process.pid, token, since: new Date().toISOString() };
  await fs.writeFile(ticket, JSON.stringify(owner), { flag: 'wx' });
  const deadline = Date.now() + timeoutMs;
  try {
    while (true) {
      try {
        // Publish the owner record and acquire the lock in the same filesystem operation.
        await fs.link(ticket, lock);
        return () => fs.unlink(lock);
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
      }
      if (Date.now() >= deadline) throw Error('等待共享 GPU 佇列逾時。請執行 art:status 檢查派發者。');
      await wait(pollMs);
    }
  } finally {
    await fs.unlink(ticket).catch(error => console.error(`無法清理 GPU 票據：${error.message}`));
  }
}

export async function recoverDispatch(cache) {
  const marker = new URL('dispatch-recovery.lock', cache);
  await fs.mkdir(cache, { recursive: true });
  const handle = await fs.open(marker, 'wx');
  try {
    const owner = await dispatchOwner(cache);
    if (!owner) return false;
    if (!Number.isSafeInteger(owner.pid) || owner.pid <= 0) throw Error('共享鎖沒有可核對的程序 ID。');
    try { process.kill(owner.pid, 0); }
    catch (error) {
      if (error.code !== 'ESRCH') throw error;
      if ((await dispatchOwner(cache))?.token !== owner.token) return false;
      await fs.unlink(new URL('dispatch.lock', cache));
      return true;
    }
    throw Error(`程序 ${owner.pid} 仍在執行，共享鎖保留。`);
  } finally {
    await handle.close();
    await fs.unlink(marker);
  }
}
