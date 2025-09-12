import {
  planSlates,
  calculateTotalRuntime,
  validateSlateLayout,
  getContentStartMarkers
} from '../uxp/src/lib/layout';
import { toFrames } from '../uxp/src/lib/timecode';

describe('Layout Planning', () => {
  const sampleTitles = ['OPEN', 'TEASE', 'GAME PREVIEW: DAL @ PHI', 'SPOT: NIKE'];

  const defaultOptions = {
    fps: 29.97 as const,
    dropFrame: true,
    slateDuration: 5,
    blackDuration: 5,
  };

  describe('planSlates', () => {
    test('returns empty array for no titles', () => {
      const result = planSlates([], defaultOptions);
      expect(result).toEqual([]);
    });

    test('creates correct number of slate specs', () => {
      const result = planSlates(sampleTitles, defaultOptions);
      expect(result).toHaveLength(4);
    });

    test('assigns correct slate indexes and titles', () => {
      const result = planSlates(sampleTitles, defaultOptions);
      
      expect(result[0]).toMatchObject({
        index: 1,
        title: 'OPEN'
      });

      expect(result[3]).toMatchObject({
        index: 4,
        title: 'SPOT: NIKE'
      });
    });

    test('first slate starts at 00:59:50:00', () => {
      const result = planSlates(['OPEN'], defaultOptions);
      expect(result[0].timecode).toBe('00:59:50;00');
    });

    test('first slate content starts at 01:00:00:00', () => {
      const result = planSlates(['OPEN'], defaultOptions);
      const expectedFrames = toFrames('01:00:00:00', defaultOptions.fps, defaultOptions.dropFrame);
      expect(result[0].nextMinuteMarkerFrames).toBe(expectedFrames);
    });

    test('subsequent slates align to :50 of each minute', () => {
      const result = planSlates(sampleTitles, defaultOptions);
      
      // Second slate should be at 01:00:50:00 with content at 01:01:00:00
      expect(result[1].timecode).toBe('01:00:50;00');
      const secondContentFrames = toFrames('01:01:00:00', defaultOptions.fps, defaultOptions.dropFrame);
      expect(result[1].nextMinuteMarkerFrames).toBe(secondContentFrames);

      // Third slate should be at 01:01:50:00 with content at 01:02:00:00  
      expect(result[2].timecode).toBe('01:01:50;00');
      const thirdContentFrames = toFrames('01:02:00:00', defaultOptions.fps, defaultOptions.dropFrame);
      expect(result[2].nextMinuteMarkerFrames).toBe(thirdContentFrames);
    });

    test('slate and black durations are correctly calculated', () => {
      const customOptions = {
        ...defaultOptions,
        slateDuration: 4,
        blackDuration: 6,
      };

      const result = planSlates(['TEST'], customOptions);
      const slate = result[0];
      
      const slateDurationFrames = (slate.outFrames - slate.inFrames);
      const blackDurationFrames = (slate.blackOutFrames - slate.blackInFrames);
      
      // At 29.97fps, 4 seconds = 120 frames, 6 seconds = 180 frames
      expect(slateDurationFrames).toBe(120);
      expect(blackDurationFrames).toBe(180);
    });

    test('black starts immediately after slate ends', () => {
      const result = planSlates(['TEST'], defaultOptions);
      const slate = result[0];
      
      expect(slate.blackInFrames).toBe(slate.outFrames);
    });

    test('works with non-drop frame', () => {
      const ndfOptions = {
        ...defaultOptions,
        dropFrame: false,
      };

      const result = planSlates(['TEST'], ndfOptions);
      expect(result[0].timecode).toBe('00:59:50:00'); // Non-drop frame uses colon
    });

    test('handles different frame rates', () => {
      const options24fps = {
        fps: 24 as const,
        dropFrame: false,
        slateDuration: 5,
        blackDuration: 5,
      };

      const result = planSlates(['TEST'], options24fps);
      const slate = result[0];
      
      // At 24fps, 5 seconds = 120 frames
      const slateDurationFrames = (slate.outFrames - slate.inFrames);
      expect(slateDurationFrames).toBe(120);
    });
  });

  describe('calculateTotalRuntime', () => {
    test('returns zeros for empty slate array', () => {
      const result = calculateTotalRuntime([], { includeSlatesTort: false });
      expect(result).toEqual({
        totalFrames: 0,
        contentFrames: 0,
        slateFrames: 0,
        blackFrames: 0,
      });
    });

    test('calculates runtime excluding slates', () => {
      const slates = planSlates(sampleTitles, defaultOptions);
      const result = calculateTotalRuntime(slates, { includeSlatesTort: false });
      
      expect(result.slateFrames).toBeGreaterThan(0);
      expect(result.blackFrames).toBeGreaterThan(0);
      expect(result.contentFrames).toBe(result.totalFrames - result.slateFrames - result.blackFrames);
    });

    test('calculates runtime including slates', () => {
      const slates = planSlates(sampleTitles, defaultOptions);
      const result = calculateTotalRuntime(slates, { includeSlatesTort: true });
      
      expect(result.contentFrames).toBe(result.totalFrames);
    });

    test('matches expected frame counts for known input', () => {
      const slates = planSlates(['SINGLE'], defaultOptions);
      const result = calculateTotalRuntime(slates, { includeSlatesTort: false });
      
      // Single slate: 5s slate + 5s black = 300 frames total at 30fps
      expect(result.slateFrames).toBe(150); // 5 * 30
      expect(result.blackFrames).toBe(150); // 5 * 30
    });
  });

  describe('validateSlateLayout', () => {
    test('returns no errors for valid layout', () => {
      const slates = planSlates(sampleTitles, defaultOptions);
      const errors = validateSlateLayout(slates, defaultOptions.fps);
      expect(errors).toEqual([]);
    });

    test('returns error for empty slate array', () => {
      const errors = validateSlateLayout([], defaultOptions.fps);
      expect(errors).toEqual(['No slates to validate']);
    });

    test('detects negative start times', () => {
      const slates = planSlates(['TEST'], defaultOptions);
      slates[0].inFrames = -100;
      
      const errors = validateSlateLayout(slates, defaultOptions.fps);
      expect(errors).toContain('Slate 1: negative start time');
    });

    test('detects invalid slate duration', () => {
      const slates = planSlates(['TEST'], defaultOptions);
      slates[0].outFrames = slates[0].inFrames; // Zero duration
      
      const errors = validateSlateLayout(slates, defaultOptions.fps);
      expect(errors).toContain('Slate 1: end time must be after start time');
    });

    test('detects misaligned black timing', () => {
      const slates = planSlates(['TEST'], defaultOptions);
      slates[0].blackInFrames = slates[0].outFrames + 10; // Gap between slate and black
      
      const errors = validateSlateLayout(slates, defaultOptions.fps);
      expect(errors).toContain('Slate 1: black must start immediately after slate');
    });

    test('detects overlapping slates', () => {
      const slates = planSlates(['TEST1', 'TEST2'], defaultOptions);
      slates[1].inFrames = slates[0].blackOutFrames - 10; // Overlap
      
      const errors = validateSlateLayout(slates, defaultOptions.fps);
      expect(errors).toContain('Slate 2: overlaps with previous slate/black');
    });

    test('detects misaligned content start markers', () => {
      const slates = planSlates(['TEST'], defaultOptions);
      slates[0].nextMinuteMarkerFrames += 15; // Off by 15 frames from minute boundary
      
      const errors = validateSlateLayout(slates, defaultOptions.fps);
      expect(errors).toContain('Slate 1: content start is not aligned to full minute');
    });
  });

  describe('getContentStartMarkers', () => {
    test('creates markers for all slates', () => {
      const slates = planSlates(sampleTitles, defaultOptions);
      const markers = getContentStartMarkers(slates, defaultOptions.fps, defaultOptions.dropFrame);
      
      expect(markers).toHaveLength(4);
    });

    test('markers have correct timecodes', () => {
      const slates = planSlates(['OPEN', 'TEASE'], defaultOptions);
      const markers = getContentStartMarkers(slates, defaultOptions.fps, defaultOptions.dropFrame);
      
      expect(markers[0]).toMatchObject({
        timecode: '01:00:00;00',
        name: 'CONTENT START 01:00:00;00'
      });

      expect(markers[1]).toMatchObject({
        timecode: '01:01:00;00',
        name: 'CONTENT START 01:01:00;00'
      });
    });

    test('marker frames match slate specifications', () => {
      const slates = planSlates(['TEST'], defaultOptions);
      const markers = getContentStartMarkers(slates, defaultOptions.fps, defaultOptions.dropFrame);
      
      expect(markers[0].frames).toBe(slates[0].nextMinuteMarkerFrames);
    });

    test('works with non-drop frame', () => {
      const ndfSlates = planSlates(['TEST'], { ...defaultOptions, dropFrame: false });
      const markers = getContentStartMarkers(ndfSlates, defaultOptions.fps, false);
      
      expect(markers[0].timecode).toBe('01:00:00:00'); // Colon for non-drop
    });
  });

  describe('Integration Tests', () => {
    test('full workflow produces consistent results', () => {
      const titles = ['OPEN', 'SEGMENT 1', 'COMMERCIAL BREAK', 'SEGMENT 2', 'CLOSE'];
      const slates = planSlates(titles, defaultOptions);
      
      // Validate layout
      const errors = validateSlateLayout(slates, defaultOptions.fps);
      expect(errors).toEqual([]);
      
      // Check content markers
      const markers = getContentStartMarkers(slates, defaultOptions.fps, defaultOptions.dropFrame);
      expect(markers).toHaveLength(5);
      
      // Verify sequential minute alignment
      const expectedTimes = [
        '01:00:00;00',
        '01:01:00;00', 
        '01:02:00;00',
        '01:03:00;00',
        '01:04:00;00'
      ];
      
      markers.forEach((marker, i) => {
        expect(marker.timecode).toBe(expectedTimes[i]);
      });
    });

    test('handles custom durations correctly', () => {
      const customOptions = {
        fps: 25 as const,
        dropFrame: false,
        slateDuration: 3,
        blackDuration: 7,
      };

      const slates = planSlates(['TEST1', 'TEST2'], customOptions);
      
      // Verify timing alignment still works
      const errors = validateSlateLayout(slates, customOptions.fps);
      expect(errors).toEqual([]);
      
      // Check total duration calculation
      const runtime = calculateTotalRuntime(slates, { includeSlatesTort: false });
      expect(runtime.slateFrames).toBe(150); // 2 slates * 3 seconds * 25fps
      expect(runtime.blackFrames).toBe(350); // 2 blacks * 7 seconds * 25fps
    });
  });
});