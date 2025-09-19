import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const distDir = path.join(projectRoot, 'dist', 'uxp');

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function copyFile(src, dest) {
  await ensureDir(path.dirname(dest));
  await fs.copyFile(src, dest);
}

async function copyDir(src, dest) {
  const entries = await fs.readdir(src, { withFileTypes: true });
  await ensureDir(dest);
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      await copyDir(srcPath, destPath);
    } else if (entry.isFile()) {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

async function copyModule(moduleName) {
  const src = path.join(projectRoot, 'node_modules', moduleName);
  try {
    const stat = await fs.stat(src);
    if (!stat.isDirectory()) {
      console.warn(`[build:uxp] Module ${moduleName} is not a directory, skipping`);
      return;
    }
    const dest = path.join(distDir, 'node_modules', moduleName);
    await copyDir(src, dest);
  } catch (error) {
    console.warn(`[build:uxp] Failed to copy module ${moduleName}: ${error.message}`);
  }
}

async function main() {
  await ensureDir(distDir);

  await copyFile(path.join(projectRoot, 'uxp', 'manifest.json'), path.join(distDir, 'manifest.json'));

  const assetsSrc = path.join(projectRoot, 'uxp', 'assets');
  try {
    await fs.stat(assetsSrc);
    await copyDir(assetsSrc, path.join(distDir, 'assets'));
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn('[build:uxp] Failed to copy assets:', error.message);
    }
  }

  const runtimeModules = ['react', 'react-dom', 'scheduler', 'prop-types', 'object-assign'];
  await Promise.all(runtimeModules.map(copyModule));

  console.log('[build:uxp] Build output ready in dist/uxp');
}

main().catch((error) => {
  console.error('[build:uxp] Failed:', error);
  process.exit(1);
});
