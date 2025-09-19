import { SlateSpec, Fps, SlateOptions, SlateTitle } from '../types/models';
import { toFrames, addSeconds, getFramesPerSecond, fromFrames } from './timecode';

export interface LayoutOptions {
  fps: Fps;
  dropFrame: boolean;
  slateDuration: number;
  blackDuration: number;
  firstSlateTime?: string;
}

export function planSlates(titles: SlateTitle[], options: LayoutOptions): SlateSpec[] {
  const { fps, dropFrame, slateDuration, blackDuration, firstSlateTime = '00:59:50:00' } = options;
  
  if (titles.length === 0) {
    return [];
  }

  const frameRate = getFramesPerSecond(fps);
  const slateFrames = Math.round(slateDuration * frameRate);
  const blackFrames = Math.round(blackDuration * frameRate);
  
  const firstSlateStart = toFrames(firstSlateTime, fps, dropFrame);
  
  return titles.map((item, index) => {
    let slateStartFrames: number;
    let nextMinuteMarkerFrames: number;

    if (index === 0) {
      slateStartFrames = firstSlateStart;
      nextMinuteMarkerFrames = firstSlateStart + slateFrames + blackFrames;
    } else {
      const previousSlateMinuteMarker = toFrames('01:00:00:00', fps, dropFrame) + (index * 60 * frameRate);
      slateStartFrames = previousSlateMinuteMarker - (slateDuration + blackDuration) * frameRate;
      nextMinuteMarkerFrames = previousSlateMinuteMarker + (60 * frameRate);
    }

    const slateEndFrames = slateStartFrames + slateFrames;
    const blackStartFrames = slateEndFrames;
    const blackEndFrames = blackStartFrames + blackFrames;

    return {
      index: index + 1,
      title: item.title,
      inFrames: slateStartFrames,
      outFrames: slateEndFrames,
      blackInFrames: blackStartFrames,
      blackOutFrames: blackEndFrames,
      nextMinuteMarkerFrames,
      timecode: fromFrames(slateStartFrames, fps, dropFrame),
    };
  });
}

export function calculateTotalRuntime(
  slates: SlateSpec[],
  options: { includeSlatesTort: boolean }
): { totalFrames: number; contentFrames: number; slateFrames: number; blackFrames: number } {
  if (slates.length === 0) {
    return { totalFrames: 0, contentFrames: 0, slateFrames: 0, blackFrames: 0 };
  }

  const lastSlate = slates[slates.length - 1];
  const totalFrames = lastSlate.blackOutFrames;
  
  const slateFrames = slates.reduce((sum, slate) => sum + (slate.outFrames - slate.inFrames), 0);
  const blackFrames = slates.reduce((sum, slate) => sum + (slate.blackOutFrames - slate.blackInFrames), 0);
  
  const contentFrames = options.includeSlatesTort 
    ? totalFrames 
    : totalFrames - slateFrames - blackFrames;

  return { totalFrames, contentFrames, slateFrames, blackFrames };
}

export function validateSlateLayout(slates: SlateSpec[], fps: Fps): string[] {
  const errors: string[] = [];
  const frameRate = getFramesPerSecond(fps);

  if (slates.length === 0) {
    return ['No slates to validate'];
  }

  slates.forEach((slate, index) => {
    if (slate.inFrames < 0) {
      errors.push(`Slate ${index + 1}: negative start time`);
    }

    if (slate.outFrames <= slate.inFrames) {
      errors.push(`Slate ${index + 1}: end time must be after start time`);
    }

    if (slate.blackInFrames !== slate.outFrames) {
      errors.push(`Slate ${index + 1}: black must start immediately after slate`);
    }

    if (slate.blackOutFrames <= slate.blackInFrames) {
      errors.push(`Slate ${index + 1}: black duration must be positive`);
    }

    if (index > 0) {
      const prevSlate = slates[index - 1];
      if (slate.inFrames <= prevSlate.blackOutFrames) {
        errors.push(`Slate ${index + 1}: overlaps with previous slate/black`);
      }
    }

    const expectedMinuteStart = Math.round(slate.nextMinuteMarkerFrames / (60 * frameRate)) * (60 * frameRate);
    if (Math.abs(slate.nextMinuteMarkerFrames - expectedMinuteStart) > 1) {
      errors.push(`Slate ${index + 1}: content start is not aligned to full minute`);
    }
  });

  return errors;
}

export function getContentStartMarkers(slates: SlateSpec[], fps: Fps, dropFrame: boolean): Array<{
  frames: number;
  timecode: string;
  name: string;
}> {
  return slates.map((slate, index) => ({
    frames: slate.nextMinuteMarkerFrames,
    timecode: fromFrames(slate.nextMinuteMarkerFrames, fps, dropFrame),
    name: `CONTENT START ${fromFrames(slate.nextMinuteMarkerFrames, fps, dropFrame)}`,
  }));
}
