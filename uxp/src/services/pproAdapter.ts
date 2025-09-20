import { SequenceOptions, SlateSpec, Typography, ParsedInput, LogoAsset, LogoSettings } from '../types/models';
import { framesToTicks, getSequenceFps } from '../lib/premiere';
import { insertMogrtSlate } from './mogrtAdapter';

// Access Premiere Pro UXP API consistently via `uxp.premierepro`.
// Using destructuring here makes bundling consistent and avoids `app` being undefined in dist.
declare const require: (module: string) => any;
const { premierepro: app } = require('uxp');

// Cache for BLACK.png import
let cachedBlackItem: any = null;
let blackImportAttempted = false;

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
  sequence: any,
  logo: { asset: LogoAsset; settings: LogoSettings } | null = null
): Promise<any> {
  try {
    const hasNativeTextApi = typeof app.graphics !== 'undefined' && 
                           typeof app.graphics.createTextLayer === 'function';
    
    if (hasNativeTextApi) {
      return await createNativeTextGraphic(spec, data, typography, sequence, logo);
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
  sequence: any,
  logo: { asset: LogoAsset; settings: LogoSettings } | null
): Promise<any> {
  const graphic = await app.graphics.createTextContainer();
  
  const { fontFamily, textColor, backgroundColor } = typography;
  const slateData = data.items[spec.index - 1];
  const projectText = slateData?.project ?? data.project;
  const evsText = slateData?.evs ?? data.evs;
  const musicText = slateData?.music ?? data.music;
  const titleText = slateData?.title ?? spec.title;

  const backgroundRect = await app.graphics.createShape({
    type: 'rectangle',
    width: sequence.frameSizeHorizontal,
    height: sequence.frameSizeVertical,
    fill: backgroundColor,
  });
  
  const projectLayer = await app.graphics.createTextLayer({
    text: projectText,
    fontFamily,
    fontSize: typography.projectSize,
    fontWeight: typography.projectWeight,
    color: textColor,
    alignment: 'center',
    position: { x: sequence.frameSizeHorizontal / 2, y: sequence.frameSizeVertical / 2 - 120 }
  });

  const evsLayer = await app.graphics.createTextLayer({
    text: evsText,
    fontFamily,
    fontSize: typography.evsSize,
    fontWeight: typography.evsWeight,
    color: textColor,
    alignment: 'center',
    position: { x: sequence.frameSizeHorizontal / 2, y: sequence.frameSizeVertical / 2 - 40 }
  });

  const musicLayer = await app.graphics.createTextLayer({
    text: musicText,
    fontFamily,
    fontSize: typography.musicSize,
    fontWeight: typography.musicWeight,
    color: textColor,
    alignment: 'center',
    position: { x: sequence.frameSizeHorizontal / 2, y: sequence.frameSizeVertical / 2 + 40 }
  });

  const titleLayer = await app.graphics.createTextLayer({
    text: titleText,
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

  if (logo && logo.asset && logo.settings.enabled) {
    try {
      const logoLayer = await app.graphics.createImageLayer({
        source: logo.asset.storedPath,
        position: {
          x: logo.settings.positionX,
          y: logo.settings.positionY,
        },
        scale: {
          x: logo.settings.scale / 100,
          y: logo.settings.scale / 100,
        },
        anchor: { x: 0.5, y: 0.5 },
      });
      graphic.addLayer(logoLayer);
    } catch (error) {
      console.warn('Failed to add logo layer to slate graphic:', error);
    }
  }

  const fps = getSequenceFps(sequence);
  const primaryTrack = sequence?.videoTracks?.[0];
  if (!primaryTrack || typeof primaryTrack.insertClip !== 'function') {
    throw new Error('Primary video track is unavailable for slate insertion');
  }

  const slateInTicks = framesToTicks(spec.inFrames, fps);
  const slateOutTicks = framesToTicks(spec.outFrames, fps);

  const clip = await primaryTrack.insertClip(graphic, slateInTicks);
  clip.end = slateOutTicks;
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
    // Use cached item if available
    let blackItem = cachedBlackItem;
    
    if (!blackItem) {
      blackItem = await findBlackPngItem();
      if (blackItem) {
        // Ensure existing item has correct 5-second duration
        try {
          if (typeof blackItem.setInPoint === 'function' && typeof blackItem.setOutPoint === 'function') {
            blackItem.setInPoint(0);
            blackItem.setOutPoint(5.01); // 5.01 to ensure we get exactly 5 seconds
            console.log('Updated existing BLACK.png duration to 5.01 seconds');
          }
        } catch (durationError) {
          console.warn('Could not update existing BLACK.png duration:', durationError);
        }
        
        cachedBlackItem = blackItem;
        console.log('Found and cached existing BLACK.png item');
      }
    }
    
    if (!blackItem && !blackImportAttempted) {
      blackImportAttempted = true;
      blackItem = await importBlackPng();
      if (blackItem) {
        cachedBlackItem = blackItem;
        console.log('Imported and cached BLACK.png');
      }
    }
    
    if (!blackItem) {
      // Fallback to color matte if PNG not available
      console.warn('BLACK.png not available, falling back to color matte');
      blackItem = await app.project.createColorMatte({
        color: '#000000',
        width: sequence.frameSizeHorizontal,
        height: sequence.frameSizeVertical,
        pixelAspectRatio: 1.0,
      });
    }

    const fps = getSequenceFps(sequence);
    const primaryTrack = sequence?.videoTracks?.[0];
    if (!primaryTrack || typeof primaryTrack.insertClip !== 'function') {
      throw new Error('Primary video track is unavailable for black insertion');
    }

    const blackInTicks = framesToTicks(spec.blackInFrames, fps);
    const blackOutTicks = framesToTicks(spec.blackOutFrames, fps);

    const clip = await primaryTrack.insertClip(blackItem, blackInTicks);
    clip.end = blackOutTicks;
    clip.name = `BLACK – ${spec.timecode}`;
    
    await clip.setMetadata('X-SlateBuilder', 'true');
    
    return clip;
  } catch (error) {
    console.error('Failed to create black clip:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Black clip creation failed: ${message}`);
  }
}

async function findBlackPngItem(): Promise<any> {
  try {
    if (!app?.project?.rootItem?.children) {
      return null;
    }

    const children = app.project.rootItem.children;
    for (let i = 0; i < children.length; i++) {
      const item = children[i];
      if (item?.name) {
        const name = item.name.toLowerCase();
        if (name.includes('slate builder black') || name.includes('black.png')) {
          console.log('Found existing black PNG item:', item.name);
          return item;
        }
      }
    }
  } catch (error) {
    console.error('Error finding black PNG item:', error);
  }
  return null;
}

async function importBlackPng(): Promise<any> {
  try {
    const blackPngPath = '/Users/craigrusso/SynologyDrive/SCRIPTS/SLATE_BUILDER_EXTENSION/AE_SLATES/BLACK.png';
    
    // Check if file exists using UXP file system
    const { storage } = require('uxp');
    const fs = storage.localFileSystem;
    
    try {
      const file = await fs.getEntryWithUrl(`file://${blackPngPath}`);
      if (file) {
        // Import the file
        if (app.project.importFiles) {
          const result = await app.project.importFiles([blackPngPath], true, app.project.rootItem, false);
          if (result) {
            // Find the imported item
            const importedItem = await findBlackPngItem();
            if (importedItem) {
              // Set the duration to exactly 5 seconds to override Premiere's default
              try {
                if (typeof importedItem.setInPoint === 'function' && typeof importedItem.setOutPoint === 'function') {
                  importedItem.setInPoint(0);
                  importedItem.setOutPoint(5.01); // 5.01 to ensure we get exactly 5 seconds
                  console.log('Set BLACK.png duration to 5.01 seconds');
                } else {
                  console.warn('setInPoint/setOutPoint methods not available on imported item');
                }
              } catch (durationError) {
                console.warn('Could not set BLACK.png duration:', durationError);
              }
              
              console.log('Successfully imported and configured BLACK.png');
              return importedItem;
            }
          }
        }
      }
    } catch (fileError) {
      console.warn('Could not access BLACK.png file:', fileError);
    }
  } catch (error) {
    console.error('Error importing BLACK.png:', error);
  }
  return null;
}

export async function addMarker(
  sequence: any,
  frames: number, 
  name: string, 
  color: string = 'Green'
): Promise<any> {
  try {
    const fps = getSequenceFps(sequence);
    const markerTicks = framesToTicks(frames, fps);
    const marker = await sequence.markers.createMarker(markerTicks);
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
