import React, { useState, useCallback, useEffect } from 'react';
import {
  ParsedInput,
  SlateSpec,
  Typography,
  SequenceOptions,
  BuildResult,
  LogoAsset,
  LogoSettings,
} from '../types/models';
import InputPane from './components/InputPane';
import Controls from './components/Controls';
import Preview from './components/Preview';
import { parseTxt, validateParsedInput } from '../lib/parseTxt';
import { parseCsv } from '../lib/parseCsv';
import { planSlates, validateSlateLayout } from '../lib/layout';
import * as PproAdapter from '../services/pproAdapter';
import LogoControls from './components/LogoControls';
import * as LogoManager from '../services/logoManager';

const DEFAULT_TYPOGRAPHY: Typography = {
  fontFamily: 'Inter',
  projectSize: 130,
  evsSize: 110,
  musicSize: 90,
  titleSize: 150,
  lineSpacing: 1.2,
  textColor: '#FFFFFF',
  backgroundColor: '#1E1E1E',
  projectWeight: 'Bold',
  evsWeight: 'Semibold',
  musicWeight: 'Regular',
  titleWeight: 'Bold',
};

const DEFAULT_LOGO_SETTINGS: LogoSettings = {
  enabled: true,
  positionX: 200,
  positionY: 160,
  scale: 100,
};

const DEFAULT_SEQUENCE_OPTIONS: SequenceOptions = {
  fps: 29.97,
  dropFrame: true,
  width: 1920,
  height: 1080,
  timecodeStart: '00:59:30:00',
};

export default function App(): JSX.Element {
  const [isInitialized, setIsInitialized] = useState(false);
  const [inputText, setInputText] = useState('');
  const [parsedInput, setParsedInput] = useState<ParsedInput | null>(null);
  const [slateSpecs, setSlateSpecs] = useState<SlateSpec[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [layoutErrors, setLayoutErrors] = useState<string[]>([]);
  const [typography, setTypography] = useState<Typography>(DEFAULT_TYPOGRAPHY);
  const [sequenceOptions, setSequenceOptions] = useState<SequenceOptions>(DEFAULT_SEQUENCE_OPTIONS);
  const [slateDuration, setSlateDuration] = useState(5);
  const [blackDuration, setBlackDuration] = useState(5);
  const [isBuilding, setIsBuilding] = useState(false);
  const [buildResult, setBuildResult] = useState<BuildResult | null>(null);
  const [logoAssets, setLogoAssets] = useState<LogoAsset[]>([]);
  const [selectedLogoId, setSelectedLogoId] = useState<string | null>(null);
  const [logoSettings, setLogoSettings] = useState<LogoSettings>(DEFAULT_LOGO_SETTINGS);

  useEffect(() => {
    let isMounted = true;

    const hydrateLogos = async () => {
      try {
        const logos = await LogoManager.loadLogos();
        if (isMounted) {
          setLogoAssets(logos);
          if (logos.length > 0) {
            setSelectedLogoId(logos[0].id);
          }
          // Mark as initialized after logos are loaded
          setIsInitialized(true);
        }
      } catch (error) {
        console.warn('Failed to load saved logos:', error);
        if (isMounted) {
          setIsInitialized(true); // Still mark as initialized even if logos fail
        }
      }
    };

    hydrateLogos();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleParse = useCallback(() => {
    try {
      setParseErrors([]);
      setLayoutErrors([]);
      
      if (!inputText.trim()) {
        setParseErrors(['Input text is required']);
        setParsedInput(null);
        setSlateSpecs([]);
        return;
      }

      const isCSV = inputText.includes(',') || inputText.includes(';');
      let parsed: ParsedInput;

      if (isCSV) {
        parsed = parseCsv(inputText);
      } else {
        parsed = parseTxt(inputText);
      }

      const validationErrors = validateParsedInput(parsed);
      if (validationErrors.length > 0) {
        setParseErrors(validationErrors);
        setParsedInput(null);
        setSlateSpecs([]);
        return;
      }

      setParsedInput(parsed);

      const specs = planSlates(parsed.items, {
        fps: sequenceOptions.fps,
        dropFrame: sequenceOptions.dropFrame,
        slateDuration,
        blackDuration,
      });

      const layoutValidationErrors = validateSlateLayout(specs, sequenceOptions.fps);
      if (layoutValidationErrors.length > 0) {
        setLayoutErrors(layoutValidationErrors);
      }

      setSlateSpecs(specs);
    } catch (error) {
      setParseErrors([error instanceof Error ? error.message : 'Parse failed']);
      setParsedInput(null);
      setSlateSpecs([]);
    }
  }, [inputText, sequenceOptions.fps, sequenceOptions.dropFrame, slateDuration, blackDuration]);

  const handleImportLogo = useCallback(async () => {
    try {
      const imported = await LogoManager.importLogo();
      if (!imported) {
        return;
      }

      setLogoAssets((prev: LogoAsset[]) => {
        const updated = [imported, ...prev.filter((logo: LogoAsset) => logo.id !== imported.id)];
        return updated;
      });
      setSelectedLogoId(imported.id);
    } catch (error) {
      console.warn('Logo import failed:', error);
    }
  }, []);

  const handleSelectLogo = useCallback((logoId: string | null) => {
    setSelectedLogoId(logoId);
  }, []);

  const handleLogoSettingsChange = useCallback((updates: Partial<LogoSettings>) => {
    setLogoSettings((prev: LogoSettings) => ({ ...prev, ...updates }));
  }, []);

  const handleBuild = useCallback(async () => {
    if (!parsedInput || slateSpecs.length === 0) {
      return;
    }

    setIsBuilding(true);
    setBuildResult(null);

    try {
      await PproAdapter.runInUndoGroup('Build Slates', async () => {
        const sequence = await PproAdapter.ensureSequence(sequenceOptions);
        const selectedLogo = logoAssets.find(logo => logo.id === selectedLogoId) || null;

        for (const spec of slateSpecs) {
          await PproAdapter.createSlateGraphic(
            spec,
            parsedInput,
            typography,
            sequence,
            selectedLogo && logoSettings.enabled
              ? { asset: selectedLogo, settings: logoSettings }
              : null
          );
          await PproAdapter.createBlack(spec, sequence);
        }

        const markers = slateSpecs.map((spec: SlateSpec) => ({
          frames: spec.nextMinuteMarkerFrames,
          name: `CONTENT START ${spec.timecode}`,
        }));

        for (const marker of markers) {
          await PproAdapter.addMarker(sequence, marker.frames, marker.name, 'Green');
        }
      });

      setBuildResult({
        success: true,
        slatesCreated: slateSpecs.length,
        totalDuration: `${Math.floor((slateDuration + blackDuration) * slateSpecs.length / 60)}:${String((slateDuration + blackDuration) * slateSpecs.length % 60).padStart(2, '0')}`,
      });

    } catch (error) {
      setBuildResult({
        success: false,
        error: error instanceof Error ? error.message : 'Build failed',
        slatesCreated: 0,
        totalDuration: '0:00',
      });
    } finally {
      setIsBuilding(false);
    }
  }, [parsedInput, slateSpecs, sequenceOptions, typography, slateDuration, blackDuration, logoAssets, selectedLogoId, logoSettings]);

  const handleUndo = useCallback(async () => {
    try {
      const activeSequence = await PproAdapter.ensureSequence(sequenceOptions);
      const removedCount = await PproAdapter.removeGeneratedContent(activeSequence);
      
      setBuildResult({
        success: true,
        slatesCreated: 0,
        totalDuration: '0:00',
      });

      console.log(`Removed ${removedCount} generated items`);
    } catch (error) {
      console.error('Undo failed:', error);
    }
  }, [sequenceOptions]);

  // Show minimal loading state while React initializes
  if (!isInitialized) {
    return (
      <div className="slate-builder-app" style={{ opacity: 0.7 }}>
        <div className="app-header">
          <h1>Slate Builder</h1>
          <p>Initializing...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="slate-builder-app">
      <div className="app-header">
        <h1>Slate Builder</h1>
        <p>Create positioned slates with precise timing</p>
      </div>

      <InputPane
        value={inputText}
        onChange={setInputText}
        onParse={handleParse}
        errors={parseErrors}
      />

      <Controls
        typography={typography}
        onTypographyChange={setTypography}
        sequenceOptions={sequenceOptions}
        onSequenceOptionsChange={setSequenceOptions}
        slateDuration={slateDuration}
        onSlateDurationChange={setSlateDuration}
        blackDuration={blackDuration}
        onBlackDurationChange={setBlackDuration}
      />

      <LogoControls
        logos={logoAssets}
        selectedLogoId={selectedLogoId}
        onSelectLogo={handleSelectLogo}
        onImportLogo={handleImportLogo}
        settings={logoSettings}
        onSettingsChange={handleLogoSettingsChange}
      />

      <Preview
        parsedInput={parsedInput}
        slateSpecs={slateSpecs}
        layoutErrors={layoutErrors}
        typography={typography}
      />

      <div className="build-controls">
        <button
          className="build-button primary"
          onClick={handleBuild}
          disabled={!parsedInput || slateSpecs.length === 0 || isBuilding}
        >
          {isBuilding ? 'Building...' : 'Create Slates'}
        </button>

        <button
          className="undo-button secondary"
          onClick={handleUndo}
          disabled={isBuilding}
        >
          Undo Build
        </button>
      </div>

      {buildResult && (
        <div className={`build-result ${buildResult.success ? 'success' : 'error'}`}>
          {buildResult.success ? (
            <p>✓ Created {buildResult.slatesCreated} slates ({buildResult.totalDuration})</p>
          ) : (
            <p>✗ Build failed: {buildResult.error}</p>
          )}
        </div>
      )}
    </div>
  );
}
