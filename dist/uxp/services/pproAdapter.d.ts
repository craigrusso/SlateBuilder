import { SequenceOptions, SlateSpec, Typography, ParsedInput, LogoAsset, LogoSettings } from '../types/models';
export interface UndoGroup {
    label: string;
    operations: Array<() => Promise<void>>;
}
export declare function runInUndoGroup<T>(label: string, fn: () => Promise<T>): Promise<T>;
export declare function ensureSequence(options: SequenceOptions): Promise<any>;
export declare function createSlateGraphic(spec: SlateSpec, data: ParsedInput, typography: Typography, sequence: any, logo?: {
    asset: LogoAsset;
    settings: LogoSettings;
} | null): Promise<any>;
export declare function createBlack(spec: SlateSpec, sequence: any): Promise<any>;
export declare function addMarker(sequence: any, frames: number, name: string, color?: string): Promise<any>;
export declare function removeGeneratedContent(sequence: any): Promise<number>;
export declare function getSequenceInfo(sequence: any): Promise<{
    fps: number;
    dropFrame: boolean;
    width: number;
    height: number;
    name: string;
}>;
//# sourceMappingURL=pproAdapter.d.ts.map