import React from 'react';
import { ParsedInput, SlateSpec, Typography } from '../../types/models';
import { fromFrames } from '../../lib/timecode';

interface PreviewProps {
  parsedInput: ParsedInput | null;
  slateSpecs: SlateSpec[];
  layoutErrors: string[];
  typography: Typography;
}

export default function Preview({
  parsedInput,
  slateSpecs,
  layoutErrors,
  typography,
}: PreviewProps): JSX.Element {
  if (!parsedInput) {
    return (
      <div className="preview">
        <div className="preview-header">
          <h3>Preview</h3>
        </div>
        <div className="preview-placeholder">
          <p>Parse input to see preview</p>
        </div>
      </div>
    );
  }

  const getPreviewStyle = (isTitle: boolean = false) => ({
    fontFamily: typography.fontFamily,
    fontSize: isTitle ? `${typography.titleSize}px` : `${typography.projectSize}px`,
    fontWeight: isTitle ? typography.titleWeight : typography.projectWeight,
    color: typography.textColor,
    backgroundColor: typography.backgroundColor,
    padding: '8px',
    textAlign: 'center' as const,
    borderRadius: '4px',
    marginBottom: '4px',
  });

  return (
    <div className="preview">
      <div className="preview-header">
        <h3>Preview</h3>
        {slateSpecs.length > 0 && (
          <div className="preview-stats">
            <span>{slateSpecs.length} slates</span>
            <span>•</span>
            <span>Content starts: {slateSpecs.length > 0 ? fromFrames(slateSpecs[0].nextMinuteMarkerFrames, 29.97, true) : '01:00:00:00'}</span>
          </div>
        )}
      </div>

      {layoutErrors.length > 0 && (
        <div className="error-list">
          <h4>Layout Errors:</h4>
          <ul>
            {layoutErrors.map((error, index) => (
              <li key={index}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="parsed-data">
        <div className="data-overview">
          <div className="data-item">
            <label>Project:</label>
            <div style={getPreviewStyle()}>{parsedInput.project}</div>
          </div>
          
          <div className="data-item">
            <label>EVS:</label>
            <div style={{...getPreviewStyle(), fontSize: `${typography.evsSize}px`, fontWeight: typography.evsWeight}}>
              {parsedInput.evs}
            </div>
          </div>
          
          <div className="data-item">
            <label>Music:</label>
            <div style={{...getPreviewStyle(), fontSize: `${typography.musicSize}px`, fontWeight: typography.musicWeight}}>
              {parsedInput.music}
            </div>
          </div>
        </div>

        <div className="slates-preview">
          <h4>Slates ({parsedInput.items.length}):</h4>
          <div className="slate-list">
            {slateSpecs.map((spec, index) => {
              const item = parsedInput.items[index];
              return (
              <div key={index} className="slate-preview-item">
                <div className="slate-header">
                  <span className="slate-number">#{spec.index}</span>
                  <span className="slate-time">{spec.timecode}</span>
                  <span className="content-start">→ {fromFrames(spec.nextMinuteMarkerFrames, 29.97, true)}</span>
                </div>
                
                <div className="slate-content">
                  <div className="slate-visual" style={{ backgroundColor: typography.backgroundColor, padding: '12px', borderRadius: '4px' }}>
                    <div style={{...getPreviewStyle(), marginBottom: '8px', fontSize: `${typography.projectSize * 0.6}px`}}>
                      {item?.project ?? parsedInput.project}
                    </div>
                    <div style={{...getPreviewStyle(), marginBottom: '8px', fontSize: `${typography.evsSize * 0.6}px`, fontWeight: typography.evsWeight}}>
                      {item?.evs ?? parsedInput.evs}
                    </div>
                    <div style={{...getPreviewStyle(), marginBottom: '8px', fontSize: `${typography.musicSize * 0.6}px`, fontWeight: typography.musicWeight}}>
                      {item?.music ?? parsedInput.music}
                    </div>
                    <div style={{...getPreviewStyle(true), fontSize: `${typography.titleSize * 0.6}px`, fontWeight: typography.titleWeight}}>
                      {spec.title}
                    </div>
                    {item?.date && (
                      <div style={{...getPreviewStyle(), marginTop: '4px', fontSize: `${typography.projectSize * 0.5}px`}}>
                        {item.date}
                      </div>
                    )}
                  </div>
                </div>

                <div className="slate-timeline">
                  <div className="timeline-segment slate-segment">
                    <span>SLATE</span>
                    <small>{spec.timecode} - {fromFrames(spec.outFrames, 29.97, true)}</small>
                  </div>
                  <div className="timeline-segment black-segment">
                    <span>BLACK</span>
                    <small>{fromFrames(spec.blackInFrames, 29.97, true)} - {fromFrames(spec.blackOutFrames, 29.97, true)}</small>
                  </div>
                  <div className="timeline-segment content-segment">
                    <span>CONTENT START</span>
                    <small>{fromFrames(spec.nextMinuteMarkerFrames, 29.97, true)}</small>
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        </div>

        <div className="timeline-summary">
          <h4>Timeline Summary:</h4>
          <div className="summary-stats">
            <div className="stat-item">
              <label>Total Slates:</label>
              <span>{slateSpecs.length}</span>
            </div>
            <div className="stat-item">
              <label>First Content:</label>
              <span>{slateSpecs.length > 0 ? fromFrames(slateSpecs[0].nextMinuteMarkerFrames, 29.97, true) : 'N/A'}</span>
            </div>
            <div className="stat-item">
              <label>Last Content:</label>
              <span>{slateSpecs.length > 0 ? fromFrames(slateSpecs[slateSpecs.length - 1].nextMinuteMarkerFrames, 29.97, true) : 'N/A'}</span>
            </div>
            <div className="stat-item">
              <label>Content Minutes:</label>
              <span>{slateSpecs.length}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
