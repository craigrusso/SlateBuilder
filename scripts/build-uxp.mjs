import { build } from 'esbuild';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const distDir = path.join(projectRoot, 'dist', 'uxp');

async function emptyDir(dir) {
  await fs.rm(dir, { recursive: true, force: true });
  await fs.mkdir(dir, { recursive: true });
}

async function copyFile(src, dest) {
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await fs.copyFile(src, dest);
}

async function copyDir(src, dest) {
  const entries = await fs.readdir(src, { withFileTypes: true });
  await fs.mkdir(dest, { recursive: true });
  await Promise.all(
    entries.map(async (entry) => {
      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);
      if (entry.isDirectory()) {
        await copyDir(srcPath, destPath);
      } else if (entry.isFile()) {
        await fs.copyFile(srcPath, destPath);
      }
    })
  );
}

async function copyAssets() {
  const manifestSrc = path.join(projectRoot, 'uxp', 'manifest.json');
  await copyFile(manifestSrc, path.join(distDir, 'manifest.json'));

  const assetsSrc = path.join(projectRoot, 'uxp', 'assets');
  try {
    const stat = await fs.stat(assetsSrc);
    if (stat.isDirectory()) {
      await copyDir(assetsSrc, path.join(distDir, 'assets'));
    }
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn('[build:uxp] Failed to copy assets:', error.message);
    }
  }

  const mogrtSrc = path.join(projectRoot, 'AE_SLATES');
  try {
    const stat = await fs.stat(mogrtSrc);
    if (stat.isDirectory()) {
      const entries = await fs.readdir(mogrtSrc, { withFileTypes: true });
      const destination = path.join(distDir, 'resources', 'mogrts');
      await fs.mkdir(destination, { recursive: true });

      const mogrtFiles = entries.filter(entry => entry.isFile() && entry.name.toLowerCase().endsWith('.mogrt'));

      if (mogrtFiles.length === 0) {
        console.warn('[build:uxp] No .mogrt files found in AE_SLATES; slate graphics may fail to build');
      }

      await Promise.all(
        mogrtFiles.map(entry => copyFile(path.join(mogrtSrc, entry.name), path.join(destination, entry.name)))
      );
    }
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn('[build:uxp] Failed to copy mogrt assets:', error.message);
    }
  }
}

async function bundle() {
  await build({
    entryPoints: [path.join(projectRoot, 'uxp', 'src', 'main.ts')],
    outfile: path.join(distDir, 'main.js'),
    bundle: true,
    platform: 'browser',
    format: 'cjs',
    target: ['es2018'],
    sourcemap: true,
    external: ['uxp'],
    define: {
      'process.env.NODE_ENV': '"production"',
      'global': 'globalThis',
    },
    logLevel: 'info',
  });
}

async function main() {
  await emptyDir(distDir);
  await bundle();
  await copyAssets();
  console.log('[build:uxp] Bundle created in dist/uxp');
}

main().catch((error) => {
  console.error('[build:uxp] Failed:', error);
  process.exit(1);
});
