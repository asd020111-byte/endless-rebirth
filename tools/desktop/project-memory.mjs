import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createQueue } from '../dev-queue.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const desktop = path.join(root, '.dev-queue', 'desktop');
const memory = path.join(desktop, 'project-memory');
const labels = { pending: '待開發', active: '開發中', failed: '需處理', done: '已完成' };

export async function remember(kind, text, directory = memory) {
  if (!text?.trim()) throw Error('請填寫紀錄內容。');
  const time = new Date().toISOString();
  await fs.mkdir(directory, { recursive: true });
  const file = path.join(directory, time.replaceAll(':', '-') + '-' + randomUUID());
  await fs.writeFile(file + '.tmp', JSON.stringify({ time, kind, text: text.trim() }), { flag: 'wx' });
  await fs.rename(file + '.tmp', file + '.json');
}

export async function notes(directory = memory) {
  let files;
  try { files = await fs.readdir(directory); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  return Promise.all(files.filter(f => f.endsWith('.json')).sort().reverse().map(async f =>
    JSON.parse(await fs.readFile(path.join(directory, f), 'utf8'))));
}

function localDay(time) {
  return new Date(time).toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });
}

export async function overview() {
  const read = f => fs.readFile(path.join(root, f), 'utf8');
  const queue = createQueue(root, JSON.parse(await read('tools/dev-tasks.json')));
  const [{ tasks }, history, entries, log, rules] = await Promise.all([
    queue.status(), queue.history(), notes(), read('DEVELOPMENT_LOG.md'), read('AGENTS.md'),
  ]);
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true }).trim();
  const versions = git('log', '-8', '--format=%h %s');
  const events = [...entries, ...history.map(e => ({
    time: e.time, kind: ({ claim: '開始任務', checkpoint: '進度', finish: '完成', fail: '問題', retry: '重試' })[e.command] || e.command,
    text: [tasks.find(t => t.id === e.id)?.title || e.id, e.note, e.commit].filter(Boolean).join('　'),
  }))].sort((a, b) => b.time.localeCompare(a.time));
  const format = e => localDay(e.time) + '　' + e.kind + '　' + e.text;
  const recent = log.trim().split(/^## /m).at(-1).trim();
  const follow = entries.find(e => ['下一步', '待決策', '問題', '驗收通過', '驗收待修', '測試失敗', '美術待驗收', '版本待驗收'].includes(e.kind));
  const active = tasks.find(t => t.status === 'failed') || tasks.find(t => t.status === 'active');
  const ready = tasks.find(t => !t.blocker);
  let next = active?.title || (ready ? '開啟遊戲驗收，再記下結果：' + ready.title : '檢閱任務進度與版本紀錄');
  if (follow && follow.kind !== '驗收通過') next = follow.kind + '　' + follow.text;
  const now = Date.now();
  const report = days => events.filter(e => localDay(e.time) >= localDay(now - (days - 1) * 86400000)).map(format).join('\n') || '這段期間尚無任務或驗收紀錄。';
  return {
    next, summary: '開發佇列　' + tasks.filter(t => t.status === 'done').length + ' / ' + tasks.length + ' 項完成',
    progress: tasks.map(t => (labels[t.status] || t.status) + (t.status === 'pending' && t.blocker ? '（等待條件）' : '') + '　' + t.title).join('\n'),
    recent, versions, rules: rules.trim(),
    art: '劍士以 art-reference/approved 的核准原圖為準。保留藍披風、盔甲與武器，採斜俯視角。\n' +
      entries.filter(e => ['企劃', '美術基準'].includes(e.kind)).map(format).join('\n'),
    journal: events.map(format).join('\n'),
    daily: report(1), weekly: report(7),
  };
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  if (process.argv[2] === 'add') {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    await remember(process.argv[3], Buffer.concat(chunks).toString('utf8'));
  } else console.log(JSON.stringify(await overview()));
}
