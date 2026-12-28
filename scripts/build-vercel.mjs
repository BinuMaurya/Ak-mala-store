import { cp, rm } from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDirectory = path.join(projectRoot, 'public');
const distDirectory = path.join(projectRoot, 'dist');
const publicAssetsDirectory = path.join(publicDirectory, '_vercel');

await rm(path.join(publicDirectory, 'index.html'), { force: true });
await rm(publicAssetsDirectory, { recursive: true, force: true });

const viteCli = path.join(projectRoot, 'node_modules', 'vite', 'bin', 'vite.js');
const build = spawnSync(process.execPath, [viteCli, 'build'], {
  cwd: projectRoot,
  stdio: 'inherit'
});

if (build.error) throw build.error;
if (build.status !== 0) process.exit(build.status ?? 1);

// Publish the complete Vite output, not only the HTML and JS chunks.
// This includes fingerprinted CSS, favicon, images, fonts, and other public assets.
// The Express app serves this directory on Vercel (server.ts, VERCEL=1 branch).
await rm(publicDirectory, { recursive: true, force: true });
await cp(distDirectory, publicDirectory, { recursive: true });
