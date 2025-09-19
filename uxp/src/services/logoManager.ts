import { LogoAsset } from '../types/models';

declare const require: (module: string) => any;
const { storage } = require('uxp');

const LOGO_FOLDER_NAME = 'logos';
const LOGO_REGISTRY_FILE = 'logos.json';

type LogoRegistry = LogoAsset[];

function generateId(): string {
  return `logo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function sanitizeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9-_\.]+/g, '_');
}

async function ensureDataFolder() {
  const dataFolder = await storage.localFileSystem.getDataFolder();

  let logosFolder;
  try {
    logosFolder = await dataFolder.getEntry(LOGO_FOLDER_NAME);
  } catch (error) {
    logosFolder = await dataFolder.createFolder(LOGO_FOLDER_NAME);
  }

  return { dataFolder, logosFolder };
}

async function readRegistry(): Promise<LogoRegistry> {
  const { dataFolder } = await ensureDataFolder();
  try {
    const registryFile = await dataFolder.getEntry(LOGO_REGISTRY_FILE);
    if (registryFile && typeof registryFile.read === 'function') {
      const contents = await registryFile.read();
      if (contents) {
        return JSON.parse(contents) as LogoRegistry;
      }
    }
  } catch (error) {
    // Ignore missing registry
  }
  return [];
}

async function writeRegistry(logos: LogoRegistry): Promise<void> {
  const { dataFolder } = await ensureDataFolder();
  const file = await dataFolder.createFile(LOGO_REGISTRY_FILE, { overwrite: true });
  await file.write(JSON.stringify(logos, null, 2));
}

export async function loadLogos(): Promise<LogoAsset[]> {
  return readRegistry();
}

export async function importLogo(): Promise<LogoAsset | null> {
  const dialogResult = await storage.localFileSystem.getFileForOpening({
    allowMultiple: false,
    types: [{
      description: 'Image Files',
      accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.svg', '.gif'] },
    }],
  });

  if (!dialogResult) {
    return null;
  }

  const sourceFile = Array.isArray(dialogResult) ? dialogResult[0] : dialogResult;
  if (!sourceFile) {
    return null;
  }

  const { logosFolder } = await ensureDataFolder();

  const extension = sourceFile.name?.substring(sourceFile.name.lastIndexOf('.')) || '.png';
  const baseName = sourceFile.name ? sanitizeName(sourceFile.name.replace(extension, '')) : 'logo';
  const destName = `${baseName}-${Date.now()}${extension}`;

  const copied = await sourceFile.copyTo(logosFolder, { overwrite: false, name: destName });

  const asset: LogoAsset = {
    id: generateId(),
    name: sourceFile.name || destName,
    storedPath: copied.nativePath || destName,
    filename: destName,
    originalPath: sourceFile.nativePath || undefined,
    importedAt: new Date().toISOString(),
  };

  const registry = await readRegistry();
  const updated = [asset, ...registry.filter(entry => entry.id !== asset.id)];
  await writeRegistry(updated);

  return asset;
}

export async function removeLogo(id: string): Promise<void> {
  const { logosFolder } = await ensureDataFolder();
  const logos = await readRegistry();
  const remaining = logos.filter(logo => logo.id !== id);
  await writeRegistry(remaining);

  const removed = logos.find(logo => logo.id === id);
  if (removed) {
    try {
      const entry = await logosFolder.getEntry(removed.filename);
      await entry.delete();
    } catch (error) {
      // Ignored - file might be missing
    }
  }
}
