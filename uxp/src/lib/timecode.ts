import { Fps } from '../types/models';

export interface TimecodeComponents {
  h: number;
  m: number;
  s: number;
  f: number;
}

export function parseTc(tc: string): TimecodeComponents {
  const match = tc.match(/^(\d{2}):(\d{2}):(\d{2})[;:](\d{2})$/);
  if (!match) {
    throw new Error(`Invalid timecode format: ${tc}`);
  }
  return {
    h: parseInt(match[1], 10),
    m: parseInt(match[2], 10),
    s: parseInt(match[3], 10),
    f: parseInt(match[4], 10),
  };
}

export function formatTc(components: TimecodeComponents, dropFrame: boolean): string {
  const { h, m, s, f } = components;
  const sep = dropFrame ? ';' : ':';
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s
    .toString()
    .padStart(2, '0')}${sep}${f.toString().padStart(2, '0')}`;
}

export function getFpsFrameCount(fps: Fps): number {
  switch (fps) {
    case 23.976:
      return 24;
    case 24:
      return 24;
    case 25:
      return 25;
    case 29.97:
      return 30;
    case 30:
      return 30;
    case 50:
      return 50;
    case 59.94:
      return 60;
    case 60:
      return 60;
    default:
      throw new Error(`Unsupported fps: ${fps}`);
  }
}

export function isDropFrame(fps: Fps): boolean {
  return fps === 29.97 || fps === 59.94;
}

export function toFrames(tc: string, fps: Fps, drop: boolean): number {
  const { h, m, s, f } = parseTc(tc);
  const frameRate = getFpsFrameCount(fps);

  let totalFrames = h * 3600 * frameRate + m * 60 * frameRate + s * frameRate + f;

  if (drop && (fps === 29.97 || fps === 59.94)) {
    const dropFrames = fps === 29.97 ? 2 : 4;
    const minutesElapsed = h * 60 + m;
    const totalDrops = minutesElapsed * dropFrames;
    const tensOfMinutes = Math.floor(minutesElapsed / 10);
    const dropFramesRecovered = tensOfMinutes * dropFrames;
    totalFrames -= totalDrops - dropFramesRecovered;
  }

  return totalFrames;
}

export function fromFrames(frames: number, fps: Fps, drop: boolean): string {
  const frameRate = getFpsFrameCount(fps);
  let adjustedFrames = frames;

  if (drop && (fps === 29.97 || fps === 59.94)) {
    const dropFrames = fps === 29.97 ? 2 : 4;
    const framesPerMinute = frameRate * 60 - dropFrames;
    const framesPerTenMinutes = frameRate * 600 - dropFrames * 9;

    const tenMinuteChunks = Math.floor(adjustedFrames / framesPerTenMinutes);
    let remainingFrames = adjustedFrames % framesPerTenMinutes;

    adjustedFrames = tenMinuteChunks * frameRate * 600;

    if (remainingFrames >= frameRate * 60 - dropFrames) {
      const additionalMinutes = Math.floor((remainingFrames + dropFrames) / (frameRate * 60));
      const frameInMinute = (remainingFrames + dropFrames) % (frameRate * 60);
      adjustedFrames += additionalMinutes * frameRate * 60;
      
      if (additionalMinutes > 0 && frameInMinute < dropFrames) {
        adjustedFrames += dropFrames;
      } else {
        adjustedFrames += frameInMinute;
      }
    } else {
      adjustedFrames += remainingFrames;
    }
  }

  const h = Math.floor(adjustedFrames / (3600 * frameRate));
  const m = Math.floor((adjustedFrames % (3600 * frameRate)) / (60 * frameRate));
  const s = Math.floor((adjustedFrames % (60 * frameRate)) / frameRate);
  const f = adjustedFrames % frameRate;

  return formatTc({ h, m, s, f }, drop);
}

export function minute50Of(minuteStartFrames: number, fps: Fps): number {
  const frameRate = getFpsFrameCount(fps);
  return minuteStartFrames + 50 * frameRate;
}

export function addSeconds(frames: number, seconds: number, fps: Fps): number {
  const frameRate = getFpsFrameCount(fps);
  return frames + seconds * frameRate;
}

export function getFramesPerSecond(fps: Fps): number {
  return getFpsFrameCount(fps);
}