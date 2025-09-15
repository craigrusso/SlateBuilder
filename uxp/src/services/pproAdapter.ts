import { SequenceOptions, SlateSpec, Typography, ParsedInput } from '../types/models';
import { insertMogrtSlate } from './mogrtAdapter';

// Access Premiere Pro UXP API consistently via `uxp.premierepro`.
// Using destructuring here makes bundling consistent and avoids `app` being undefined in dist.
declare const require: (module: string) => any;
const { premierepro: app } = require('uxp');

export interface UndoGroup {
  label: string;
  operations: Array<() => Promise<void>>;
}

export async function runInUndoGroup<T>(label: string, fn: () => Promise<T>): Promise<T> {
  try {
    if (app?.project?.undoGroup) {
      return await app.project.undoGroup(() => fn(), label);
    }
    // Fallback if undoGroup is unavailable in current host
    return await fn();
  } catch (error) {
    console.error(`Undo group "${label}" failed:`, error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Operation failed: ${message}`);
  }
}

export async function ensureSequence(options: SequenceOptions): Promise<any> {
  // First check if project is available
  if (!app || !app.project) {
    throw new Error('No Premiere Pro project is open. Please open a project first.');
  }
  
  const activeSequence = app.project.activeSequence;
  
  if (activeSequence && activeSequence.videoTracks && activeSequence.videoTracks.length > 0) {
    const sequenceFps = activeSequence.timebase;
    const expectedFps = options.fps;
    
    if (Math.abs(sequenceFps - expectedFps) > 0.01) {
      console.warn(`Sequence fps (${sequenceFps}) doesn't match target (${expectedFps})`);
    }
    
    return activeSequence;
  }

  // If no active sequence, create a new one
  const preset = await findSequencePreset(options);
  if (!preset) {
    throw new Error(`No suitable sequence preset found for ${options.width}x${options.height} @ ${options.fps}fps`);
  }

  const newSequence = app.project.createSequence('Slate Sequence', preset.nodeId);
  if (!newSequence) {
    throw new Error('Failed to create new sequence');
  }

  return newSequence;
}

async function findSequencePreset(options: SequenceOptions): Promise<any> {
  if (!app || !app.project) {
    throw new Error('No Premiere Pro project is open. Please open a project first.');
  }
  
  const presets = app.project.sequencePresets;
  
  for (const preset of presets) {
    if (preset.name.includes(`${options.width}x${options.height}`) && 
        preset.name.includes(options.fps.toString())) {
      return preset;
    }
  }

  const fallbackPresets = [
    '1920x1080 29.97',
    '1920x1080 23.976', 
    '3840x2160 29.97'
  ];
  
  for (const fallbackName of fallbackPresets) {
    const preset = presets.find((p: any) => p.name.includes(fallbackName));
    if (preset) return preset;
  }

  return presets[0];
}

export async function createSlateGraphic(
  spec: SlateSpec,
  data: ParsedInput,
  typography: Typography,
  sequence: any
): Promise<any> {
  try {
    const hasNativeTextApi = typeof app.graphics !== 'undefined' && 
                           typeof app.graphics.createTextLayer === 'function';
    
    if (hasNativeTextApi) {
      return await createNativeTextGraphic(spec, data, typography, sequence);
    } else {
      return await createMogrtBasedGraphic(spec, data, typography, sequence);
    }
  } catch (error) {
    console.error('Failed to create slate graphic:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Graphic creation failed: ${message}`);
  }
}

async function createNativeTextGraphic(
  spec: SlateSpec,
  data: ParsedInput, 
  typography: Typography,
  sequence: any
): Promise<any> {
  const graphic = await app.graphics.createTextContainer();
  
  const { fontFamily, textColor, backgroundColor } = typography;
  
  const backgroundRect = await app.graphics.createShape({
    type: 'rectangle',
    width: sequence.frameSizeHorizontal,
    height: sequence.frameSizeVertical,
    fill: backgroundColor,
  });
  
  const projectLayer = await app.graphics.createTextLayer({
    text: data.project,
    fontFamily,
    fontSize: typography.projectSize,
    fontWeight: typography.projectWeight,
    color: textColor,
    alignment: 'center',
    position: { x: sequence.frameSizeHorizontal / 2, y: sequence.frameSizeVertical / 2 - 120 }
  });

  const evsLayer = await app.graphics.createTextLayer({
    text: data.evs,
    fontFamily,
    fontSize: typography.evsSize,
    fontWeight: typography.evsWeight,
    color: textColor,
    alignment: 'center',
    position: { x: sequence.frameSizeHorizontal / 2, y: sequence.frameSizeVertical / 2 - 40 }
  });

  const musicLayer = await app.graphics.createTextLayer({
    text: data.music,
    fontFamily,
    fontSize: typography.musicSize,
    fontWeight: typography.musicWeight,
    color: textColor,
    alignment: 'center',
    position: { x: sequence.frameSizeHorizontal / 2, y: sequence.frameSizeVertical / 2 + 40 }
  });

  const titleLayer = await app.graphics.createTextLayer({
    text: spec.title,
    fontFamily,
    fontSize: typography.titleSize,
    fontWeight: typography.titleWeight,
    color: textColor,
    alignment: 'center',
    position: { x: sequence.frameSizeHorizontal / 2, y: sequence.frameSizeVertical / 2 + 120 }
  });

  graphic.addLayer(backgroundRect);
  graphic.addLayer(projectLayer);
  graphic.addLayer(evsLayer);
  graphic.addLayer(musicLayer);
  graphic.addLayer(titleLayer);

  const clip = await sequence.videoTracks[0].insertClip(graphic, spec.inFrames);
  clip.end = spec.outFrames;
  clip.name = `SLATE – ${spec.title} – ${spec.timecode}`;
  
  await clip.setMetadata('X-SlateBuilder', 'true');
  
  return clip;
}

async function createMogrtBasedGraphic(
  spec: SlateSpec,
  data: ParsedInput,
  typography: Typography,
  sequence: any
): Promise<any> {
  console.warn('Native text API not available, attempting mogrt fallback');
  // Defer to mogrtAdapter implementation
  return await insertMogrtSlate(spec, data, typography, sequence);
}

export async function createBlack(spec: SlateSpec, sequence: any): Promise<any> {
  try {
    const blackClip = await app.project.createColorMatte({
      color: '#000000',
      width: sequence.frameSizeHorizontal,
      height: sequence.frameSizeVertical,
    });

    const clip = await sequence.videoTracks[0].insertClip(blackClip, spec.blackInFrames);
    clip.end = spec.blackOutFrames;
    clip.name = `BLACK – ${spec.timecode}`;
    
    await clip.setMetadata('X-SlateBuilder', 'true');
    
    return clip;
  } catch (error) {
    console.error('Failed to create black clip:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Black clip creation failed: ${message}`);
  }
}

export async function addMarker(
  sequence: any,
  frames: number, 
  name: string, 
  color: string = 'Green'
): Promise<any> {
  try {
    const marker = await sequence.markers.createMarker(frames);
    marker.name = name;
    marker.color = color;
    marker.comments = 'Generated by Slate Builder';
    
    return marker;
  } catch (error) {
    console.error('Failed to add marker:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Marker creation failed: ${message}`);
  }
}

export async function removeGeneratedContent(sequence: any): Promise<number> {
  let removedCount = 0;
  
  try {
    for (const track of sequence.videoTracks) {
      const clips = [...track.clips];
      for (const clip of clips) {
        try {
          const metadata = await clip.getMetadata('X-SlateBuilder');
          if (metadata === 'true') {
            await clip.remove();
            removedCount++;
          }
        } catch (e) {
          
        }
      }
    }

    const markers = [...sequence.markers];
    for (const marker of markers) {
      try {
        if (marker.comments === 'Generated by Slate Builder') {
          await marker.remove();
          removedCount++;
        }
      } catch (e) {
        
      }
    }
  } catch (error) {
    console.error('Error removing generated content:', error);
  }
  
  return removedCount;
}

export async function getSequenceInfo(sequence: any): Promise<{
  fps: number;
  dropFrame: boolean;
  width: number;
  height: number;
  name: string;
}> {
  return {
    fps: sequence.timebase,
    dropFrame: sequence.dropFrame || false,
    width: sequence.frameSizeHorizontal,
    height: sequence.frameSizeVertical,
    name: sequence.name,
  };
}
