import { SlateSpec, Fps, SlateTitle } from '../types/models';
export interface LayoutOptions {
    fps: Fps;
    dropFrame: boolean;
    slateDuration: number;
    blackDuration: number;
    firstSlateTime?: string;
}
export declare function planSlates(titles: SlateTitle[], options: LayoutOptions): SlateSpec[];
export declare function calculateTotalRuntime(slates: SlateSpec[], options: {
    includeSlatesTort: boolean;
}): {
    totalFrames: number;
    contentFrames: number;
    slateFrames: number;
    blackFrames: number;
};
export declare function validateSlateLayout(slates: SlateSpec[], fps: Fps): string[];
export declare function getContentStartMarkers(slates: SlateSpec[], fps: Fps, dropFrame: boolean): Array<{
    frames: number;
    timecode: string;
    name: string;
}>;
//# sourceMappingURL=layout.d.ts.map