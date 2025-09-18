import { SlateSpec, Typography, ParsedInput } from '../types/models';
export interface MogrtTemplate {
    path: string;
    projectField: string;
    evsField: string;
    musicField: string;
    titleField: string;
}
export declare const DEFAULT_MOGRT_TEMPLATE: MogrtTemplate;
export declare function insertMogrtSlate(spec: SlateSpec, data: ParsedInput, typography: Typography, sequence: any, template?: MogrtTemplate): Promise<any>;
export declare function validateMogrtTemplate(templatePath: string): Promise<{
    valid: boolean;
    errors: string[];
    availableFields: string[];
}>;
//# sourceMappingURL=mogrtAdapter.d.ts.map