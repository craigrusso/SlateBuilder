import React, { useCallback } from 'react';
import { Typography, SequenceOptions, Fps } from '../../types/models';

interface ControlsProps {
  typography: Typography;
  onTypographyChange: (typography: Typography) => void;
  sequenceOptions: SequenceOptions;
  onSequenceOptionsChange: (options: SequenceOptions) => void;
  slateDuration: number;
  onSlateDurationChange: (duration: number) => void;
  blackDuration: number;
  onBlackDurationChange: (duration: number) => void;
}

const FPS_OPTIONS: Array<{ value: Fps; label: string; dropFrame?: boolean }> = [
  { value: 23.976, label: '23.976 fps' },
  { value: 24, label: '24 fps' },
  { value: 25, label: '25 fps' },
  { value: 29.97, label: '29.97 DF', dropFrame: true },
  { value: 29.97, label: '29.97 NDF', dropFrame: false },
  { value: 30, label: '30 fps' },
  { value: 50, label: '50 fps' },
  { value: 59.94, label: '59.94 DF', dropFrame: true },
  { value: 59.94, label: '59.94 NDF', dropFrame: false },
  { value: 60, label: '60 fps' },
];

const RESOLUTION_PRESETS = [
  { width: 1920, height: 1080, label: '1920×1080 (HD)' },
  { width: 3840, height: 2160, label: '3840×2160 (4K)' },
];

const FONT_FAMILIES = ['Inter', 'Arial', 'Roboto', 'Helvetica', 'Times New Roman'];
const FONT_WEIGHTS: Array<{ value: Typography['projectWeight']; label: string }> = [
  { value: 'Regular', label: 'Regular' },
  { value: 'Semibold', label: 'Semibold' },
  { value: 'Bold', label: 'Bold' },
];

export default function Controls({
  typography,
  onTypographyChange,
  sequenceOptions,
  onSequenceOptionsChange,
  slateDuration,
  onSlateDurationChange,
  blackDuration,
  onBlackDurationChange,
}: ControlsProps): JSX.Element {
  
  const updateTypography = useCallback((updates: Partial<Typography>) => {
    onTypographyChange({ ...typography, ...updates });
  }, [typography, onTypographyChange]);

  const updateSequenceOptions = useCallback((updates: Partial<SequenceOptions>) => {
    onSequenceOptionsChange({ ...sequenceOptions, ...updates });
  }, [sequenceOptions, onSequenceOptionsChange]);

  const handleFpsChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedOption = FPS_OPTIONS[parseInt(e.target.value)];
    updateSequenceOptions({
      fps: selectedOption.value,
      dropFrame: selectedOption.dropFrame ?? false,
    });
  }, [updateSequenceOptions]);

  const handleResolutionChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    const preset = RESOLUTION_PRESETS[parseInt(e.target.value)];
    if (preset) {
      updateSequenceOptions({
        width: preset.width,
        height: preset.height,
      });
    }
  }, [updateSequenceOptions]);

  const getScaleFactor = () => {
    return sequenceOptions.width >= 3840 ? 2 : 1;
  };

  return (
    <div className="controls">
      <div className="controls-header">
        <h3>Settings</h3>
      </div>

      <div className="control-sections">
        <div className="control-section">
          <h4>Sequence</h4>
          
          <div className="control-row">
            <label>Frame Rate:</label>
            <select 
              value={FPS_OPTIONS.findIndex(opt => 
                opt.value === sequenceOptions.fps && 
                (opt.dropFrame ?? false) === sequenceOptions.dropFrame
              )}
              onChange={handleFpsChange}
            >
              {FPS_OPTIONS.map((option, index) => (
                <option key={index} value={index}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="control-row">
            <label>Resolution:</label>
            <select 
              value={RESOLUTION_PRESETS.findIndex(preset => 
                preset.width === sequenceOptions.width && preset.height === sequenceOptions.height
              )}
              onChange={handleResolutionChange}
            >
              {RESOLUTION_PRESETS.map((preset, index) => (
                <option key={index} value={index}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>

          <div className="control-row">
            <label>Timecode Start:</label>
            <input
              type="text"
              value={sequenceOptions.timecodeStart}
              onChange={(e) => updateSequenceOptions({ timecodeStart: e.target.value })}
              placeholder="00:59:30:00"
              pattern="[0-9]{2}:[0-9]{2}:[0-9]{2}[;:][0-9]{2}"
            />
          </div>
        </div>

        <div className="control-section">
          <h4>Timing</h4>
          
          <div className="control-row">
            <label>Slate Duration (s):</label>
            <input
              type="number"
              min="1"
              max="30"
              step="0.1"
              value={slateDuration}
              onChange={(e) => onSlateDurationChange(parseFloat(e.target.value))}
            />
          </div>

          <div className="control-row">
            <label>Black Duration (s):</label>
            <input
              type="number"
              min="1"
              max="30"
              step="0.1"
              value={blackDuration}
              onChange={(e) => onBlackDurationChange(parseFloat(e.target.value))}
            />
          </div>

          <div className="timing-info">
            <small>First slate starts at 00:59:50:00, content at 01:00:00:00</small>
          </div>
        </div>

        <div className="control-section">
          <h4>Typography</h4>
          
          <div className="control-row">
            <label>Font Family:</label>
            <select
              value={typography.fontFamily}
              onChange={(e) => updateTypography({ fontFamily: e.target.value })}
            >
              {FONT_FAMILIES.map(font => (
                <option key={font} value={font}>{font}</option>
              ))}
            </select>
          </div>

          <div className="font-sizes">
            <div className="control-row">
              <label>Project Size:</label>
              <input
                type="number"
                min="20"
                max="300"
                value={Math.round(typography.projectSize * getScaleFactor())}
                onChange={(e) => updateTypography({ 
                  projectSize: parseInt(e.target.value) / getScaleFactor() 
                })}
              />
            </div>

            <div className="control-row">
              <label>EVS Size:</label>
              <input
                type="number"
                min="20"
                max="300"
                value={Math.round(typography.evsSize * getScaleFactor())}
                onChange={(e) => updateTypography({ 
                  evsSize: parseInt(e.target.value) / getScaleFactor() 
                })}
              />
            </div>

            <div className="control-row">
              <label>Music Size:</label>
              <input
                type="number"
                min="20"
                max="300"
                value={Math.round(typography.musicSize * getScaleFactor())}
                onChange={(e) => updateTypography({ 
                  musicSize: parseInt(e.target.value) / getScaleFactor() 
                })}
              />
            </div>

            <div className="control-row">
              <label>Title Size:</label>
              <input
                type="number"
                min="20"
                max="300"
                value={Math.round(typography.titleSize * getScaleFactor())}
                onChange={(e) => updateTypography({ 
                  titleSize: parseInt(e.target.value) / getScaleFactor() 
                })}
              />
            </div>
          </div>

          <div className="control-row">
            <label>Text Color:</label>
            <input
              type="color"
              value={typography.textColor}
              onChange={(e) => updateTypography({ textColor: e.target.value })}
            />
          </div>

          <div className="control-row">
            <label>Background:</label>
            <input
              type="color"
              value={typography.backgroundColor}
              onChange={(e) => updateTypography({ backgroundColor: e.target.value })}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
