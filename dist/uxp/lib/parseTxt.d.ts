import { ParsedInput } from '../types/models';
export interface ParseOptions {
    trimWhitespace?: boolean;
    ignoreEmptyLines?: boolean;
    encoding?: 'utf-8';
}
export declare function parseTxt(content: string, options?: ParseOptions): ParsedInput;
export declare function validateParsedInput(input: ParsedInput): string[];
export declare function stripBom(content: string): string;
//# sourceMappingURL=parseTxt.d.ts.map