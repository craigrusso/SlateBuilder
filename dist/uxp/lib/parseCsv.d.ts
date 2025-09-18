import { ParsedInput } from '../types/models';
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
export declare function detectCsvStructure(content: string, delimiter?: string): CsvColumn[];
export declare function parseCsvLine(line: string, delimiter?: string): string[];
export declare function parseCsv(content: string, options?: CsvParseOptions): ParsedInput;
export declare function guessCsvDelimiter(content: string): string;
//# sourceMappingURL=parseCsv.d.ts.map