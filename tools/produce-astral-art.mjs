import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { artCache } from './astral-art-paths.mjs';

const tools = new URL('./', import.meta.url);
function run(file, ...args) {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL(file, tools)), ...args], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}

run('astral-factory.mjs', 'guided');
run('astral-factory.mjs', 'generate', 'forest', 'monster', 'pet', 'npc', 'equipment', 'slash');
run('pack-guided-art.mjs');
const report = JSON.parse(await fs.readFile(new URL('guided/report.json', artCache()), 'utf8'));
const rejected = report.rejected.filter(frame => frame.reason !== 'missing' && !frame.attemptedRetry);
if (rejected.length) {
  run('astral-factory.mjs', 'guided-retry', ...rejected.map(frame => frame.name));
  run('pack-guided-art.mjs');
}
const review = fileURLToPath(new URL('review/produce-' + randomUUID(), artCache()));
run('build-astral-art.mjs', review);
run('check-astral-art.mjs', review);
console.log('Review bundle: ' + review);
run('test-game.mjs');
