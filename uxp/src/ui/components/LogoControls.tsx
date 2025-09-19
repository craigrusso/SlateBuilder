import React, { useMemo } from 'react';
import { LogoAsset, LogoSettings } from '../../types/models';

interface LogoControlsProps {
  logos: LogoAsset[];
  selectedLogoId: string | null;
  onSelectLogo: (id: string | null) => void;
  onImportLogo: () => void;
  settings: LogoSettings;
  onSettingsChange: (updates: Partial<LogoSettings>) => void;
}

export default function LogoControls({
  logos,
  selectedLogoId,
  onSelectLogo,
  onImportLogo,
  settings,
  onSettingsChange,
}: LogoControlsProps): JSX.Element {
  const hasLogos = logos.length > 0;

  const handleSelect = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const value = event.target.value;
    onSelectLogo(value === '' ? null : value);
  };

  const selectedLogo = useMemo(() => logos.find(logo => logo.id === selectedLogoId) || null, [logos, selectedLogoId]);

  return (
    <div className="controls logo-controls">
      <div className="controls-header">
        <h3>Logo</h3>
      </div>

      <div className="control-sections">
        <div className="control-section">
          <div className="control-row">
            <label className="checkbox">
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(e) => onSettingsChange({ enabled: e.target.checked })}
              />
              Enable Logo
            </label>
          </div>

          <div className="control-row">
            <label>Saved Logos:</label>
            <select
              value={selectedLogoId ?? ''}
              onChange={handleSelect}
              disabled={!settings.enabled || !hasLogos}
            >
              <option value="">No Logo</option>
              {logos.map(logo => (
                <option key={logo.id} value={logo.id}>
                  {logo.name}
                </option>
              ))}
            </select>
            <button className="secondary" onClick={onImportLogo}>
              Import Logo
            </button>
          </div>

          {selectedLogo && settings.enabled && (
            <div className="control-grid">
              <div className="control-row">
                <label>Position X:</label>
                <input
                  type="number"
                  min={0}
                  max={3840}
                  value={Math.round(settings.positionX)}
                  onChange={(e) => onSettingsChange({ positionX: parseFloat(e.target.value) || 0 })}
                />
              </div>

              <div className="control-row">
                <label>Position Y:</label>
                <input
                  type="number"
                  min={0}
                  max={2160}
                  value={Math.round(settings.positionY)}
                  onChange={(e) => onSettingsChange({ positionY: parseFloat(e.target.value) || 0 })}
                />
              </div>

              <div className="control-row">
                <label>Scale (%):</label>
                <input
                  type="number"
                  min={5}
                  max={400}
                  value={Math.round(settings.scale)}
                  onChange={(e) => onSettingsChange({ scale: Math.max(1, parseFloat(e.target.value) || 1) })}
                />
              </div>

              <div className="control-row">
                <label>Stored Path:</label>
                <span className="path-value" title={selectedLogo.storedPath}>{selectedLogo.storedPath}</span>
              </div>
            </div>
          )}

          {!hasLogos && (
            <div className="hint">
              <small>Import a logo to save it with your template.</small>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
