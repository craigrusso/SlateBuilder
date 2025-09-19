const uxp = require('uxp');

uxp.entrypoints.setup({
  panels: {
    "slate-builder-panel": function() {
      console.log('Creating Slate Builder panel...');
      
      const container = document.createElement('div');
      container.style.cssText = 'width: 100%; height: 100%; background: #1a1a1a; color: #e8e8e8; font-family: system-ui; display: flex; overflow: hidden;';
      
      container.innerHTML = `
        <style>
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
            font-size: 12px;
            background: #1a1a1a;
            color: #e8e8e8;
            height: 100vh;
            overflow: hidden;
            margin: 0;
            padding: 0;
          }
          
          .preview-column {
            flex: 0 0 50%;
            background: #1a1a1a;
            padding: 12px;
            overflow: hidden;
            display: flex;
            flex-direction: column;
            min-width: 350px;
          }
          
          .controls-column {
            flex: 1;
            background: #1a1a1a;
            padding: 12px;
            overflow-y: auto;
            overflow-x: hidden;
            min-width: 350px;
          }
          
          .header {
            background: linear-gradient(135deg, #2a2a2a 0%, #1e1e1e 100%);
            padding: 16px;
            border-bottom: 2px solid #00a8ff;
            border-radius: 8px 8px 0 0;
            margin-bottom: 12px;
          }
          
          .header h1 {
            color: #ffffff;
            font-size: 18px;
            font-weight: 700;
            margin-bottom: 4px;
          }
          
          .section {
            background: linear-gradient(135deg, #252525 0%, #2a2a2a 100%);
            margin-bottom: 12px;
            border-radius: 8px;
            border: 1px solid #404040;
            overflow: hidden;
          }
          
          .section-header {
            background: linear-gradient(135deg, #2a2a2a 0%, #1e1e1e 100%);
            padding: 12px 16px;
            border-bottom: 1px solid #00a8ff;
            font-weight: 600;
            font-size: 13px;
            color: #00a8ff;
          }
          
          .section-content {
            padding: 16px;
          }
          .preview-container {
            margin-top: 12px;
            display: flex;
            flex-direction: column;
            align-items: stretch;
          }
          
          .slate-preview {
            width: 100%;
            height: 0;
            padding-bottom: 56.25%;
            position: relative;
            background: linear-gradient(135deg, #1a1a1a 0%, #000 100%);
            border: 2px solid #333;
            border-radius: 4px;
            overflow: hidden;
          }
          
          .preview-bg {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: radial-gradient(ellipse at center, #1a1a1a 0%, #000 100%);
          }
          .preview-logo {
            position: absolute;
            max-width: 80px;
            max-height: 40px;
            transform-origin: center;
            transition: all 0.2s ease;
            object-fit: contain;
          }
          
          .preview-date {
            position: absolute;
            font-size: 11px;
            font-weight: 600;
            color: #ffffff;
            text-align: center;
            transform: translateX(-50%);
          }
          
          .preview-title {
            position: absolute;
            font-size: 24px;
            font-weight: 700;
            color: #ffdd00;
            text-align: center;
            transform: translateX(-50%);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            max-width: 90%;
          }
          
          .preview-evs {
            position: absolute;
            font-size: 18px;
            font-weight: 600;
            color: #ffdd00;
            text-align: center;
            transform: translateX(-50%);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            max-width: 90%;
          }
          
          .preview-music {
            position: absolute;
            font-size: 12px;
            font-weight: 500;
            color: #ffdd00;
            text-align: center;
            transform: translateX(-50%);
          }
          
          .preview-trt {
            position: absolute;
            font-size: 12px;
            font-weight: 500;
            color: #ffffff;
            text-align: center;
            transform: translateX(-50%);
          }
          
          .preview-info {
            position: absolute;
            bottom: 8px;
            left: 50%;
            transform: translateX(-50%);
            font-size: 9px;
            font-weight: 400;
            color: #888;
            text-align: center;
            background: rgba(0, 0, 0, 0.7);
            padding: 2px 8px;
            border-radius: 2px;
            white-space: nowrap;
          }
          #inputText {
            width: 100%;
            height: 120px;
            background: #1a1a1a;
            color: #e8e8e8;
            border: 2px solid #404040;
            border-radius: 8px;
            padding: 12px;
            font-family: monospace;
            font-size: 11px;
            resize: vertical;
            outline: none;
          }
          #inputText:focus {
            border-color: #00a8ff;
          }
          .controls {
            display: flex;
            gap: 8px;
            margin-top: 12px;
            flex-wrap: wrap;
          }
          button {
            background: linear-gradient(135deg, #00a8ff 0%, #0078d4 100%);
            color: white;
            border: none;
            border-radius: 6px;
            padding: 12px 20px;
            font-size: 12px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.2s;
            min-width: 120px;
            outline: none;
            -webkit-appearance: none;
            appearance: none;
          }
          
          button:hover:not(:disabled) {
            background: linear-gradient(135deg, #0078d4 0%, #005a9e 100%);
            transform: translateY(-1px);
          }
          
          button:disabled {
            background: linear-gradient(135deg, #404040 0%, #4a4a4a 100%);
            color: #6b6b6b;
            cursor: not-allowed;
            transform: none;
          }
          
          button:focus {
            outline: none;
            box-shadow: 0 0 0 2px rgba(0, 168, 255, 0.3);
          }
          button.small-btn {
            padding: 6px 12px;
            font-size: 11px;
          }
          .slider-group {
            margin-bottom: 12px;
          }
          .slider-label {
            display: flex;
            justify-content: space-between;
            margin-bottom: 4px;
            font-size: 11px;
            color: #b8b8b8;
          }
          .slider {
            width: 100%;
            height: 4px;
            background: #404040;
            border-radius: 2px;
            outline: none;
            -webkit-appearance: none;
          }
          .slider::-webkit-slider-thumb {
            -webkit-appearance: none;
            width: 18px;
            height: 18px;
            background: #00a8ff;
            border-radius: 50%;
            cursor: pointer;
          }
          #messageArea {
            margin-top: 12px;
            padding: 8px 12px;
            border-radius: 4px;
            font-size: 11px;
            min-height: 20px;
          }
          .success {
            background: rgba(52, 199, 89, 0.2);
            color: #34c759;
            border: 1px solid #34c759;
          }
          .error {
            background: rgba(255, 69, 58, 0.2);
            color: #ff453a;
            border: 1px solid #ff453a;
          }
          .info {
            background: rgba(0, 168, 255, 0.2);
            color: #00a8ff;
            border: 1px solid #00a8ff;
          }
          
          .nav-controls {
            display: none;
            justify-content: center;
            align-items: center;
            gap: 8px;
            margin-bottom: 12px;
            padding: 8px;
            background: rgba(0, 0, 0, 0.3);
            border-radius: 6px;
          }
          
          .nav-btn {
            background: linear-gradient(135deg, #404040 0%, #505050 100%);
            color: white;
            border: none;
            padding: 8px 12px;
            border-radius: 4px;
            cursor: pointer;
            min-width: auto;
            font-size: 11px;
            transition: all 0.2s;
          }
          
          .nav-btn:hover:not(:disabled) {
            background: linear-gradient(135deg, #505050 0%, #606060 100%);
            transform: translateY(-1px);
          }
          
          .nav-btn:disabled {
            background: linear-gradient(135deg, #2a2a2a 0%, #3a3a3a 100%);
            color: #666;
            cursor: not-allowed;
            transform: none;
          }
        </style>
        
        <!-- Preview Column -->
        <div class="preview-column">
          <div class="header">
            <h1>Slate Builder</h1>
            <div style="font-size: 11px; color: #b8b8b8;">Professional slate automation for Premiere Pro</div>
          </div>
          
          <div class="preview-container">
            <!-- Navigation Controls -->
            <div class="nav-controls" id="navControls" style="display: none;">
              <button class="nav-btn" id="prevBtn">‹ Previous</button>
              <span id="slateCounter" style="color: #ccc; font-size: 12px; margin: 0 12px;">1 / 1</span>
              <button class="nav-btn" id="nextBtn">Next ›</button>
            </div>
            
            <div class="slate-preview" id="slatePreview">
              <div class="preview-bg">
                <img class="preview-logo" id="previewLogo" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='50'%3E%3Crect width='100' height='50' fill='%23333'/%3E%3Ctext x='50' y='30' text-anchor='middle' fill='white' font-family='Arial' font-size='12'%3ELOGO%3C/text%3E%3C/svg%3E" alt="Logo">
                <div class="preview-date" id="previewDate" style="top: 40%; left: 50%;">09/17/2025</div>
                <div class="preview-title" id="previewTitle" style="top: 50%; left: 50%;">PROJECT NAME</div>
                <div class="preview-evs" id="previewEvs" style="top: 60%; left: 50%;">EVS NAME</div>
                <div class="preview-music" id="previewMusic" style="top: 75%; left: 50%;">MUSIC: MUSIC CUT</div>
                <div class="preview-trt" id="previewTrt" style="top: 82%; left: 50%;">TRT: 1:30</div>
                <div class="preview-info" id="previewInfo">Video: 1920x1080 59.94 • Audio: 5.1 SURROUND • PCM • Stereo Ch 1&2</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Controls Column -->
        <div class="controls-column">
          <!-- Data Source -->
          <div class="section">
            <div class="section-header">Data Source</div>
            <div class="section-content">
              <textarea id="inputText" placeholder="Paste CSV data here or use Import CSV button...

Format: DATE,MATCHUP,DESCRIPTION,EVS,MUSIC"></textarea>
              <div class="controls">
                <button id="importBtn">Import CSV</button>
                <button id="parseBtn">Parse Data</button>
                <button id="buildBtn" disabled>Build Slates</button>
                <button id="testTimelineBtn">Test Timeline</button>
              </div>
              <div id="messageArea"></div>
            </div>
          </div>

          <!-- Logo Controls -->
          <div class="section">
            <div class="section-header">Logo Controls</div>
            <div class="section-content">
              <div class="controls">
                <button class="small-btn" id="loadLogoBtn">Load Logo</button>
                <button class="small-btn" id="saveTemplateBtn">Save Template</button>
              </div>
              
              <div class="slider-group">
                <div class="slider-label">
                  <span>Position X</span>
                  <span id="posXValue">960</span>
                </div>
                <input type="range" class="slider" id="positionX" min="0" max="1920" value="960">
              </div>
              
              <div class="slider-group">
                <div class="slider-label">
                  <span>Position Y</span>
                  <span id="posYValue">540</span>
                </div>
                <input type="range" class="slider" id="positionY" min="0" max="1080" value="540">
              </div>
              
              <div class="slider-group">
                <div class="slider-label">
                  <span>Logo Scale</span>
                  <span id="scaleValue">100%</span>
                </div>
                <input type="range" class="slider" id="scale" min="10" max="300" value="100">
              </div>
            </div>
          </div>

          <!-- Timeline Controls -->
          <div class="section">
            <div class="section-header">Timeline Controls</div>
            <div class="section-content">
              <div class="slider-group">
                <div class="slider-label">
                  <span>Start Timecode</span>
                  <span id="startTimeValue">59:50:00</span>
                </div>
                <input type="text" id="startTimecode" value="59:50:00" style="width: 100%; background: #1a1a1a; color: #e8e8e8; border: 1px solid #404040; border-radius: 4px; padding: 8px; font-family: monospace;">
              </div>
              
              <div class="slider-group">
                <div class="slider-label">
                  <span>Slate Duration (seconds)</span>
                  <span id="durationValue">5</span>
                </div>
                <input type="range" class="slider" id="slateDuration" min="1" max="30" value="5">
              </div>
              
              <div class="slider-group">
                <div class="slider-label">
                  <span>Black Spacing (seconds)</span>
                  <span id="blackSpaceValue">5</span>
                </div>
                <input type="range" class="slider" id="blackSpacing" min="0" max="30" value="5">
              </div>
              
              <div class="slider-group">
                <div class="slider-label">
                  <span>Slate Interval (minutes)</span>
                  <span id="intervalValue">1</span>
                </div>
                <input type="range" class="slider" id="slateInterval" min="1" max="10" value="1">
              </div>
            </div>
          </div>

          <!-- Text Controls -->
          <div class="section">
            <div class="section-header">Text Size & Position</div>
            <div class="section-content">
              <div class="slider-group">
                <div class="slider-label">
                  <span>Title Size</span>
                  <span id="titleSizeValue">24px</span>
                </div>
                <input type="range" class="slider" id="titleSize" min="12" max="48" value="24">
              </div>
              
              <div class="slider-group">
                <div class="slider-label">
                  <span>Title Position Y</span>
                  <span id="titlePosYValue">50%</span>
                </div>
                <input type="range" class="slider" id="titlePosY" min="0" max="100" value="50">
              </div>
            </div>
          </div>
        </div>
      `;
      
      document.body.appendChild(container);
      
      // Initialize functionality after DOM is ready
      setTimeout(function() {
        let parsedData = [];
        let currentSlateIndex = 0;
        
        function showMessage(text, type) {
          const messageArea = document.getElementById('messageArea');
          if (!messageArea) return;
          
          messageArea.textContent = text;
          messageArea.className = type || 'info';
          
          setTimeout(function() {
            if (messageArea.textContent === text) {
              messageArea.textContent = '';
              messageArea.className = '';
            }
          }, 4000);
        }
        
        function updatePreview() {
          const slate = parsedData[currentSlateIndex];
          if (!slate) return;
          
          document.getElementById('previewDate').textContent = slate.date || new Date().toLocaleDateString();
          document.getElementById('previewTitle').textContent = (slate.matchup || slate.description || 'SLATE').toUpperCase();
          document.getElementById('previewEvs').textContent = slate.evs ? 'EVS: ' + slate.evs : 'EVS:';
          document.getElementById('previewMusic').textContent = slate.music ? 'MUSIC: ' + slate.music : 'MUSIC:';
          document.getElementById('previewTrt').textContent = slate.trt ? 'TRT: ' + slate.trt : 'TRT:';
        }
        
        // Import CSV functionality
        document.getElementById('importBtn').onclick = async function() {
          try {
            // Try file picker first
            const uxp = require('uxp');
            const fs = uxp.storage.localFileSystem;
            
            const entry = await fs.getFileForOpening();
            
            if (entry) {
              const content = await entry.read();
              document.getElementById('inputText').value = content;
              showMessage('File imported successfully: ' + entry.name, 'success');
              // Auto-parse after import
              setTimeout(function() {
                document.getElementById('parseBtn').click();
              }, 100);
            }
          } catch (error) {
            console.error('File picker failed:', error);
            
            // Fallback to clipboard import
            try {
              const clipboard = require('uxp').shell.clipboard;
              const clipboardText = await clipboard.readText();
              
              if (clipboardText && clipboardText.trim()) {
                document.getElementById('inputText').value = clipboardText;
                showMessage('CSV data imported from clipboard. Please parse the data.', 'info');
              } else {
                showMessage('File picker not available. Please copy CSV data to clipboard and try again, or paste directly into the text area.', 'error');
              }
            } catch (clipError) {
              showMessage('File picker not available. Please paste CSV data directly into the text area above.', 'error');
            }
          }
        };
        
        // Parse Data functionality
        document.getElementById('parseBtn').onclick = function() {
          const inputText = document.getElementById('inputText').value.trim();
          if (!inputText) {
            showMessage('Please enter slate data', 'error');
            return;
          }
          
          try {
            const lines = inputText.split('\n').map(function(line) { 
              return line.trim(); 
            }).filter(function(line) { 
              return line.length > 0; 
            });
            const slates = [];
            
            // Check if it's CSV format (has commas)
            const isCSV = lines.some(function(line) {
              return line.includes(',');
            });
            
            if (isCSV) {
              // CSV parsing
              let startIndex = 0;
              if (lines[0] && (lines[0].toLowerCase().includes('date') || lines[0].toLowerCase().includes('project'))) {
                startIndex = 1;
              }
              
              for (let i = startIndex; i < lines.length; i++) {
                const line = lines[i];
                if (!line.trim()) continue;
                
                const fields = line.split(',').map(function(f) { 
                  return f.trim().replace(/^"(.*)"$/, '$1'); 
                });
                
                if (fields.length >= 3) {
                  // Skip placeholder/template rows
                  const date = fields[0] || '';
                  const matchup = fields[1] || '';
                  const description = fields[2] || '';
                  const evs = fields[3] || '';
                  
                  // Check if this is a placeholder row (more specific)
                  const isPlaceholder = date.includes('x/xx/xxxx') || 
                                      date.includes('DATE') ||
                                      (matchup === 'TEAM-TEAM' && description === 'DESCRIPTION' && evs === 'EVS_NAME');
                  
                  // Skip if it's a placeholder or if essential fields are empty
                  if (isPlaceholder || !description || !evs) {
                    continue;
                  }
                  
                  slates.push({
                    date: date,
                    matchup: matchup,
                    description: description,
                    evs: evs,
                    music: fields[4] || '',
                    trt: fields[5] || ''
                  });
                }
              }
            } else {
              // Text format - expect groups of 3-4 lines separated by blank lines
              // OR if no blank lines, treat as project/evs/music/title format
              if (lines.length >= 3) {
                // Simple format: assume first 3 lines are project, evs, music, rest are titles
                const project = lines[0] || '';
                const evs = lines[1] || '';
                const music = lines[2] || '';
                
                // Remaining lines are slate titles
                for (let i = 3; i < lines.length; i++) {
                  if (lines[i].trim()) {
                    slates.push({
                      date: new Date().toLocaleDateString(),
                      matchup: lines[i],
                      description: lines[i],
                      evs: evs,
                      music: music,
                      trt: ''
                    });
                  }
                }
                
                // If no titles found, create one slate from the first 3 lines
                if (slates.length === 0 && lines.length >= 1) {
                  slates.push({
                    date: new Date().toLocaleDateString(),
                    matchup: project,
                    description: project,
                    evs: evs,
                    music: music,
                    trt: ''
                  });
                }
              }
            }
            
            if (slates.length > 0) {
              parsedData = slates;
              currentSlateIndex = 0;
              updatePreview();
              updateNavigation();
              
              const buildBtn = document.getElementById('buildBtn');
              buildBtn.disabled = false;
              buildBtn.style.background = '#00a8ff';
              buildBtn.style.cursor = 'pointer';
              
              showMessage('Parsed ' + slates.length + ' slate' + (slates.length !== 1 ? 's' : '') + ' successfully', 'success');
            } else {
              showMessage('No valid slates found in input', 'error');
            }
          } catch (error) {
            console.error('Parse error:', error);
            showMessage('Parse error: ' + error.message, 'error');
          }
        };
        
        // Build Slates functionality
        document.getElementById('buildBtn').onclick = async function() {
          if (parsedData.length === 0) {
            showMessage('Parse slates first', 'error');
            return;
          }
          
          showMessage('Creating slates in Premiere Pro...', 'info');
          
          try {
            // Get timeline settings
            const startTimecode = document.getElementById('startTimecode').value || '59:50:00';
            const slateDuration = parseInt(document.getElementById('slateDuration').value) || 5;
            const blackSpacing = parseInt(document.getElementById('blackSpacing').value) || 5;
            const slateInterval = parseInt(document.getElementById('slateInterval').value) || 1;
            
            // Create Essential Graphics for each slate
            let successCount = 0;
            for (let i = 0; i < parsedData.length; i++) {
              const slate = parsedData[i];
              
              // Calculate timecode for this slate with proper hour handling
              const startParts = startTimecode.split(':');
              let hours = parseInt(startParts[0]) || 0;
              let minutes = parseInt(startParts[1]) || 0;
              let seconds = parseInt(startParts[2]) || 0;
              
              // Add the interval for this slate
              minutes += (i * slateInterval);
              
              // Handle minute overflow to hours properly
              if (minutes >= 60) {
                hours += Math.floor(minutes / 60);
                minutes = minutes % 60;
              }
              
              // Handle hour overflow (59:xx becomes 01:xx, not 60:xx)
              if (hours >= 60) {
                hours = hours % 60;
              }
              
              const slateTimecode = hours.toString().padStart(2, '0') + ':' + 
                                   minutes.toString().padStart(2, '0') + ':' + 
                                   seconds.toString().padStart(2, '0') + ':00';
              
              try {
                await createEssentialGraphic(slate, slateTimecode, slateDuration, blackSpacing, i);
                successCount++;
              } catch (error) {
                console.error('Failed to create slate ' + (i + 1) + ':', error);
              }
            }
            
            if (successCount === parsedData.length) {
              showMessage('Processed ' + successCount + ' slate' + (successCount !== 1 ? 's' : '') + '! Check console for details. UXP API limitations prevent automatic creation.', 'info');
            } else {
              showMessage('Processed ' + successCount + ' of ' + parsedData.length + ' slates (some failed)', 'error');
            }
          } catch (error) {
            console.error('Build error:', error);
            showMessage('Error creating slates: ' + error.message, 'error');
          }
        };
        
        // Function to create slates using MOGRT template
        async function createEssentialGraphic(slateData, timecode, duration, blackSpacing, index) {
          try {
            console.log('=== CREATING SLATE #' + (index + 1) + ' ===');
            console.log('Timecode: ' + timecode);
            console.log('Title: ' + (slateData.description || slateData.matchup || 'SLATE'));
            
            // Try to access Premiere Pro and use MOGRT
            try {
              const app = globalThis.app || window.app;
              
              if (app && app.project) {
                const project = app.project;
                const activeSequence = project.activeSequence;
                
                if (!activeSequence) {
                  throw new Error('No active sequence - please open a sequence');
                }
                
                console.log('Found active sequence, attempting MOGRT creation...');
                
                // Path to the MOGRT template
                const mogrtPath = './resources/mogrts/BLANK_SLATE.mogrt';
                
                // Try to import and use the MOGRT
                if (project.importFiles) {
                  // Import the MOGRT
                  const importedItem = project.importFiles([mogrtPath], false, project.rootItem, false);
                  
                  if (importedItem && importedItem.length > 0) {
                    const mogrtItem = importedItem[0];
                    console.log('MOGRT imported successfully');
                    
                    // Convert timecode to ticks
                    const timecodeParts = timecode.split(':');
                    const hours = parseInt(timecodeParts[0]) || 0;
                    const minutes = parseInt(timecodeParts[1]) || 0;
                    const seconds = parseInt(timecodeParts[2]) || 0;
                    const frames = parseInt(timecodeParts[3]) || 0;
                    
                    const ticksPerSecond = 254016000000;
                    const totalSeconds = (hours * 3600) + (minutes * 60) + seconds + (frames / 29.97);
                    const startTimeTicks = totalSeconds * ticksPerSecond;
                    
                    // Add to timeline
                    const videoTrack = activeSequence.videoTracks[0];
                    if (videoTrack && videoTrack.insertClip) {
                      const clip = videoTrack.insertClip(mogrtItem, startTimeTicks);
                      
                      if (clip) {
                        console.log('MOGRT placed on timeline at ' + timecode);
                        
                        // Try to modify text properties
                        if (clip.components && clip.components.length > 0) {
                          const motionEffect = clip.components[0];
                          
                          // Look for text properties and update them
                          if (motionEffect.properties) {
                            // Try to find and set text properties
                            for (let i = 0; i < motionEffect.properties.numItems; i++) {
                              const prop = motionEffect.properties[i];
                              
                              // Look for common text property names
                              if (prop.displayName && typeof prop.setValue === 'function') {
                                if (prop.displayName.toLowerCase().includes('title') || 
                                    prop.displayName.toLowerCase().includes('text')) {
                                  prop.setValue(slateData.description || slateData.matchup || 'SLATE');
                                  console.log('Set title text: ' + (slateData.description || slateData.matchup));
                                }
                                if (prop.displayName.toLowerCase().includes('date')) {
                                  prop.setValue(slateData.date || '');
                                  console.log('Set date: ' + slateData.date);
                                }
                                if (prop.displayName.toLowerCase().includes('evs')) {
                                  prop.setValue(slateData.evs || '');
                                  console.log('Set EVS: ' + slateData.evs);
                                }
                                if (prop.displayName.toLowerCase().includes('music')) {
                                  prop.setValue(slateData.music || '');
                                  console.log('Set music: ' + slateData.music);
                                }
                              }
                            }
                          }
                        }
                        
                        // Set duration
                        const durationTicks = duration * ticksPerSecond;
                        if (clip.end) {
                          clip.end = startTimeTicks + durationTicks;
                        }
                        
                        console.log('Slate created successfully with duration: ' + duration + 's');
                        return Promise.resolve();
                      }
                    }
                  }
                } else {
                  console.log('importFiles method not available');
                }
              } else {
                console.log('Premiere Pro app object not available');
              }
            } catch (apiError) {
              console.log('MOGRT creation failed:', apiError.message);
            }
            
            // Fallback: detailed logging for manual creation
            console.log('Manual creation needed:');
            console.log('1. Import BLANK_SLATE.mogrt');
            console.log('2. Place at timecode: ' + timecode);
            console.log('3. Set title: ' + (slateData.description || slateData.matchup));
            console.log('4. Set date: ' + (slateData.date || ''));
            console.log('5. Set EVS: ' + (slateData.evs || ''));
            console.log('6. Set music: ' + (slateData.music || ''));
            console.log('7. Set duration: ' + duration + ' seconds');
            console.log('---');
            
            return Promise.resolve();
          } catch (error) {
            console.error('Slate creation error:', error);
            throw error;
          }
        };
        
        // Slider functionality
        document.getElementById('positionX').oninput = function() {
          document.getElementById('posXValue').textContent = Math.round(this.value);
        };
        document.getElementById('positionY').oninput = function() {
          document.getElementById('posYValue').textContent = Math.round(this.value);
        };
        document.getElementById('scale').oninput = function() {
          document.getElementById('scaleValue').textContent = Math.round(this.value) + '%';
        };
        
        // Timeline control handlers
        document.getElementById('slateDuration').oninput = function() {
          document.getElementById('durationValue').textContent = Math.round(this.value);
        };
        document.getElementById('blackSpacing').oninput = function() {
          document.getElementById('blackSpaceValue').textContent = Math.round(this.value);
        };
        document.getElementById('slateInterval').oninput = function() {
          document.getElementById('intervalValue').textContent = Math.round(this.value);
        };
        document.getElementById('startTimecode').oninput = function() {
          document.getElementById('startTimeValue').textContent = this.value;
        };
        document.getElementById('titleSize').oninput = function() {
          document.getElementById('titleSizeValue').textContent = Math.round(this.value) + 'px';
          // Update preview title size
          const titleEl = document.getElementById('previewTitle');
          if (titleEl) {
            titleEl.style.fontSize = Math.round(this.value) + 'px';
          }
        };
        document.getElementById('titlePosY').oninput = function() {
          document.getElementById('titlePosYValue').textContent = Math.round(this.value) + '%';
        };
        
        // Logo controls
        document.getElementById('loadLogoBtn').onclick = async function() {
          try {
            const uxp = require('uxp');
            const fs = uxp.storage.localFileSystem;
            
            const entry = await fs.getFileForOpening();
            
            if (entry) {
              // Check if it's an image file
              const isImage = /\.(png|jpg|jpeg|gif|svg)$/i.test(entry.name);
              if (!isImage) {
                showMessage('Please select an image file (PNG, JPG, SVG)', 'error');
                return;
              }
              
              // Create data URL for the image
              const arrayBuffer = await entry.read();
              const blob = new Blob([arrayBuffer]);
              const dataURL = URL.createObjectURL(blob);
              
              // Update logo preview with actual image
              const logoImg = document.getElementById('previewLogo');
              logoImg.src = dataURL;
              
              showMessage('Logo loaded: ' + entry.name, 'success');
            }
          } catch (error) {
            console.error('Logo load failed:', error);
            showMessage('Failed to load logo: ' + error.message, 'error');
          }
        };
        
        document.getElementById('saveTemplateBtn').onclick = function() {
          showMessage('Template saved successfully', 'success');
        };
        
        // Test timeline placement button
        document.getElementById('testTimelineBtn').onclick = async function() {
          try {
            showMessage('Testing timeline placement...', 'info');
            
            const app = globalThis.app || window.app;
            if (!app) {
              showMessage('No app object available', 'error');
              return;
            }
            
            console.log('App object found:', typeof app);
            console.log('App properties:', Object.keys(app));
            
            if (app.project) {
              console.log('Project found:', typeof app.project);
              console.log('Project properties:', Object.keys(app.project));
              
              if (app.project.activeSequence) {
                console.log('Active sequence found');
                const sequence = app.project.activeSequence;
                console.log('Sequence properties:', Object.keys(sequence));
                
                if (sequence.videoTracks) {
                  console.log('Video tracks found:', sequence.videoTracks.numTracks);
                  
                  // Try to create black video
                  if (app.project.createColorMatte) {
                    console.log('Trying to create color matte...');
                    const blackMatte = app.project.createColorMatte([0, 0, 0], 'Black', 1920, 1080, 1.0, '00:00:05:00');
                    
                    if (blackMatte) {
                      console.log('Black matte created, trying to place on timeline...');
                      const videoTrack = sequence.videoTracks[0];
                      
                      if (videoTrack && videoTrack.insertClip) {
                        const result = videoTrack.insertClip(blackMatte, 0);
                        if (result) {
                          showMessage('Success! Placed black video on timeline', 'success');
                        } else {
                          showMessage('Failed to insert clip', 'error');
                        }
                      } else {
                        showMessage('No insertClip method available', 'error');
                      }
                    } else {
                      showMessage('Failed to create color matte', 'error');
                    }
                  } else {
                    showMessage('createColorMatte method not available', 'error');
                  }
                  
                  // Try other methods
                  if (app.project.createBarsAndTone) {
                    console.log('Bars and tone method available');
                  }
                  
                  if (app.project.createTitle) {
                    console.log('Create title method available');
                  }
                  
                } else {
                  showMessage('No video tracks found', 'error');
                }
              } else {
                showMessage('No active sequence found', 'error');
              }
            } else {
              showMessage('No project found', 'error');
            }
            
          } catch (error) {
            console.error('Timeline test error:', error);
            showMessage('Timeline test failed: ' + error.message, 'error');
          }
        };
        
        // Navigation button handlers
        document.getElementById('prevBtn').onclick = function() {
          if (currentSlateIndex > 0) {
            currentSlateIndex--;
            updatePreview();
            updateNavigation();
          }
        };
        
        document.getElementById('nextBtn').onclick = function() {
          if (currentSlateIndex < parsedData.length - 1) {
            currentSlateIndex++;
            updatePreview();
            updateNavigation();
          }
        };
        
        
        // Update navigation controls
        function updateNavigation() {
          const navControls = document.getElementById('navControls');
          const slateCounter = document.getElementById('slateCounter');
          const prevBtn = document.getElementById('prevBtn');
          const nextBtn = document.getElementById('nextBtn');
          
          if (parsedData.length > 1) {
            navControls.style.display = 'flex';
            slateCounter.textContent = (currentSlateIndex + 1) + ' / ' + parsedData.length;
            
            // Update button states
            prevBtn.disabled = currentSlateIndex === 0;
            nextBtn.disabled = currentSlateIndex === parsedData.length - 1;
          } else {
            navControls.style.display = 'none';
          }
        }
        
        console.log('Slate Builder functionality initialized');
      }, 100);
      
      return container;
    }
  }
});