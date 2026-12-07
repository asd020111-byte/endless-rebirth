import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import net from 'node:net';
import { createHash, randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline';
import { setTimeout as wait } from 'node:timers/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createQueue, desktopWorker } from '../dev-queue.mjs';
import { launchAcceptanceBrowser, prepareProfile } from './acceptance.mjs';
import { notes, remember } from './project-memory.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const selfTest = process.argv.includes('--self-test');
const dir = path.join(root, '.dev-queue', selfTest ? 'desktop-test' : 'desktop');
const requests = path.join(dir, 'requests');
const workerId = desktopWorker;
const node = process.execPath;
const poll = selfTest ? 100 : 800;
const codex = process.env.ASTRAL_CODEX || 'codex.exe';
const comfy = process.env.ASTRAL_COMFY_URL || 'http://127.0.0.1:8188';
const logPath = path.join(dir, 'console.log');
const status = { pid: process.pid, mode: '啟動中', code: '', art: '', utility: '', game: '' };
let game;
let browser;
let logWrites = Promise.resolve();
let nextArtProbe = 0;

function log(message) {
  logWrites = logWrites.then(() => fs.appendFile(logPath, new Date().toISOString() + ' ' + message + '\n'));
  return logWrites;
}

async function save(name, value) {
  const target = path.join(dir, name);
  const temp = target + '.' + randomUUID();
  await fs.writeFile(temp, JSON.stringify(value), { flag: 'wx' });
  try {
    for (let attempt = 0; ; attempt++) {
      try { await fs.rename(temp, target); return; }
      catch (error) {
        if (attempt === 4 || !['EBUSY', 'EACCES', 'EPERM'].includes(error.code)) throw error;
        await wait(20 * (attempt + 1));
      }
    }
  } finally {
    await fs.rm(temp, { force: true });
  }
}

async function load(name, fallback) {
  try { return JSON.parse(await fs.readFile(path.join(dir, name), 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; return fallback; }
}

const exists = file => fs.access(file).then(() => true, () => false);
const flag = name => exists(path.join(dir, name));
const tool = name => path.join(root, 'tools', name + '.mjs');
const git = (cwd, ...args) => execFileSync('git.exe', args, {
  cwd, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
}).trim();

function run(file, args, { cwd = root, input, handle, quiet = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { cwd, windowsHide: true, stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'] });
    let events = Promise.resolve();
    const reads = [child.stdout, child.stderr].map((stream, index) => {
      const lines = createInterface({ input: stream });
      lines.on('line', line => {
        events = events.then(async () => {
          if (handle) await handle(line, index);
          if (!quiet) await log(line);
        });
      });
      return new Promise(done => lines.once('close', done));
    });
    child.once('error', reject);
    child.once('close', async code => {
      try { await Promise.all(reads); await events; resolve(code ?? 1); }
      catch (error) { reject(error); }
    });
    if (input) {
      child.stdin.on('error', () => {});
      child.stdin.end(input);
    }
  });
}

async function runTool(name, ...args) {
  if (await run(node, [tool(name), ...args])) throw Error(name + ' 執行失敗，請查看日誌。');
}

function quotaDelay(attempts) {
  return Math.min(6 * 60 * 60, 15 * 60 * 2 ** Math.min(attempts - 1, 5));
}

async function codeTask() {
  const manifest = JSON.parse(await fs.readFile(tool('dev-tasks').replace(/\.mjs$/, '.json'), 'utf8'));
  const queue = createQueue(root, manifest);
  const snapshot = await queue.status();
  const owned = snapshot.tasks.find(task => task.resource === 'code' && task.status === 'active' && task.worker === workerId);
  const other = snapshot.tasks.find(task => task.resource === 'code' && task.status === 'active' && task.worker !== workerId);
  if (other) return '等待外部開發工作結束：' + other.id;
  const next = owned || snapshot.tasks.find(task => task.resource === 'code' && !task.blocker);
  if (!next) return '等待可執行任務（依賴與每日點數見任務佇列）';
  const base = owned?.base || manifest.baseRef || 'HEAD';
  try {
    for (const file of ['package-lock.json', 'tools/test-game.mjs', 'public/game/save.js']) {
      git(queue.repository, 'cat-file', '-e', base + ':' + file);
    }
  } catch {
    return '開發基線缺少現行測試或遊戲檔；請先把已審核的變更提交至任務基線。';
  }
  const protectedPaths = ['art-reference', 'public/art', '.git', '.art-factory', '.dev-queue', 'node_modules'];
  if (next.paths.some(scope => protectedPaths.some(protectedPath => {
    const normalized = scope.toLowerCase();
    return normalized === protectedPath || normalized.startsWith(protectedPath + '/') || protectedPath.startsWith(normalized + '/');
  }))) {
    throw Error('任務範圍包含受保護路徑：' + next.id);
  }
  const stateName = 'code-' + next.id + '.json';
  const checkpoint = await load(stateName, { attempts: 0 });
  if (checkpoint.retryAt > Date.now()) return '額度退避至 ' + new Date(checkpoint.retryAt).toLocaleString('zh-TW');
  if (checkpoint.hold) return '等待重試：' + next.id + '，請查看日誌。';
  if (!owned) await queue.claim(next.id, workerId);
  const { directory } = await queue.worktree(next.id);
  const deps = path.join(directory, 'node_modules');
  const depsReady = path.join(deps, '.astral-desktop-ready');
  if (!await exists(depsReady)) {
    const code = await run('cmd.exe', ['/d', '/c', 'npm', 'ci', '--offline', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: directory });
    if (code) throw Error('獨立工作目錄缺少離線 npm 套件，請先備妥該工作目錄的相依套件。');
    await fs.writeFile(depsReady, '');
  }

  const prompt = [
    '專案交接（以下是歷史紀錄，任務範圍以本次派工為準）：',
    ...(await notes()).filter(e => ['下一步','決策','問題','待決策','驗收通過','驗收待修','企劃','美術基準'].includes(e.kind)).slice(0, 20).reverse().map(e => e.kind + '：' + e.text.slice(0, 2000)),
    '完成《星界冒險錄》任務 ' + next.id + '：' + next.title,
    '只可修改並提交以下範圍：' + next.paths.join(', '),
    '先讀 AGENTS.md 並檢查目前工作目錄及前次變更。只在此任務工作目錄工作。保留 er01 存檔相容性與原有功能。不得修改正式美術、其他工作目錄、Git 鎖或遠端，不購買服務。',
    '跑 npm test，成功後只提交任務內容。不要 push 或合併。回報具體結果。前次紀錄：' + (next.note || '無'),
  ].join('\n');

  status.code = '開發中：' + next.id;
  await save('status.json', status);
  await queue.record('checkpoint', next.id, '控制台執行中。工作目錄：' + directory);
  const args = checkpoint.session
    ? ['-a', 'never', 'exec', 'resume', '--json', checkpoint.session, '-']
    : ['-a', 'never', 'exec', '--json', '-'];
  // Resume does not expose --sandbox on all CLI versions. Apply it through config on both paths.
  args.unshift('-c', 'sandbox_mode="workspace-write"');
  let quota = false;
  let completed = false;
  let providerError = false;
  const exit = await run(codex, args, {
    cwd: directory, input: prompt, quiet: true,
    async handle(line, stderr) {
      let event;
      if (!stderr) {
        try { event = JSON.parse(line); } catch { /* CLI diagnostic */ }
      }
      if (event?.type === 'thread.started' && /^[0-9a-f-]{36}$/i.test(event.thread_id)) {
        checkpoint.session = event.thread_id;
        await save(stateName, checkpoint);
      }
      if (event?.type === 'turn.completed') completed = true;
      if (event?.type === 'error' || event?.type === 'turn.failed') providerError = true;
      if (event && !['error', 'turn.failed'].includes(event.type)) return;
      const message = event?.error?.message || event?.message || line;
      if (/\b429\b|usage limit|rate limit|quota|insufficient credits|out of (?:codex )?credits/i.test(message)) quota = true;
      await log('Codex：' + message);
    },
  });
  if (quota) {
    checkpoint.attempts++;
    checkpoint.retryAt = Date.now() + quotaDelay(checkpoint.attempts) * 1000;
    await save(stateName, checkpoint);
    await queue.record('checkpoint', next.id, '額度限制，已保留工作目錄與工作階段。');
    return '額度退避至 ' + new Date(checkpoint.retryAt).toLocaleString('zh-TW');
  }
  try {
    if (exit || providerError || !completed) throw Error('Codex 未完成，已保留工作目錄。');
    await queue.finish(next.id, '控制台完成任務並通過 Playwright。');
  } catch (error) {
    checkpoint.hold = true;
    await save(stateName, checkpoint);
    await queue.record('checkpoint', next.id, error.message);
    throw error;
  }
  return '完成：' + next.id;
}

async function artTask(id) {
  await runTool('astral-factory', 'guided');
  await runTool('astral-factory', 'generate', 'forest', 'monster', 'pet', 'npc', 'equipment', 'slash');
  await runTool('pack-guided-art');
  const cache = path.join(root, '.art-factory');
  const report = JSON.parse(await fs.readFile(path.join(cache, 'guided', 'report.json'), 'utf8'));
  const retry = report.rejected.filter(frame => frame.reason !== 'missing' && !frame.attemptedRetry);
  if (retry.length) {
    await runTool('astral-factory', 'guided-retry', ...retry.map(frame => frame.name));
    await runTool('pack-guided-art');
  }
  const output = path.join(cache, 'review', 'desktop-' + id);
  await runTool('build-astral-art', output);
  await runTool('check-astral-art', output);
  await preview();
  return '審核素材：' + output;
}

async function preview() {
  await startGame();
  const address = 'http://127.0.0.1:5187/art/astral/animation.html';
  const page = browser.pages().find(tab => tab.url() === address) || await browser.newPage();
  await page.goto(address);
  await page.bringToFront();
}

async function syncIssues() {
  const origin = git(root, 'remote', 'get-url', 'origin');
  const repo = origin.match(/^(?:https:\/\/github\.com\/|git@github\.com:)([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/)?.[1];
  if (!repo) throw Error('origin 不是 GitHub 倉庫。');
  const result = await fetch('https://api.github.com/repos/' + repo + '/issues?state=open&per_page=100', {
    headers: { accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(10_000),
  });
  if (!result.ok) throw Error('GitHub 回應 HTTP ' + result.status + '。公開 Issues 同步需要可連線的公開倉庫。');
  const items = (await result.json()).filter(item => !item.pull_request);
  await save('github-issues.json', {
    synced: new Date().toISOString(),
    hasMore: (result.headers.get('link') || '').includes('rel="next"'),
    issues: items.map(({ number, title, html_url }) => ({ number, title, url: html_url })),
  });
  return '同步 ' + items.length + ' 筆公開議題（供審閱）';
}

async function startGame() {
  const address = 'http://127.0.0.1:5187/';
  if (browser && game) {
    const page = browser.pages().find(tab => tab.url().startsWith(address)) || await browser.newPage();
    if (!page.url().startsWith(address)) await page.goto(address);
    await page.bringToFront();
    return '已切換到既有驗收瀏覽器';
  }

  if (game) await stopGame();
  const profile = await prepareProfile(root, dir, log);
  const { createServer } = await import('vite');
  const server = await createServer({ root, server: { host: '127.0.0.1', port: 5187, strictPort: true } });
  server.watcher.on('error', error => void log('驗收 Vite 監控錯誤：' + error.message));
  try {
    await server.listen();
    const context = await launchAcceptanceBrowser(profile);
    game = server;
    browser = context;
    context.once('close', () => {
      if (browser !== context) return;
      browser = undefined;
      status.game = '';
      // Await this close before any subsequent games can bind to the acceptance port.
      game = server.close();
      void game.catch(error => log('關閉驗收 Vite：' + error.message));
    });
    const page = context.pages()[0] || await context.newPage();
    await page.goto(address);
    await page.bringToFront();
    status.game = address;
    const hasSave = await page.evaluate(() => localStorage.getItem('er01') !== null);
    await log('已開啟驗收瀏覽器，er01：' + (hasSave ? '可讀取' : '此驗收設定檔尚無存檔'));
    return '已開啟驗收瀏覽器';
  } catch (error) {
    await stopGame();
    await server.close();
    throw error;
  }
}

async function stopGame() {
  const context = browser;
  const server = game;
  browser = undefined;
  game = undefined;
  status.game = '';
  try { await context?.close(); }
  finally {
    if (server?.close) await server.close();
    else await server;
  }
}

async function testWithRetry(key) {
  const delays = [1000, 2000];
  const total = delays.length + 1;
  for (let attempt = 1; attempt <= total; attempt++) {
    if (attempt > 1 && await flag('stop')) throw Error('停止收尾，已取消待執行的測試重試。');
    const output = path.join(dir, 'playwright-results', key, 'attempt-' + attempt);
    status.utility = 'Playwright 測試 ' + attempt + '/' + total;
    await log(status.utility + '，輸出 ' + output);
    try {
      const exit = await run(node, [tool('test-game'), '--output', output]);
      if (exit !== 0) throw Error('測試程序結束代碼 ' + exit);
      return 'Playwright 測試通過';
    } catch (error) {
      await log('Playwright 第 ' + attempt + ' 次失敗：' + error.message);
      if (attempt === total) throw Error('Playwright 已執行 ' + total + ' 次仍失敗，請查看各次紀錄。');
      if (await flag('stop')) throw Error('停止收尾，已取消待執行的測試重試。');
      const delay = delays[attempt - 1];
      status.utility = 'Playwright 失敗，' + delay / 1000 + ' 秒後重試';
      await log(status.utility);
      await wait(delay);
    }
  }
}
const pipe = '\\\\.\\pipe\\astral-desktop-' + createHash('sha256').update(dir.toLowerCase()).digest('hex').slice(0, 24);
const owner = net.createServer(socket => socket.end());
const busy = new Map();

async function job(lane, key, action, requestFile) {
  if (busy.has(lane)) return;
  const work = (async () => {
    const journal = 'inflight-' + lane + '.json';
    status[lane] = '執行中：' + key;
    await save(journal, { key, pid: process.pid });
    try {
      if (lane !== 'code') await log('開始 ' + key);
      status[lane] = await action();
      if (!selfTest) {
        if (lane === 'art') await remember('美術待驗收', status[lane]);
        if (lane === 'code' && status[lane].startsWith('完成：')) await remember('版本待驗收', status[lane]);
        if (key === 'test') await remember('測試通過', status[lane]);
      }
      if (lane !== 'code' || status[lane].startsWith('完成：')) await log(key + '：' + status[lane]);
    } catch (error) {
      status[lane] = '錯誤：' + error.message;
      if (!selfTest) await remember(key === 'test' ? '測試失敗' : '問題', key + '：' + error.message);
      await log(key + '：' + (error.stderr?.trim() || error.message));
      if (lane === 'art' && requestFile) await fs.rename(requestFile, requestFile + '.failed');
      if (lane === 'code') await fs.writeFile(path.join(dir, 'code-error'), error.message);
    }
    if (requestFile) await fs.rm(requestFile, { force: true });
    await fs.unlink(path.join(dir, journal));
  })();
  busy.set(lane, work);
  work.then(() => busy.delete(lane), error => {
    void log(error.message);
    process.exitCode = 1;
  });
}

async function main() {
  try {
    await new Promise((resolve, reject) => owner.once('error', reject).listen(pipe, resolve));
  } catch (error) {
    if (error.code === 'EADDRINUSE') { process.exitCode = 17; return; }
    throw error;
  }
  try {
    await fs.mkdir(requests, { recursive: true });
    // An unexpected controller exit may leave an active child. Require manual verification before redispatch.
    const interrupted = new Set();
    for (const lane of ['code', 'art', 'utility']) {
      if (await flag('inflight-' + lane + '.json')) {
        interrupted.add(lane);
        status[lane] = '上次非正常中斷，請確認舊程序已結束後復原。';
      }
    }
    let nextCodePoll = 0;
    await log('控制台背景程序啟動 PID ' + process.pid);
    for (;;) {
      const stopping = await flag('stop');
      const paused = await flag('pause');
      const names = (await fs.readdir(requests)).filter(name => /^\d+-[0-9a-f]+-(art|test|game|preview|sync|retry)\.job$/.test(name)).sort();
      status.pending = names.length;
      status.mode = stopping ? '停止中，等待目前工作結束' : paused ? '已暫停派工' : '運作中';
      if (process.exitCode) break;
      if (stopping && !busy.size) break;
      if (!stopping) {
        const art = names.find(name => name.endsWith('-art.job'));
        if (art && !paused && !interrupted.has('art') && !busy.has('art')) {
          if (Date.now() >= nextArtProbe) {
            nextArtProbe = Date.now() + 5000;
            let ready = selfTest;
            if (!ready) {
              try {
                const probe = await fetch(new URL('/system_stats', comfy), { signal: AbortSignal.timeout(900) });
                ready = probe.ok && !!(await probe.json()).system;
              } catch { /* keep the request queued */ }
            }
            if (ready) await job('art', art, () => selfTest ? wait(220, '模擬完成') : artTask(art.slice(0, -8)), path.join(requests, art));
            else status.art = '等待本機 ComfyUI API，工作已保留。';
          }
        }
        const utility = names.find(name => !name.endsWith('-art.job'));
        if (utility && !busy.has('utility') && !interrupted.has('utility')) {
          const type = utility.split('-').at(-1).slice(0, -4);
          await job('utility', type, async () => {
            if (selfTest) return wait(220, '模擬完成');
            switch (type) {
              case 'test': return testWithRetry(utility.slice(0, -4));
              case 'game': return startGame();
              case 'preview': await preview(); return '動畫可預覽';
              case 'sync': return syncIssues();
              case 'retry': {
                for (const file of await fs.readdir(dir)) {
                  if (!/^code-[a-z0-9-]+\.json$/.test(file)) continue;
                  const record = await load(file, {});
                  if (record.hold) await save(file, { ...record, hold: false });
                }
                await fs.rm(path.join(dir, 'code-error'), { force: true });
                return '已解除開發錯誤暫停';
              }
            }
          }, path.join(requests, utility));
        }
        if (!paused && !selfTest && !interrupted.has('code') && !busy.has('code') && Date.now() >= nextCodePoll &&
            await flag('auto-code') && !await flag('code-error') && !names.some(name => name.endsWith('-retry.job'))) {
          nextCodePoll = Date.now() + 10_000;
          await job('code', '開發佇列', codeTask);
        }
      }
      await save('status.json', status);
      await wait(poll);
    }
    try { await stopGame(); }
    catch (error) { await log('關閉驗收工作：' + error.message); }
    await Promise.allSettled(busy.values());
    await fs.rm(path.join(dir, 'stop'), { force: true });
    status.mode = '已停止';
    status.game = '';
    await save('status.json', status);
    await log('控制台背景程序停止');
  } finally {
    owner.close();
  }
}

main().catch(async error => {
  console.error(error);
  await log(error.message).catch(() => {});
  process.exitCode = 1;
});
