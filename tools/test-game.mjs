import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer as createPortProbe } from 'node:net';
import { createServer, preview } from 'vite';

const require = createRequire(import.meta.url);
const explicitPort = process.env.ASTRAL_TEST_PORT;
const port = explicitPort === undefined ? await freePort() : Number(explicitPort);
if (explicitPort !== undefined && (!Number.isInteger(port) || port < 1024 || port > 65535)) {
  throw Error('ASTRAL_TEST_PORT must be an integer from 1024 to 65535');
}
const options = { host: '127.0.0.1', port, strictPort: true };
const built = process.env.ASTRAL_TEST_DIST === '1';
const vite = built ? await preview({ preview: options }) : await createServer({ server: { ...options, watch: null } });
try {
  if (!built) await vite.listen();
  const address = vite.httpServer.address();
  const args = [require.resolve('@playwright/test/cli'), 'test', ...process.argv.slice(2)];
  process.exitCode = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      env: { ...process.env, ASTRAL_TEST_PORT: String(address.port), ASTRAL_TEST_SERVER_READY: '1' },
      stdio: 'inherit',
    });
    child.once('error', reject);
    child.once('exit', code => resolve(code ?? 1));
  });
} finally {
  await vite.close();
}

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createPortProbe().once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(error => error ? reject(error) : resolve(port));
    });
  });
}
