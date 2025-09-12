import {
  parseTc,
  formatTc,
  toFrames,
  fromFrames,
  getFpsFrameCount,
  isDropFrame,
  minute50Of,
  addSeconds
} from '../uxp/src/lib/timecode';

describe('Timecode Utilities', () => {
  describe('parseTc', () => {
    test('parses standard timecode format', () => {
      expect(parseTc('01:23:45:12')).toEqual({
        h: 1,
        m: 23,
        s: 45,
        f: 12
      });
    });

    test('parses drop-frame timecode format', () => {
      expect(parseTc('01:23:45;12')).toEqual({
        h: 1,
        m: 23,
        s: 45,
        f: 12
      });
    });

    test('throws error for invalid format', () => {
      expect(() => parseTc('invalid')).toThrow('Invalid timecode format');
      expect(() => parseTc('1:23:45:12')).toThrow('Invalid timecode format');
      expect(() => parseTc('01:23:45')).toThrow('Invalid timecode format');
    });
  });

  describe('formatTc', () => {
    const tc = { h: 1, m: 23, s: 45, f: 12 };

    test('formats non-drop frame timecode', () => {
      expect(formatTc(tc, false)).toBe('01:23:45:12');
    });

    test('formats drop-frame timecode', () => {
      expect(formatTc(tc, true)).toBe('01:23:45;12');
    });
  });

  describe('getFpsFrameCount and isDropFrame', () => {
    test('returns correct frame count for various fps', () => {
      expect(getFpsFrameCount(23.976)).toBe(24);
      expect(getFpsFrameCount(24)).toBe(24);
      expect(getFpsFrameCount(25)).toBe(25);
      expect(getFpsFrameCount(29.97)).toBe(30);
      expect(getFpsFrameCount(30)).toBe(30);
      expect(getFpsFrameCount(59.94)).toBe(60);
      expect(getFpsFrameCount(60)).toBe(60);
    });

    test('identifies drop frame rates correctly', () => {
      expect(isDropFrame(29.97)).toBe(true);
      expect(isDropFrame(59.94)).toBe(true);
      expect(isDropFrame(24)).toBe(false);
      expect(isDropFrame(25)).toBe(false);
      expect(isDropFrame(30)).toBe(false);
      expect(isDropFrame(60)).toBe(false);
    });
  });

  describe('toFrames and fromFrames - Non Drop Frame', () => {
    test('converts basic timecode to frames (24fps)', () => {
      expect(toFrames('00:00:01:00', 24, false)).toBe(24);
      expect(toFrames('00:00:00:12', 24, false)).toBe(12);
      expect(toFrames('00:01:00:00', 24, false)).toBe(1440); // 60 * 24
    });

    test('converts frames back to timecode (24fps)', () => {
      expect(fromFrames(24, 24, false)).toBe('00:00:01:00');
      expect(fromFrames(12, 24, false)).toBe('00:00:00:12');
      expect(fromFrames(1440, 24, false)).toBe('00:01:00:00');
    });

    test('round-trip conversion preserves values (25fps)', () => {
      const testCases = ['00:59:50:00', '01:00:00:00', '01:30:15:12'];
      
      testCases.forEach(tc => {
        const frames = toFrames(tc, 25, false);
        const converted = fromFrames(frames, 25, false);
        expect(converted).toBe(tc);
      });
    });
  });

  describe('toFrames and fromFrames - Drop Frame', () => {
    test('handles drop frame calculation for 29.97fps', () => {
      // First minute (no drop)
      expect(toFrames('00:01:00:00', 29.97, true)).toBe(1800 - 2); // 30*60 - 2 dropped frames
      
      // Tenth minute (recovery)
      expect(toFrames('00:10:00:00', 29.97, true)).toBe(18000 - 18); // 10 minutes - 9 drops (not 10th)
    });

    test('converts drop frame back to timecode correctly', () => {
      const frames1798 = 1798; // Should be 00:00:59;28 in DF
      const converted = fromFrames(frames1798, 29.97, true);
      expect(converted).toBe('00:00:59;28');
    });

    test('handles minute boundaries in drop frame', () => {
      // These should skip frames 00 and 01 except on 10-minute boundaries
      expect(toFrames('00:01:00;02', 29.97, true)).toBe(1800); // First frame after drop
      expect(toFrames('00:10:00;00', 29.97, true)).toBe(17982); // No drop on 10-minute mark
    });
  });

  describe('Slate Builder Specific Tests', () => {
    test('first slate timing - 00:59:50:00', () => {
      const firstSlateFrames = toFrames('00:59:50:00', 29.97, true);
      expect(firstSlateFrames).toBeGreaterThan(0);
      
      // Convert back to verify
      const converted = fromFrames(firstSlateFrames, 29.97, true);
      expect(converted).toBe('00:59:50;00');
    });

    test('content start timing - 01:00:00:00', () => {
      const contentStartFrames = toFrames('01:00:00:00', 29.97, true);
      const firstSlateFrames = toFrames('00:59:50:00', 29.97, true);
      
      // Should be exactly 10 seconds (300 frames @ 30fps) difference
      expect(contentStartFrames - firstSlateFrames).toBe(300);
    });

    test('minute50Of helper function', () => {
      const oneMinuteFrames = toFrames('01:00:00:00', 29.97, true);
      const fiftySecondsFrames = minute50Of(oneMinuteFrames, 29.97);
      const expectedFrames = toFrames('01:00:50:00', 29.97, true);
      
      expect(fiftySecondsFrames).toBe(expectedFrames);
    });

    test('addSeconds helper function', () => {
      const baseFrames = toFrames('00:59:50:00', 29.97, true);
      const plus5Seconds = addSeconds(baseFrames, 5, 29.97);
      const plus10Seconds = addSeconds(baseFrames, 10, 29.97);
      
      expect(plus5Seconds - baseFrames).toBe(150); // 5 * 30 frames
      expect(plus10Seconds - baseFrames).toBe(300); // 10 * 30 frames
    });
  });

  describe('Edge Cases and Error Handling', () => {
    test('handles zero timecode', () => {
      expect(toFrames('00:00:00:00', 24, false)).toBe(0);
      expect(fromFrames(0, 24, false)).toBe('00:00:00:00');
    });

    test('handles large timecode values', () => {
      const largeTC = '23:59:59:23';
      const frames = toFrames(largeTC, 24, false);
      const converted = fromFrames(frames, 24, false);
      expect(converted).toBe(largeTC);
    });

    test('throws error for unsupported fps', () => {
      expect(() => getFpsFrameCount(15 as any)).toThrow('Unsupported fps');
    });

    test('handles frame overflow correctly', () => {
      // Test when frames exceed the frame rate
      const frames = toFrames('00:00:01:30', 30, false); // 30 is invalid for 30fps (should be 0-29)
      expect(frames).toBe(60); // Should treat as 2 seconds
    });
  });

  describe('Drop Frame Edge Cases', () => {
    test('handles 59.94fps drop frame correctly', () => {
      // 59.94 should drop 4 frames per minute (except 10-minute marks)
      const oneMinute = toFrames('00:01:00:04', 59.94, true); // First valid frame after drop
      expect(oneMinute).toBe(3600); // 60 * 60 frames expected
    });

    test('verifies drop frame frame skips', () => {
      // At 29.97 DF, frames 00:01:00:00 and 00:01:00:01 should be skipped
      expect(() => toFrames('00:01:00:00', 29.97, true)).not.toThrow();
      expect(() => toFrames('00:01:00:01', 29.97, true)).not.toThrow();
      
      // But the converted values should account for the drop
      const frame1800 = toFrames('00:01:00:02', 29.97, true);
      expect(frame1800).toBe(1800); // 30*60 = 1800 total frames in first minute
    });
  });
});