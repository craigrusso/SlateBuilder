import { ParsedInput, SlateTitle } from '../types/models';
import { stripBom } from './parseTxt';

export interface CsvParseOptions {
  delimiter?: string;
  hasHeader?: boolean;
  titleColumnIndex?: number;
}

export interface CsvColumn {
  index: number;
  name: string;
  sampleValues: string[];
}

export function detectCsvStructure(content: string, delimiter: string = ','): CsvColumn[] {
  const cleanContent = stripBom(content);
  const lines = cleanContent.split(/\r?\n/).filter(line => line.trim().length > 0);
  
  if (lines.length === 0) {
    return [];
  }

  const firstLine = lines[0];
  const columns = parseCsvLine(firstLine, delimiter);
  
  const result: CsvColumn[] = columns.map((header, index) => ({
    index,
    name: header || `Column ${index + 1}`,
    sampleValues: [],
  }));

  const sampleLines = lines.slice(1, Math.min(4, lines.length));
  sampleLines.forEach(line => {
    const values = parseCsvLine(line, delimiter);
    values.forEach((value, index) => {
      if (result[index] && value.trim()) {
        result[index].sampleValues.push(value.trim());
      }
    });
  });

  return result;
}

export function parseCsvLine(line: string, delimiter: string = ','): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  let i = 0;

  while (i < line.length) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        current += '"';
        i += 2;
        continue;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
    i++;
  }

  result.push(current.trim());
  return result;
}

export function parseCsv(content: string, options: CsvParseOptions = {}): ParsedInput {
  const {
    delimiter = ',',
    hasHeader = false,
    titleColumnIndex = 0,
  } = options;

  const cleanContent = stripBom(content);
  const lines = cleanContent
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line.length > 0);

  if (lines.length < 3) {
    throw new Error('CSV must have at least 3 rows for Project, EVS, and Music');
  }

  const dataLines = hasHeader ? lines.slice(1) : lines;
  
  if (dataLines.length < 3) {
    throw new Error('Not enough data rows after header (need at least 3)');
  }

  const parsedLines = dataLines.map(line => parseCsvLine(line, delimiter));
  const maxColumns = Math.max(...parsedLines.map(row => row.length));
  const safeTitleIndex = titleColumnIndex >= 0 && titleColumnIndex < maxColumns ? titleColumnIndex : 0;

  const values = parsedLines.map(row => row.map(cell => cell || ''));

  const project = values[0]?.[0] || '';
  const evs = values[1]?.[0] || '';
  const music = values[2]?.[0] || '';

  const items: SlateTitle[] = values.slice(3).map((row) => ({
    title: row[safeTitleIndex] || row[0] || '',
    project,
    evs,
    music,
    date: row.length > 1 ? row[1] : undefined,
    notes: row.length > 2 ? row[2] : undefined,
  })).filter(item => item.title.length > 0);

  return {
    project,
    evs,
    music,
    items,
  };
}

export function guessCsvDelimiter(content: string): string {
  const delimiters = [',', ';', '\t', '|'];
  const sample = content.split('\n')[0];
  
  let bestDelimiter = ',';
  let maxCount = 0;
  
  delimiters.forEach(delimiter => {
    const count = (sample.match(new RegExp(`\\${delimiter}`, 'g')) || []).length;
    if (count > maxCount) {
      maxCount = count;
      bestDelimiter = delimiter;
    }
  });
  
  return bestDelimiter;
}
