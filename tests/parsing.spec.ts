import { parseTxt, validateParsedInput, stripBom } from '../uxp/src/lib/parseTxt';
import { parseCsv, detectCsvStructure, parseCsvLine, guessCsvDelimiter } from '../uxp/src/lib/parseCsv';

describe('Text Parsing', () => {
  describe('parseTxt', () => {
    test('parses valid input correctly', () => {
      const input = `FOX NFL SUNDAY WEEK 3
EVS-3A
"Blitz Anthem" Cut 2B
OPEN
TEASE
GAME PREVIEW: DAL @ PHI`;

      const result = parseTxt(input);
      
      expect(result).toEqual({
        project: 'FOX NFL SUNDAY WEEK 3',
        evs: 'EVS-3A',
        music: '"Blitz Anthem" Cut 2B',
        titles: ['OPEN', 'TEASE', 'GAME PREVIEW: DAL @ PHI']
      });
    });

    test('handles Windows line endings', () => {
      const input = 'Project\r\nEVS\r\nMusic\r\nTitle1\r\nTitle2';
      const result = parseTxt(input);
      
      expect(result.titles).toEqual(['Title1', 'Title2']);
    });

    test('trims whitespace by default', () => {
      const input = '  Project  \n  EVS  \n  Music  \n  Title1  ';
      const result = parseTxt(input);
      
      expect(result.project).toBe('Project');
      expect(result.evs).toBe('EVS');
      expect(result.music).toBe('Music');
      expect(result.titles).toEqual(['Title1']);
    });

    test('ignores empty lines by default', () => {
      const input = `Project

EVS

Music

Title1

Title2
`;
      const result = parseTxt(input);
      
      expect(result.titles).toEqual(['Title1', 'Title2']);
    });

    test('preserves whitespace when configured', () => {
      const input = '  Project  \n  EVS  \n  Music  \n  Title1  ';
      const result = parseTxt(input, { trimWhitespace: false });
      
      expect(result.project).toBe('  Project  ');
    });

    test('throws error for insufficient lines', () => {
      expect(() => parseTxt('Only\nTwo')).toThrow('Need at least Project, EVS, and Music lines');
      expect(() => parseTxt('')).toThrow('Need at least Project, EVS, and Music lines');
      expect(() => parseTxt('Single line')).toThrow('Need at least Project, EVS, and Music lines');
    });

    test('handles BOM correctly', () => {
      const bomInput = '\uFEFFProject\nEVS\nMusic\nTitle';
      const result = parseTxt(bomInput);
      
      expect(result.project).toBe('Project');
    });
  });

  describe('validateParsedInput', () => {
    const validInput = {
      project: 'Project',
      evs: 'EVS',
      music: 'Music',
      titles: ['Title1', 'Title2']
    };

    test('returns no errors for valid input', () => {
      const errors = validateParsedInput(validInput);
      expect(errors).toEqual([]);
    });

    test('detects missing project', () => {
      const input = { ...validInput, project: '' };
      const errors = validateParsedInput(input);
      expect(errors).toContain('Project name is required');
    });

    test('detects missing EVS', () => {
      const input = { ...validInput, evs: '  ' };
      const errors = validateParsedInput(input);
      expect(errors).toContain('EVS name is required');
    });

    test('detects missing music', () => {
      const input = { ...validInput, music: '' };
      const errors = validateParsedInput(input);
      expect(errors).toContain('Music cut is required');
    });

    test('detects missing titles', () => {
      const input = { ...validInput, titles: [] };
      const errors = validateParsedInput(input);
      expect(errors).toContain('At least one slate title is required');
    });

    test('detects overly long fields', () => {
      const longString = 'x'.repeat(101);
      const input = {
        project: longString,
        evs: longString,
        music: longString,
        titles: ['x'.repeat(151)]
      };
      
      const errors = validateParsedInput(input);
      expect(errors).toContain('Project name too long (max 100 characters)');
      expect(errors).toContain('EVS name too long (max 100 characters)');
      expect(errors).toContain('Music cut too long (max 100 characters)');
      expect(errors).toContain('Slate title 1 too long (max 150 characters)');
    });
  });

  describe('stripBom', () => {
    test('removes BOM when present', () => {
      const withBom = '\uFEFFcontent';
      expect(stripBom(withBom)).toBe('content');
    });

    test('leaves content unchanged when no BOM', () => {
      const noBom = 'content';
      expect(stripBom(noBom)).toBe('content');
    });
  });
});

describe('CSV Parsing', () => {
  describe('parseCsvLine', () => {
    test('parses simple CSV line', () => {
      const result = parseCsvLine('a,b,c');
      expect(result).toEqual(['a', 'b', 'c']);
    });

    test('handles quoted fields', () => {
      const result = parseCsvLine('"quoted field",normal,"another quoted"');
      expect(result).toEqual(['quoted field', 'normal', 'another quoted']);
    });

    test('handles escaped quotes', () => {
      const result = parseCsvLine('"field with ""quotes""",normal');
      expect(result).toEqual(['field with "quotes"', 'normal']);
    });

    test('handles custom delimiter', () => {
      const result = parseCsvLine('a;b;c', ';');
      expect(result).toEqual(['a', 'b', 'c']);
    });

    test('handles empty fields', () => {
      const result = parseCsvLine('a,,c,');
      expect(result).toEqual(['a', '', 'c', '']);
    });

    test('handles multiline quoted fields', () => {
      const result = parseCsvLine('"line1\nline2",field2');
      expect(result).toEqual(['line1\nline2', 'field2']);
    });
  });

  describe('detectCsvStructure', () => {
    test('detects single column structure', () => {
      const csv = 'Project\nEVS\nMusic\nTitle1\nTitle2';
      const structure = detectCsvStructure(csv);
      
      expect(structure).toHaveLength(1);
      expect(structure[0]).toMatchObject({
        index: 0,
        name: 'Project',
        sampleValues: ['EVS', 'Music', 'Title1']
      });
    });

    test('detects multi-column structure', () => {
      const csv = 'Name,Description,Category\nTitle1,Description1,Cat1\nTitle2,Description2,Cat2';
      const structure = detectCsvStructure(csv);
      
      expect(structure).toHaveLength(3);
      expect(structure[0].name).toBe('Name');
      expect(structure[1].name).toBe('Description');
      expect(structure[2].name).toBe('Category');
    });

    test('handles missing headers gracefully', () => {
      const csv = 'value1,value2\nvalue3,value4';
      const structure = detectCsvStructure(csv);
      
      expect(structure[0].name).toBe('value1');
      expect(structure[1].name).toBe('value2');
    });

    test('detects custom delimiter', () => {
      const csv = 'a;b;c\n1;2;3';
      const structure = detectCsvStructure(csv, ';');
      
      expect(structure).toHaveLength(3);
      expect(structure[0].name).toBe('a');
    });
  });

  describe('guessCsvDelimiter', () => {
    test('detects comma delimiter', () => {
      const csv = 'a,b,c\n1,2,3';
      expect(guessCsvDelimiter(csv)).toBe(',');
    });

    test('detects semicolon delimiter', () => {
      const csv = 'a;b;c\n1;2;3';
      expect(guessCsvDelimiter(csv)).toBe(';');
    });

    test('detects tab delimiter', () => {
      const csv = 'a\tb\tc\n1\t2\t3';
      expect(guessCsvDelimiter(csv)).toBe('\t');
    });

    test('defaults to comma when uncertain', () => {
      const csv = 'abc def ghi';
      expect(guessCsvDelimiter(csv)).toBe(',');
    });
  });

  describe('parseCsv', () => {
    test('parses single column CSV like TXT', () => {
      const csv = 'Project\nEVS\nMusic\nTitle1\nTitle2';
      const result = parseCsv(csv);
      
      expect(result).toEqual({
        project: 'Project',
        evs: 'EVS',
        music: 'Music',
        titles: ['Title1', 'Title2']
      });
    });

    test('handles multi-column CSV with column selection', () => {
      const csv = 'Slot,Title,Description\n1,Title1,Desc1\n2,Title2,Desc2\n3,Title3,Desc3\n4,Title4,Desc4';
      const result = parseCsv(csv, {
        hasHeader: true,
        titleColumnIndex: 1 // Use Title column
      });
      
      expect(result.titles).toEqual(['Title2', 'Title3', 'Title4']);
    });

    test('throws error for insufficient rows', () => {
      const csv = 'Project\nEVS';
      expect(() => parseCsv(csv)).toThrow('CSV must have at least 3 rows');
    });

    test('handles CSV with header correctly', () => {
      const csv = 'Name\nProject\nEVS\nMusic\nTitle1';
      const result = parseCsv(csv, { hasHeader: true });
      
      expect(result).toEqual({
        project: 'Project',
        evs: 'EVS',
        music: 'Music',
        titles: ['Title1']
      });
    });

    test('handles custom delimiter', () => {
      const csv = 'Project;EVS;Music\nTitle1;;';
      const result = parseCsv(csv, { delimiter: ';' });
      
      expect(result).toEqual({
        project: 'Project',
        evs: 'EVS',
        music: 'Music',
        titles: ['Title1']
      });
    });

    test('handles quoted fields with commas', () => {
      const csv = '"Project Name, Inc"\n"EVS-3A"\n"Music: ""Theme Song"" Mix"\n"Title: OPEN SEGMENT"';
      const result = parseCsv(csv);
      
      expect(result.project).toBe('Project Name, Inc');
      expect(result.music).toBe('Music: "Theme Song" Mix');
      expect(result.titles).toEqual(['Title: OPEN SEGMENT']);
    });

    test('strips BOM from CSV content', () => {
      const csv = '\uFEFFProject\nEVS\nMusic\nTitle';
      const result = parseCsv(csv);
      
      expect(result.project).toBe('Project');
    });

    test('throws error for invalid column index', () => {
      const csv = 'a,b\n1,2\n3,4\n5,6';
      expect(() => parseCsv(csv, { columnIndex: 3 })).toThrow('Column index 3 exceeds available columns');
    });
  });

  describe('Integration Tests', () => {
    test('handles real-world slate data format', () => {
      const input = `"FOX NFL SUNDAY WEEK 3","Show graphics and sponsor logos","Sports"
"EVS-3A","Video server designation","Technical"  
"""Blitz Anthem"" Cut 2B","Music track with quotes","Audio"
"OPEN","Show opening segment","Content"
"TEASE","Preview upcoming segments","Content"
"GAME PREVIEW: DAL @ PHI","Cowboys vs Eagles preview","Content"`;

      const result = parseCsv(input);
      
      expect(result).toEqual({
        project: 'FOX NFL SUNDAY WEEK 3',
        evs: 'EVS-3A',
        music: '"Blitz Anthem" Cut 2B',
        titles: ['OPEN', 'TEASE', 'GAME PREVIEW: DAL @ PHI']
      });
    });

    test('handles mixed TXT/CSV detection', () => {
      // When input looks like CSV but is actually simple text
      const ambiguousInput = 'Project, Inc.\nEVS-A\nMusic, Theme\nTitle 1\nTitle 2';
      
      // Should still parse correctly regardless of comma presence
      const result = parseTxt(ambiguousInput);
      
      expect(result.project).toBe('Project, Inc.');
      expect(result.evs).toBe('EVS-A');
      expect(result.music).toBe('Music, Theme');
      expect(result.titles).toEqual(['Title 1', 'Title 2']);
    });
  });
});