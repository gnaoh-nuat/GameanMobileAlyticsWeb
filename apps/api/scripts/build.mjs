// Đóng gói api thành dist/*.js. Gộp luôn @trainaway/contract (viết bằng TS),
// còn các thư viện trong dependencies để nguyên, Node tự nạp từ node_modules.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const external = Object.keys(pkg.dependencies).filter((d) => !d.startsWith('@trainaway/'));

await build({
  entryPoints: ['src/server.ts', 'src/job.ts'],
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  external,
  logLevel: 'info',
});
