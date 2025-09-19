import { SlateSpec, Typography, ParsedInput } from '../types/models';
import { framesToTicks, getSequenceFps } from '../lib/premiere';

// Use UXP's premiere API via `uxp.premierepro` for consistency
declare const require: (module: string) => any;
const { premierepro: app, plugin } = require('uxp');

export interface MogrtTemplate {
  path: string;
  projectField: string;
  evsField: string;
  musicField: string;
  titleField: string;
}

export const DEFAULT_MOGRT_TEMPLATE: MogrtTemplate = {
  path: 'resources/mogrts/BLANK_SLATE.mogrt',
  projectField: 'Project Name',
  evsField: 'EVS Name', 
  musicField: 'Music Cut',
  titleField: 'Slate Title',
};

const mogrtCache = new Map<string, any>();

export async function insertMogrtSlate(
  spec: SlateSpec,
  data: ParsedInput,
  typography: Typography,
  sequence: any,
  template: MogrtTemplate = DEFAULT_MOGRT_TEMPLATE
): Promise<any> {
  try {
    const mogrtPath = await resolveTemplatePath(template.path);
    
    if (!mogrtPath) {
      throw new Error(`Mogrt template not found: ${template.path}`);
    }

    const mogrtClip = await importAndInsertMogrt(mogrtPath, spec, sequence);
    
    await configureMogrtText(mogrtClip, data, spec, template);
    
    await applyTypographyToMogrt(mogrtClip, typography);
    
    mogrtClip.name = `SLATE – ${spec.title} – ${spec.timecode}`;
    await mogrtClip.setMetadata('X-SlateBuilder', 'true');
    
    return mogrtClip;
    
  } catch (error) {
    console.error('Failed to create mogrt slate:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Mogrt slate creation failed: ${message}`);
  }
}

async function importAndInsertMogrt(
  mogrtPath: string,
  spec: SlateSpec,
  sequence: any
): Promise<any> {
  const projectItem = await getOrImportMogrtItem(mogrtPath);

  if (!projectItem) {
    throw new Error('Failed to locate mogrt project item after import');
  }

  try {
    const primaryTrack = sequence?.videoTracks?.[0];
    if (!primaryTrack || typeof primaryTrack.insertClip !== 'function') {
      throw new Error('Primary video track unavailable for mogrt insertion');
    }

    const fps = getSequenceFps(sequence);
    const slateInTicks = framesToTicks(spec.inFrames, fps);
    const slateOutTicks = framesToTicks(spec.outFrames, fps);

    const clip = await primaryTrack.insertClip(projectItem, slateInTicks);
    clip.end = slateOutTicks;
    return clip;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Failed to insert mogrt clip: ${message}`);
  }
}

async function getOrImportMogrtItem(mogrtPath: string): Promise<any | null> {
  if (mogrtCache.has(mogrtPath)) {
    return mogrtCache.get(mogrtPath);
  }

  let projectItem = await findProjectItemForPath(mogrtPath);

  if (!projectItem) {
    try {
      const importResult = await app.project.importFiles([mogrtPath]);
      if (Array.isArray(importResult) && importResult.length > 0) {
        projectItem = importResult[0];
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      console.warn(`Mogrt import reported an error: ${message}`);
    }
  }

  if (!projectItem) {
    projectItem = await findProjectItemForPath(mogrtPath);
  }

  if (projectItem) {
    mogrtCache.set(mogrtPath, projectItem);
  }

  return projectItem ?? null;
}

async function findProjectItemForPath(mogrtPath: string): Promise<any | null> {
  try {
    const root = app.project?.rootItem;
    if (!root?.children) {
      return null;
    }

    const candidateNames = buildMogrtNameCandidates(mogrtPath);
    const stack: any[] = [root];

    while (stack.length > 0) {
      const current = stack.pop();
      const children = toChildArray(current?.children);

      for (const child of children) {
        const childName = safeString(child?.name);
        if (childName && candidateNames.has(childName.toLowerCase())) {
          return child;
        }

        if (hasChildren(child)) {
          stack.push(child);
        }
      }
    }
  } catch (error) {
    console.warn('Failed to search project for mogrt item:', error);
  }

  return null;
}

function buildMogrtNameCandidates(mogrtPath: string): Set<string> {
  const normalized = mogrtPath.replace(/\\\\/g, '/');
  const fileName = normalized.split('/').pop() ?? mogrtPath;
  const baseName = fileName.replace(/\.mogrt$/i, '');
  return new Set([fileName.toLowerCase(), baseName.toLowerCase()]);
}

function toChildArray(children: any): any[] {
  if (!children) {
    return [];
  }
  if (Array.isArray(children)) {
    return children;
  }
  try {
    if (typeof children.length === 'number') {
      return Array.from({ length: children.length }, (_, index) => children[index]);
    }
    if (typeof children.numItems === 'number') {
      const buffer: any[] = [];
      for (let i = 0; i < children.numItems; i += 1) {
        buffer.push(children[i]);
      }
      return buffer;
    }
  } catch (error) {
    console.warn('Unable to enumerate project children:', error);
  }
  return [];
}

function hasChildren(item: any): boolean {
  if (!item) {
    return false;
  }
  const childContainer = item.children;
  if (!childContainer) {
    return false;
  }
  try {
    if (Array.isArray(childContainer)) {
      return childContainer.length > 0;
    }
    if (typeof childContainer.length === 'number') {
      return childContainer.length > 0;
    }
    if (typeof childContainer.numItems === 'number') {
      return childContainer.numItems > 0;
    }
  } catch (error) {
    console.warn('Unable to inspect child container:', error);
  }
  return false;
}

function safeString(value: unknown): string | null {
  if (typeof value === 'string') {
    return value;
  }
  if (value != null && typeof value === 'object') {
    try {
      return String(value);
    } catch {
      return null;
    }
  }
  return null;
}

async function configureMogrtText(
  clip: any,
  data: ParsedInput,
  spec: SlateSpec,
  template: MogrtTemplate
): Promise<void> {
  try {
    const essentialGraphics = clip.essentialGraphicsPanel;
    if (!essentialGraphics) {
      throw new Error('Clip does not have Essential Graphics properties');
    }

    const slateData = data.items[spec.index - 1];

    const textMappings = [
      { field: template.projectField, value: slateData?.project ?? data.project },
      { field: template.evsField, value: slateData?.evs ?? data.evs },
      { field: template.musicField, value: slateData?.music ?? data.music },
      { field: template.titleField, value: slateData?.title ?? spec.title },
    ];

    for (const mapping of textMappings) {
      try {
        const property = essentialGraphics.properties.findByName(mapping.field);
        if (property && property.canSetValue) {
          await property.setValue(mapping.value);
        } else {
          console.warn(`Property "${mapping.field}" not found or not settable in mogrt`);
        }
      } catch (propertyError) {
        console.warn(`Failed to set property "${mapping.field}":`, propertyError);
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Failed to configure mogrt text: ${message}`);
  }
}

async function applyTypographyToMogrt(clip: any, typography: Typography): Promise<void> {
  try {
    const essentialGraphics = clip.essentialGraphicsPanel;
    if (!essentialGraphics) return;

    const fontProperties = [
      { name: 'Font Family', value: typography.fontFamily },
      { name: 'Project Font Size', value: typography.projectSize },
      { name: 'EVS Font Size', value: typography.evsSize },
      { name: 'Music Font Size', value: typography.musicSize },
      { name: 'Title Font Size', value: typography.titleSize },
      { name: 'Text Color', value: typography.textColor },
      { name: 'Background Color', value: typography.backgroundColor },
    ];

    for (const fontProp of fontProperties) {
      try {
        const property = essentialGraphics.properties.findByName(fontProp.name);
        if (property && property.canSetValue) {
          await property.setValue(fontProp.value);
        }
      } catch (propertyError) {
        
      }
    }
  } catch (error) {
    console.warn('Failed to apply typography to mogrt:', error);
  }
}

// Resolve a file relative to the plugin folder and return native path string
async function resolveTemplatePath(relativePath: string): Promise<string | null> {
  try {
    const pluginFolder = plugin.folder; // FileSystemFolder
    const entry = await pluginFolder.getEntry(relativePath);
    // Prefer nativePath if available for Premiere's importFiles
    return entry?.nativePath || null;
  } catch {
    return null;
  }
}

async function fileExists(relativePath: string): Promise<boolean> {
  const nativePath = await resolveTemplatePath(relativePath);
  return !!nativePath;
}

export async function validateMogrtTemplate(templatePath: string): Promise<{
  valid: boolean;
  errors: string[];
  availableFields: string[];
}> {
  const result = {
    valid: false,
    errors: [] as string[],
    availableFields: [] as string[],
  };

  try {
    if (!(await fileExists(templatePath))) {
      result.errors.push('Template file does not exist');
      return result;
    }

    const tempClip = await importAndInsertMogrt(templatePath, { 
      inFrames: 0, 
      outFrames: 30 
    } as SlateSpec, app.project.activeSequence);

    if (tempClip?.essentialGraphicsPanel?.properties) {
      result.availableFields = tempClip.essentialGraphicsPanel.properties
        .map((prop: any) => prop.name)
        .filter((name: string) => name);
      
      result.valid = result.availableFields.length > 0;
    }

    await tempClip?.remove();

  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    result.errors.push(`Template validation failed: ${message}`);
  }

  return result;
}
