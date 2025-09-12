// CEP Panel JavaScript for Slate Builder - Full Functionality
class SlateBuilderCEP {
    constructor() {
        this.parsedData = null;
        this.slateSpecs = [];
        this.init();
    }

    init() {
        this.bindEvents();
        this.setupLivePreview();
        this.updateUI();
        console.log('Slate Builder CEP initialized');
    }

    bindEvents() {
        // Input controls
        document.getElementById('pasteBtn').addEventListener('click', () => this.pasteFromClipboard());
        document.getElementById('loadFileBtn').addEventListener('click', () => this.loadFile());
        document.getElementById('clearBtn').addEventListener('click', () => this.clearInput());
        document.getElementById('fileInput').addEventListener('change', (e) => this.handleFileSelect(e));
        document.getElementById('parseBtn').addEventListener('click', () => this.parseInput());
        
        // Build controls
        document.getElementById('buildBtn').addEventListener('click', () => this.buildSlates());
        document.getElementById('undoBtn').addEventListener('click', () => this.undoBuild());
        
        // Settings change handlers
        const settingsElements = [
            'fpsSelect', 'resolutionSelect', 'slateDuration', 'blackDuration',
            'fontFamily', 'projectSize', 'titleSize', 'textColor', 'backgroundColor',
            'projectColor', 'titleColor'
        ];
        
        settingsElements.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                element.addEventListener('change', () => this.updatePreview());
                element.addEventListener('input', () => this.updateTypographyPreview());
            }
        });
    }

    setupLivePreview() {
        // Update typography preview in real-time
        this.updateTypographyPreview();
        
        // Set up periodic updates
        setInterval(() => {
            if (this.parsedData && this.slateSpecs.length > 0) {
                this.updateStats();
            }
        }, 1000);
    }

    async pasteFromClipboard() {
        try {
            this.showMessage('Reading clipboard...', 'info');
            const text = await navigator.clipboard.readText();
            if (text) {
                document.getElementById('inputText').value = text;
                this.showMessage('✅ Pasted from clipboard', 'success');
                setTimeout(() => this.parseInput(), 500);
            } else {
                this.showMessage('Clipboard is empty', 'error');
            }
        } catch (error) {
            this.showMessage('❌ Failed to read clipboard: ' + error.message, 'error');
        }
    }

    loadFile() {
        document.getElementById('fileInput').click();
    }

    clearInput() {
        document.getElementById('inputText').value = '';
        this.parsedData = null;
        this.slateSpecs = [];
        this.updatePreview();
        this.updateUI();
        this.showMessage('Input cleared', 'info');
    }

    handleFileSelect(event) {
        const file = event.target.files[0];
        if (!file) return;

        const fileName = file.name.toLowerCase();
        if (!fileName.endsWith('.txt') && !fileName.endsWith('.csv')) {
            this.showMessage('❌ Please select a .txt or .csv file', 'error');
            return;
        }

        this.showMessage('📖 Reading file: ' + file.name, 'info');

        const reader = new FileReader();
        reader.onload = (e) => {
            const content = e.target.result;
            if (content) {
                document.getElementById('inputText').value = content;
                this.showMessage('✅ File loaded: ' + file.name, 'success');
                setTimeout(() => this.parseInput(), 500);
            }
        };
        
        reader.onerror = () => {
            this.showMessage('❌ Failed to read file', 'error');
        };
        
        reader.readAsText(file, 'utf-8');
    }

    parseInput() {
        try {
            this.showMessage('🔍 Parsing input...', 'info');
            
            const inputText = document.getElementById('inputText').value.trim();
            if (!inputText) {
                this.showMessage('❌ Please enter some text to parse', 'error');
                return;
            }

            // Remove BOM if present
            const cleanText = inputText.charCodeAt(0) === 0xFEFF ? inputText.substring(1) : inputText;
            
            // Determine if CSV or TXT
            const isCSV = this.detectCSV(cleanText);
            
            if (isCSV) {
                this.parsedData = this.parseCSV(cleanText);
            } else {
                this.parsedData = this.parseTXT(cleanText);
            }

            // Validate parsed data
            const validation = this.validateParsedData(this.parsedData);
            if (!validation.valid) {
                throw new Error(validation.errors.join(', '));
            }

            // Plan slate layout
            this.slateSpecs = this.planSlateLayout();
            
            this.updatePreview();
            this.updateUI();
            
            this.showMessage(`✅ Parsed successfully: ${this.slateSpecs.length} slates planned`, 'success');
            
        } catch (error) {
            this.parsedData = null;
            this.slateSpecs = [];
            this.updatePreview();
            this.updateUI();
            this.showMessage('❌ Parse error: ' + error.message, 'error');
        }
    }

    detectCSV(text) {
        const firstLine = text.split('\n')[0];
        const commaCount = (firstLine.match(/,/g) || []).length;
        const semicolonCount = (firstLine.match(/;/g) || []).length;
        return commaCount > 1 || semicolonCount > 1;
    }

    parseTXT(text) {
        const lines = text.split('\n')
            .map(line => line.trim())
            .filter(line => line.length > 0);

        if (lines.length < 3) {
            throw new Error('Need at least Project, EVS, and Music lines (minimum 3 lines)');
        }

        return {
            project: lines[0] || '',
            evs: lines[1] || '',
            music: lines[2] || '',
            titles: lines.slice(3).filter(title => title.length > 0)
        };
    }

    parseCSV(text) {
        const lines = text.split('\n')
            .map(line => line.trim())
            .filter(line => line.length > 0);

        if (lines.length < 3) {
            throw new Error('CSV must have at least 3 rows');
        }

        // Simple CSV parsing (handles basic quoted fields)
        const parseCSVLine = (line) => {
            const result = [];
            let current = '';
            let inQuotes = false;
            
            for (let i = 0; i < line.length; i++) {
                const char = line[i];
                const nextChar = line[i + 1];
                
                if (char === '"') {
                    if (inQuotes && nextChar === '"') {
                        current += '"';
                        i++; // Skip next quote
                    } else {
                        inQuotes = !inQuotes;
                    }
                } else if (char === ',' && !inQuotes) {
                    result.push(current.trim());
                    current = '';
                } else {
                    current += char;
                }
            }
            result.push(current.trim());
            return result;
        };

        const parsedLines = lines.map(line => parseCSVLine(line));
        
        // Check if single column (treat as TXT) or multi-column
        const maxCols = Math.max(...parsedLines.map(row => row.length));
        
        if (maxCols === 1) {
            // Single column, treat as TXT
            const values = parsedLines.map(row => row[0] || '');
            return {
                project: values[0] || '',
                evs: values[1] || '',
                music: values[2] || '',
                titles: values.slice(3).filter(title => title.length > 0)
            };
        } else {
            // Multi-column, use first column for titles
            const values = parsedLines.map(row => row[0] || '');
            return {
                project: values[0] || '',
                evs: values[1] || '',
                music: values[2] || '',
                titles: values.slice(3).filter(title => title.length > 0)
            };
        }
    }

    validateParsedData(data) {
        const errors = [];
        
        if (!data.project || data.project.trim().length === 0) {
            errors.push('Project name is required');
        }
        if (!data.evs || data.evs.trim().length === 0) {
            errors.push('EVS name is required');
        }
        if (!data.music || data.music.trim().length === 0) {
            errors.push('Music cut is required');
        }
        if (!data.titles || data.titles.length === 0) {
            errors.push('At least one slate title is required');
        }

        return {
            valid: errors.length === 0,
            errors: errors
        };
    }

    planSlateLayout() {
        if (!this.parsedData || this.parsedData.titles.length === 0) {
            return [];
        }

        const fpsValue = document.getElementById('fpsSelect').value;
        const fps = parseFloat(fpsValue.replace('df', '').replace('ndf', ''));
        const dropFrame = fpsValue.includes('df');
        const slateDuration = parseFloat(document.getElementById('slateDuration').value);
        const blackDuration = parseFloat(document.getElementById('blackDuration').value);

        return this.parsedData.titles.map((title, index) => {
            const slateStart = this.calculateSlateStartTime(index, fps, dropFrame);
            const contentStart = this.calculateContentStartTime(index, fps, dropFrame);
            
            return {
                index: index + 1,
                title: title,
                timecode: slateStart,
                contentStart: contentStart,
                slateDuration: slateDuration,
                blackDuration: blackDuration,
                fps: fps,
                dropFrame: dropFrame
            };
        });
    }

    calculateSlateStartTime(index, fps, dropFrame) {
        // First slate at 00:59:50:00
        if (index === 0) {
            return '00:59:50:00';
        }
        
        // Subsequent slates at next :50 of each minute
        const baseMinute = 59 + index + 1;
        const hours = Math.floor(baseMinute / 60);
        const minutes = baseMinute % 60;
        
        const separator = dropFrame ? ';' : ':';
        return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:50${separator}00`;
    }

    calculateContentStartTime(index, fps, dropFrame) {
        // Content starts at next full minute after slate
        const baseMinute = 60 + index;
        const hours = Math.floor(baseMinute / 60);
        const minutes = baseMinute % 60;
        
        const separator = dropFrame ? ';' : ':';
        return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00${separator}00`;
    }

    updatePreview() {
        const previewArea = document.getElementById('previewArea');
        const statsArea = document.getElementById('statsArea');
        
        if (!this.parsedData || this.slateSpecs.length === 0) {
            previewArea.innerHTML = `
                <div style="text-align: center; color: #6b6b6b; padding: 60px 20px;">
                    <div style="font-size: 48px; margin-bottom: 16px;">📋</div>
                    <h3 style="margin-bottom: 8px;">Parse input to see slate preview</h3>
                    <p>Paste your slate data above and click Parse to generate the timeline preview</p>
                </div>
            `;
            statsArea.style.display = 'none';
            return;
        }

        let html = `
            <div style="margin-bottom: 20px; padding: 16px; background: linear-gradient(145deg, #252525 0%, #2a2a2a 100%); border-radius: 6px; border: 1px solid #404040;">
                <h4 style="margin-bottom: 12px; color: #0078d4;">📊 Project Overview</h4>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px;">
                    <div><strong>Project:</strong><br><span style="color: #b8b8b8;">${this.escapeHtml(this.parsedData.project)}</span></div>
                    <div><strong>EVS:</strong><br><span style="color: #b8b8b8;">${this.escapeHtml(this.parsedData.evs)}</span></div>
                    <div><strong>Music:</strong><br><span style="color: #b8b8b8;">${this.escapeHtml(this.parsedData.music)}</span></div>
                </div>
            </div>
        `;

        this.slateSpecs.forEach((spec, index) => {
            html += `
                <div class="preview-item">
                    <div class="preview-header">
                        <span class="slate-number">Slate ${spec.index}</span>
                        <span class="timecode">${spec.timecode}</span>
                    </div>
                    <div class="preview-title">${this.escapeHtml(spec.title)}</div>
                    <div class="preview-meta">
                        <span>⏱️ Duration: ${spec.slateDuration}s + ${spec.blackDuration}s black</span>
                        <span>🎬 Content: ${spec.contentStart}</span>
                    </div>
                </div>
            `;
        });

        previewArea.innerHTML = html;
        
        // Update stats
        this.updateStats();
        statsArea.style.display = 'flex';
    }

    updateStats() {
        if (!this.slateSpecs.length) return;

        const totalSlates = this.slateSpecs.length;
        const totalDuration = totalSlates * (this.slateSpecs[0].slateDuration + this.slateSpecs[0].blackDuration);
        const firstContent = this.slateSpecs[0] ? this.slateSpecs[0].contentStart : '01:00:00:00';

        document.getElementById('statSlates').textContent = totalSlates;
        document.getElementById('statDuration').textContent = this.formatDuration(totalDuration);
        document.getElementById('statContent').textContent = firstContent;
    }

    formatDuration(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    updateTypographyPreview() {
        const fontFamily = document.getElementById('fontFamily').value;
        const projectSize = document.getElementById('projectSize').value;
        const titleSize = document.getElementById('titleSize').value;
        const textColor = document.getElementById('textColor').value;
        const backgroundColor = document.getElementById('backgroundColor').value;
        const projectColor = document.getElementById('projectColor').value;
        const titleColor = document.getElementById('titleColor').value;

        const preview = document.getElementById('typographyPreview');
        preview.style.backgroundColor = backgroundColor;

        const projectEl = document.getElementById('previewProject');
        const evsEl = document.getElementById('previewEvs');
        const musicEl = document.getElementById('previewMusic');
        const titleEl = document.getElementById('previewTitle');

        // Update font family for all elements
        [projectEl, evsEl, musicEl, titleEl].forEach(el => {
            el.style.fontFamily = fontFamily;
        });

        // Update specific styling
        projectEl.style.fontSize = (projectSize * 0.18) + 'px';
        projectEl.style.color = projectColor;

        evsEl.style.color = textColor;
        musicEl.style.color = textColor;

        titleEl.style.fontSize = (titleSize * 0.18) + 'px';
        titleEl.style.color = titleColor;
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    updateUI() {
        const buildBtn = document.getElementById('buildBtn');
        buildBtn.disabled = !this.parsedData || this.slateSpecs.length === 0;
    }

    async buildSlates() {
        if (!this.parsedData || this.slateSpecs.length === 0) return;

        const buildBtn = document.getElementById('buildBtn');
        const buildBtnText = document.getElementById('buildBtnText');
        const originalText = buildBtnText.textContent;

        try {
            buildBtn.disabled = true;
            buildBtnText.innerHTML = '<div class="loading"></div>Creating slates...';
            this.showMessage('🎬 Building slates in Premiere Pro...', 'info');

            const settings = this.gatherSettings();
            const result = await this.callExtendScript('buildSlates', {
                parsedData: this.parsedData,
                slateSpecs: this.slateSpecs,
                settings: settings
            });

            if (result.success) {
                this.showMessage(`✅ Success! Created ${result.slatesCreated} slates with ${this.slateSpecs.length * 2} clips total`, 'success');
            } else {
                this.showMessage(`❌ Build failed: ${result.error}`, 'error');
            }

        } catch (error) {
            this.showMessage(`❌ Build failed: ${error.message}`, 'error');
        } finally {
            buildBtn.disabled = false;
            buildBtnText.textContent = originalText;
        }
    }

    async undoBuild() {
        const undoBtn = document.getElementById('undoBtn');
        const originalText = undoBtn.textContent;

        try {
            undoBtn.disabled = true;
            undoBtn.textContent = '⏳ Removing...';
            this.showMessage('↩️ Removing generated slates...', 'info');

            const result = await this.callExtendScript('undoBuild', {});
            
            if (result.success) {
                this.showMessage(`✅ Removed ${result.removedCount} generated items`, 'success');
            } else {
                this.showMessage(`❌ Undo failed: ${result.error}`, 'error');
            }

        } catch (error) {
            this.showMessage(`❌ Undo failed: ${error.message}`, 'error');
        } finally {
            undoBtn.disabled = false;
            undoBtn.textContent = originalText;
        }
    }

    gatherSettings() {
        const fpsValue = document.getElementById('fpsSelect').value;
        const resolution = document.getElementById('resolutionSelect').value;
        const [width, height] = resolution.split('x').map(x => parseInt(x));

        return {
            fps: parseFloat(fpsValue.replace('df', '').replace('ndf', '')),
            dropFrame: fpsValue.includes('df'),
            width: width,
            height: height,
            slateDuration: parseFloat(document.getElementById('slateDuration').value),
            blackDuration: parseFloat(document.getElementById('blackDuration').value),
            fontFamily: document.getElementById('fontFamily').value,
            textColor: document.getElementById('textColor').value,
            backgroundColor: document.getElementById('backgroundColor').value,
            projectColor: document.getElementById('projectColor').value,
            titleColor: document.getElementById('titleColor').value,
            projectSize: parseInt(document.getElementById('projectSize').value),
            titleSize: parseInt(document.getElementById('titleSize').value)
        };
    }

    async callExtendScript(functionName, params) {
        return new Promise((resolve, reject) => {
            if (!window.__adobe_cep__) {
                reject(new Error('CEP not available - make sure you are running in Adobe application'));
                return;
            }

            const script = `
                try {
                    $.evalFile('${this.getExtendScriptPath()}');
                    var result = ${functionName}(${JSON.stringify(params)});
                    JSON.stringify(result);
                } catch (e) {
                    JSON.stringify({ success: false, error: e.message });
                }
            `;

            window.__adobe_cep__.evalScript(script, (result) => {
                try {
                    const parsed = JSON.parse(result);
                    resolve(parsed);
                } catch (e) {
                    reject(new Error(`Failed to parse ExtendScript result: ${e.message}`));
                }
            });
        });
    }

    getExtendScriptPath() {
        if (window.__adobe_cep__) {
            return window.__adobe_cep__.getSystemPath('extension') + '/jsx/ppro.jsx';
        }
        return './jsx/ppro.jsx';
    }

    showMessage(message, type = 'info') {
        const messageArea = document.getElementById('messageArea');
        const buildResult = document.getElementById('buildResult');
        
        const messageHtml = `<div class="message ${type}">${message}</div>`;
        
        // Show in both areas for visibility
        messageArea.innerHTML = messageHtml;
        if (buildResult) {
            buildResult.innerHTML = messageHtml;
        }

        // Auto-hide non-error messages after 5 seconds
        if (type !== 'error') {
            setTimeout(() => {
                if (messageArea.innerHTML === messageHtml) {
                    messageArea.innerHTML = '';
                }
                if (buildResult && buildResult.innerHTML === messageHtml) {
                    buildResult.innerHTML = '';
                }
            }, 5000);
        }
    }
}

// Initialize the panel when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.slateBuilder = new SlateBuilderCEP();
});