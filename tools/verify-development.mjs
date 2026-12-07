import { spawnSync } from 'node:child_process';

const npm = process.env.npm_execpath;
if (!npm) throw Error('Run this check with npm run dev:verify');

function run(args, env = process.env) {
  const result = spawnSync(process.execPath, args, { env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}

run(['tools/dev-queue.mjs', 'check']);
run(['--test', 'tools/dev-queue.test.mjs', 'tools/astral-art.test.mjs']);
run([npm, 'run', 'art:check']);
run([npm, 'run', 'build']);
run([npm, 'test'], {
  ...process.env,
  ASTRAL_TEST_DIST: '1',
});
