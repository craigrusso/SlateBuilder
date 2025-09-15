import { SlateSpec, Typography, ParsedInput } from '../types/models';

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
  path: '../resources/mogrts/slate4layer.mogrt',
  projectField: 'Project Name',
  evsField: 'EVS Name', 
  musicField: 'Music Cut',
  titleField: 'Slate Title',
};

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
      throw new Error(`Mogrt template not found: ${mogrtPath}`);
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
  let mogrtItem;
  
  try {
    mogrtItem = await app.project.importFiles([mogrtPath]);
    if (!mogrtItem || mogrtItem.length === 0) {
      throw new Error('Failed to import mogrt file');
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Mogrt import failed: ${message}`);
  }

  try {
    const clip = await sequence.videoTracks[0].insertClip(mogrtItem[0], spec.inFrames);
    clip.end = spec.outFrames;
    return clip;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Failed to insert mogrt clip: ${message}`);
  }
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

    const textMappings = [
      { field: template.projectField, value: data.project },
      { field: template.evsField, value: data.evs },
      { field: template.musicField, value: data.music },
      { field: template.titleField, value: spec.title },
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
