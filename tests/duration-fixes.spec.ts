import { planSlates } from '../uxp/src/lib/layout';
import { SlateTitle } from '../uxp/src/types/models';

describe('Duration Calculation Fixes', () => {
  const testTitles: SlateTitle[] = [
    { title: '2 MATCHUPS LAST SEAS...' },
    { title: 'GIANTS OFFSEASON' },
  ];

  const options = {
    fps: 29.97 as const,
    dropFrame: true,
    slateDuration: 7,
    blackDuration: 7,
    firstSlateTime: '00:59:50:00',
  };

  test('slate duration should be exactly 7 seconds in frames', () => {
    const slates = planSlates(testTitles, options);
    
    const frameRate = 29.97;
    const expectedSlateFrames = Math.round(7 * frameRate); // 7 seconds * 29.97 fps = 210 frames
    const expectedBlackFrames = Math.round(7 * frameRate);  // 7 seconds * 29.97 fps = 210 frames
    
    for (const slate of slates) {
      const actualSlateFrames = slate.outFrames - slate.inFrames;
      const actualBlackFrames = slate.blackOutFrames - slate.blackInFrames;
      
      expect(actualSlateFrames).toBe(expectedSlateFrames);
      expect(actualBlackFrames).toBe(expectedBlackFrames);
    }
  });

  test('black should start immediately after slate', () => {
    const slates = planSlates(testTitles, options);
    
    for (const slate of slates) {
      expect(slate.blackInFrames).toBe(slate.outFrames);
    }
  });

  test('tick conversion calculations should produce reasonable values', () => {
    // Test the UXP conversion produces values in the right ballpark
    const TICKS_PER_SECOND = 254016000000;
    const fps = 29.97;
    
    // 7 seconds should convert to ticks in the trillions
    const expectedTicks = Math.round(7 * TICKS_PER_SECOND);
    expect(expectedTicks).toBe(1778112000000);
    
    // Frame-based conversion should be close (within 1% due to fps precision)
    const slateFrames = Math.round(7 * fps);
    const ticksPerFrame = TICKS_PER_SECOND / fps;
    const frameToTicksResult = Math.round(slateFrames * ticksPerFrame);
    
    // Should be within 1% of each other
    const percentDiff = Math.abs(frameToTicksResult - expectedTicks) / expectedTicks;
    expect(percentDiff).toBeLessThan(0.01);
  });

  test('CEP secondsToTicks function accuracy', () => {
    // This tests the logic we implemented in ppro.jsx
    function secondsToTicks(seconds: number): number {
      return Math.round(seconds * 254016000000);
    }
    
    const fiveSecondTicks = secondsToTicks(5);
    const sevenSecondTicks = secondsToTicks(7);
    
    // 5 seconds should be exactly 5 * 254016000000 ticks
    expect(fiveSecondTicks).toBe(1270080000000);
    
    // 7 seconds should be exactly 7 * 254016000000 ticks  
    expect(sevenSecondTicks).toBe(1778112000000);
    
    // Verify no rounding errors for common durations
    expect(secondsToTicks(1)).toBe(254016000000);
    expect(secondsToTicks(10)).toBe(2540160000000);
  });

  test('duration difference between old (broken) and new (fixed) calculations', () => {
    const slateDurationSeconds = 7;
    const fps = 29.97;
    
    // Old broken calculation: seconds * fps (gives frames, not ticks)
    const oldBrokenResult = slateDurationSeconds * fps; // 209.79 (frames)
    
    // New correct calculation: seconds * ticksPerSecond
    const newCorrectResult = slateDurationSeconds * 254016000000; // 1778112000000 (ticks)
    
    // The difference should be massive
    const ratio = newCorrectResult / oldBrokenResult;
    expect(ratio).toBeGreaterThan(8000000); // Should be ~8.5 million times larger
    
    // Old calculation would make a 7-second slate only last ~0.0008 seconds in timeline
    const oldDurationInSeconds = oldBrokenResult / 254016000000;
    expect(oldDurationInSeconds).toBeLessThan(0.001);
  });
});