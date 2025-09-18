import { Fps } from '../types/models';
export interface TimecodeComponents {
    h: number;
    m: number;
    s: number;
    f: number;
}
export declare function parseTc(tc: string): TimecodeComponents;
export declare function formatTc(components: TimecodeComponents, dropFrame: boolean): string;
export declare function getFpsFrameCount(fps: Fps): number;
export declare function isDropFrame(fps: Fps): boolean;
export declare function toFrames(tc: string, fps: Fps, drop: boolean): number;
export declare function fromFrames(frames: number, fps: Fps, drop: boolean): string;
export declare function minute50Of(minuteStartFrames: number, fps: Fps): number;
export declare function addSeconds(frames: number, seconds: number, fps: Fps): number;
export declare function getFramesPerSecond(fps: Fps): number;
//# sourceMappingURL=timecode.d.ts.map