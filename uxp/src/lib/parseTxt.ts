import { ParsedInput, SlateTitle } from '../types/models';

export interface ParseOptions {
  trimWhitespace?: boolean;
  ignoreEmptyLines?: boolean;
  encoding?: 'utf-8';
}

export function parseTxt(content: string, options: ParseOptions = {}): ParsedInput {
  const { trimWhitespace = true, ignoreEmptyLines = true } = options;
  
  let cleanContent = content;
  
  if (cleanContent.charCodeAt(0) === 0xfeff) {
    cleanContent = cleanContent.substring(1);
  }

  const lines = cleanContent
    .split(/\r?\n/)
    .map(line => trimWhitespace ? line.trim() : line)
    .filter(line => ignoreEmptyLines ? line.length > 0 : true);

  if (lines.length < 1) {
    throw new Error('Input cannot be empty');
  }

  // More flexible parsing - if we have at least 4 lines, treat as standard format
  // If we have fewer, make reasonable assumptions
  let project = '';
  let evs = '';
  let music = '';
  let titleLines: string[] = [];

  if (lines.length >= 4) {
    // Standard format: Project, EVS, Music, Title1, Title2, etc.
    [project, evs, music, ...titleLines] = lines;
  } else if (lines.length === 3) {
    // Could be: Project, EVS, Title OR Project, Music, Title
    [project, evs, ...titleLines] = lines;
    music = ''; // Leave music empty
  } else if (lines.length === 2) {
    // Project and Title
    [project, ...titleLines] = lines;
  } else {
    // Single line - treat as title with generic project
    project = 'Slate Project';
    titleLines = lines;
  }

  // If we have title lines, use them. If not, create a default
  if (titleLines.length === 0 && lines.length > 0) {
    titleLines = lines.length >= 4 ? ['SLATE'] : [lines[lines.length - 1]];
  }

  const items: SlateTitle[] = titleLines
    .filter(title => title && title.length > 0)
    .map(title => ({
      title,
      project: project || 'Slate Project',
      evs: evs || '',
      music: music || '',
    }));

  return {
    project: project || 'Slate Project',
    evs: evs || '',
    music: music || '',
    items,
  };
}

export function validateParsedInput(input: ParsedInput): string[] {
  const errors: string[] = [];

  // Project name is required but we provide defaults
  if (!input.project || input.project.trim().length === 0) {
    errors.push('Project name is required');
  }

  // EVS and Music are optional - only warn if extremely long
  if (input.evs && input.evs.length > 100) {
    errors.push('EVS name too long (max 100 characters)');
  }

  if (input.music && input.music.length > 100) {
    errors.push('Music cut too long (max 100 characters)');
  }

  // Must have at least one slate
  if (input.items.length === 0) {
    errors.push('At least one slate title is required');
  }

  if (input.project.length > 100) {
    errors.push('Project name too long (max 100 characters)');
  }

  input.items.forEach((item, index) => {
    if (!item.title || item.title.trim().length === 0) {
      errors.push(`Slate ${index + 1} is missing a title`);
    } else if (item.title.length > 150) {
      errors.push(`Slate title ${index + 1} too long (max 150 characters)`);
    }
  });

  return errors;
}

export function stripBom(content: string): string {
  if (content.charCodeAt(0) === 0xfeff) {
    return content.substring(1);
  }
  return content;
}
