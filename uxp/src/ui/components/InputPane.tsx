import React, { useCallback, useRef } from 'react';

interface InputPaneProps {
  value: string;
  onChange: (value: string) => void;
  onParse: () => void;
  errors: string[];
}

export default function InputPane({ value, onChange, onParse, errors }: InputPaneProps): JSX.Element {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);

  const handleTextChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onChange(e.target.value);
  }, [onChange]);

  const handleFileSelect = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const file = files[0];
    const fileName = file.name.toLowerCase();
    
    if (!fileName.endsWith('.txt') && !fileName.endsWith('.csv')) {
      alert('Please select a .txt or .csv file');
      return;
    }

    try {
      // Try UXP file system first, fallback to FileReader
      if (typeof require !== 'undefined') {
        try {
          const { storage } = require('uxp');
          const fs = storage.localFileSystem;
          
          // For UXP, we need to use the file picker
          const entry = await fs.getFileForOpening({
            types: ['txt', 'csv']
          });
          
          if (entry) {
            const content = await entry.read({ format: storage.formats.utf8 });
            onChange(content);
            setTimeout(onParse, 100);
            return;
          }
        } catch (uxpError) {
          console.log('UXP file access failed, trying FileReader:', uxpError);
        }
      }
      
      // Fallback to standard FileReader
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        if (content) {
          onChange(content);
          setTimeout(onParse, 100);
        }
      };
      reader.onerror = () => {
        console.error('FileReader failed');
        alert('Failed to read file');
      };
      reader.readAsText(file, 'utf-8');
    } catch (error) {
      console.error('Failed to read file:', error);
      alert('Failed to read file');
    }
  }, [onChange, onParse]);

  const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    handleFileSelect(e.target.files);
  }, [handleFileSelect]);

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (dropZoneRef.current) {
      dropZoneRef.current.classList.remove('drag-over');
    }
    
    handleFileSelect(e.dataTransfer.files);
  }, [handleFileSelect]);

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (dropZoneRef.current) {
      dropZoneRef.current.classList.add('drag-over');
    }
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (dropZoneRef.current && !dropZoneRef.current.contains(e.relatedTarget as Node)) {
      dropZoneRef.current.classList.remove('drag-over');
    }
  }, []);

  const handlePasteFromClipboard = useCallback(async () => {
    try {
      const clipboardText = await navigator.clipboard.readText();
      if (clipboardText) {
        onChange(clipboardText);
        setTimeout(onParse, 100);
      }
    } catch (error) {
      console.error('Failed to read clipboard:', error);
      alert('Failed to read clipboard');
    }
  }, [onChange, onParse]);

  return (
    <div className="input-pane">
      <div className="input-header">
        <h3>Input</h3>
        <div className="input-controls">
          <button 
            className="paste-button"
            onClick={handlePasteFromClipboard}
            title="Paste from clipboard"
          >
            Paste
          </button>
          
          <button 
            className="file-button"
            onClick={() => fileInputRef.current?.click()}
            title="Select file"
          >
            Choose File
          </button>
          
          <button 
            className="parse-button primary"
            onClick={onParse}
            disabled={!value.trim()}
          >
            Parse
          </button>
        </div>
      </div>

      <div
        ref={dropZoneRef}
        className="drop-zone"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
      >
        <textarea
          className="input-textarea"
          value={value}
          onChange={handleTextChange}
          placeholder="Paste your slate data here or drag & drop a .txt/.csv file...&#10;&#10;Format:&#10;Project Name (Line 1)&#10;EVS Name (Line 2)&#10;Music Cut (Line 3)&#10;Slate Title 1&#10;Slate Title 2&#10;..."
          rows={12}
        />
        
        <div className="drop-overlay">
          <div className="drop-content">
            <span className="drop-icon">📁</span>
            <p>Drop .txt or .csv file here</p>
          </div>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.csv"
        style={{ display: 'none' }}
        onChange={handleFileInputChange}
      />

      {errors.length > 0 && (
        <div className="error-list">
          <h4>Parse Errors:</h4>
          <ul>
            {errors.map((error, index) => (
              <li key={index}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="format-help">
        <details>
          <summary>Input Format Help</summary>
          <div className="format-examples">
            <h5>TXT Format:</h5>
            <pre>{`FOX NFL SUNDAY WEEK 3
EVS-3A
"Blitz Anthem" Cut 2B
OPEN
TEASE
GAME PREVIEW: DAL @ PHI`}</pre>
            
            <h5>CSV Format:</h5>
            <pre>{`Project,EVS,Music
FOX NFL SUNDAY WEEK 3,EVS-3A,"Blitz Anthem" Cut 2B
OPEN,,,
TEASE,,,`}</pre>
          </div>
        </details>
      </div>
    </div>
  );
}
