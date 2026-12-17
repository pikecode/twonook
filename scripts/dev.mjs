import { spawn } from 'node:child_process';

const children = [
  spawn('npx', ['wrangler', 'dev', '--port', '8787', '--local', '--infer-origin-from-routes=false'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  }),
  spawn('npx', ['vite'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  }),
];

function shutdown(signal) {
  for (const child of children) {
    if (!child.killed) {
      child.kill(signal);
    }
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

for (const child of children) {
  child.on('exit', (code) => {
    shutdown('SIGTERM');
    process.exit(code ?? 0);
  });
}
