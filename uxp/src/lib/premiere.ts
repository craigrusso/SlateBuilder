export const TICKS_PER_SECOND = 254016000000;
export const DEFAULT_SEQUENCE_FPS = 29.97;

export function getSequenceFps(sequence: any, fallback: number = DEFAULT_SEQUENCE_FPS): number {
  const candidate = sequence?.timebase ?? sequence?.frameRate ?? sequence?.framesPerSecond;
  if (typeof candidate === 'number' && Number.isFinite(candidate) && candidate > 0) {
    return candidate;
  }
  return fallback;
}

export function framesToTicks(frames: number, fpsOrSequence: number | any): number {
  const fps = typeof fpsOrSequence === 'number'
    ? fpsOrSequence
    : getSequenceFps(fpsOrSequence);

  if (!fps || !Number.isFinite(fps) || fps <= 0) {
    return Math.round(frames * (TICKS_PER_SECOND / DEFAULT_SEQUENCE_FPS));
  }

  const ticksPerFrame = TICKS_PER_SECOND / fps;
  return Math.round(frames * ticksPerFrame);
}

export function secondsToTicks(seconds: number): number {
  return Math.round(seconds * TICKS_PER_SECOND);
}
