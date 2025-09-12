import { ParsedInput } from '../types/models';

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

  if (lines.length < 3) {
    throw new Error('Need at least Project, EVS, and Music lines (minimum 3 lines)');
  }

  const [project, evs, music, ...titleLines] = lines;

  return {
    project: project || '',
    evs: evs || '',
    music: music || '',
    titles: titleLines.filter(title => title.length > 0),
  };
}

export function validateParsedInput(input: ParsedInput): string[] {
  const errors: string[] = [];

  if (!input.project || input.project.trim().length === 0) {
    errors.push('Project name is required');
  }

  if (!input.evs || input.evs.trim().length === 0) {
    errors.push('EVS name is required');
  }

  if (!input.music || input.music.trim().length === 0) {
    errors.push('Music cut is required');
  }

  if (input.titles.length === 0) {
    errors.push('At least one slate title is required');
  }

  if (input.project.length > 100) {
    errors.push('Project name too long (max 100 characters)');
  }

  if (input.evs.length > 100) {
    errors.push('EVS name too long (max 100 characters)');
  }

  if (input.music.length > 100) {
    errors.push('Music cut too long (max 100 characters)');
  }

  input.titles.forEach((title, index) => {
    if (title.length > 150) {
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