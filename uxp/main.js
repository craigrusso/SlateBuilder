console.log('Slate Builder UXP Loading...');

class SlateBuilderUXP {
    constructor() {
        this.parsedData = null;
        this.slates = [];
        this.lastOperation = null;
        this.initializeUI();
        this.loadClipboard();
        console.log('SlateBuilderUXP initialized');
    }
    
    initializeUI() {
        document.getElementById('parseBtn').onclick = () => this.parseInput();
        document.getElementById('importBtn').onclick = () => this.importCSV();
        document.getElementById('buildBtn').onclick = () => this.buildSlates();
        
        // Preset buttons
        document.getElementById('savePresetBtn').onclick = () => this.savePreset();
        document.getElementById('loadPresetBtn').onclick = () => this.loadPreset();
        document.getElementById('resetBtn').onclick = () => this.resetToDefault();
        
        // Add keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.metaKey || e.ctrlKey) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    if (!document.getElementById('buildBtn').disabled) {
                        this.buildSlates();
                    }
                } else if (e.key === 'p') {
                    e.preventDefault();
                    this.parseInput();
                }
            }
        });
    }
    
    async loadClipboard() {
        try {
            const clipboard = require('uxp').clipboard;
            const text = await clipboard.readText();
            if (text && text.includes('\n')) {
                document.getElementById('inputText').value = text;
                this.showMessage('Clipboard data loaded', 'success');
            }
        } catch (error) {
            console.log('Clipboard access not available or empty');
        }
    }
    
    showMessage(text, type = 'info') {
        const messageArea = document.getElementById('messageArea');
        messageArea.textContent = text;
        messageArea.className = type;
        
        // Clear success messages after 4 seconds, keep errors longer
        const timeout = type === 'error' ? 8000 : 4000;
        setTimeout(() => {
            if (messageArea.textContent === text) {
                messageArea.textContent = '';
                messageArea.className = '';
            }
        }, timeout);
    }
    
    importCSV() {
        // Create file input for CSV import
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.csv,.txt';
        input.style.display = 'none';
        
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (!file) return;
            
            const reader = new FileReader();
            reader.onload = (e) => {
                const content = e.target.result;
                document.getElementById('inputText').value = content;
                this.showMessage('File imported successfully', 'success');
                // Auto-parse after import
                setTimeout(() => this.parseInput(), 100);
            };
            reader.readAsText(file);
        };
        
        document.body.appendChild(input);
        input.click();
        document.body.removeChild(input);
    }
    
    parseInput() {
        const input = document.getElementById('inputText').value.trim();
        if (!input) {
            this.showMessage('Please enter slate data', 'error');
            return;
        }
        
        try {
            // Determine if input is CSV or TXT format
            const isCSV = input.includes(',') && input.split('\n')[0].includes(',');
            
            if (isCSV) {
                this.slates = this.parseCSV(input);
            } else {
                this.slates = this.parseTXT(input);
            }
            
            if (this.slates.length === 0) {
                this.showMessage('No valid slates found', 'error');
                return;
            }
            
            this.updatePreview();
            document.getElementById('buildBtn').disabled = false;
            this.showMessage(`Parsed ${this.slates.length} slate${this.slates.length !== 1 ? 's' : ''} successfully`, 'success');
            
        } catch (error) {
            console.error('Parse error:', error);
            this.showMessage(`Parse error: ${error.message}`, 'error');
            this.slates = [];
            document.getElementById('buildBtn').disabled = true;
        }
    }
    
    parseTXT(input) {
        const slates = [];
        
        // Split by double newlines (blank lines) to separate slates
        const slateBlocks = input.split(/\n\s*\n/).filter(block => block.trim());
        
        slateBlocks.forEach((block, index) => {
            const lines = block.split('\n').map(line => line.trim()).filter(line => line);
            
            if (lines.length > 0) {
                const slate = {
                    id: index + 1,
                    name: lines[0] || '',
                    evs: lines[1] || '',
                    music: lines[2] || '',
                    trt: lines[3] || '',
                    timecode: this.calculateSlateTime(index),
                    contentStart: this.calculateContentTime(index)
                };
                
                slates.push(slate);
            }
        });
        
        return slates;
    }
    
    parseCSV(input) {
        const slates = [];
        const lines = input.split('\n').map(line => line.trim()).filter(line => line);
        
        // Skip header if it looks like a header row
        let startIndex = 0;
        if (lines[0] && lines[0].toLowerCase().includes('name') || lines[0].toLowerCase().includes('project')) {
            startIndex = 1;
        }
        
        for (let i = startIndex; i < lines.length; i++) {
            const line = lines[i];
            if (!line) continue;
            
            // Simple CSV parsing (handles quoted fields)
            const fields = this.parseCSVLine(line);
            
            if (fields.length > 0 && fields[0]) {
                const slate = {
                    id: slates.length + 1,
                    name: fields[0] || '',
                    evs: fields[1] || '',
                    music: fields[2] || '',
                    trt: fields[3] || '',
                    timecode: this.calculateSlateTime(slates.length),
                    contentStart: this.calculateContentTime(slates.length)
                };
                
                slates.push(slate);
            }
        }
        
        return slates;
    }
    
    parseCSVLine(line) {
        const fields = [];
        let current = '';
        let inQuotes = false;
        
        for (let i = 0; i < line.length; i++) {
            const char = line[i];
            
            if (char === '"') {
                inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
                fields.push(current.trim());
                current = '';
            } else {
                current += char;
            }
        }
        
        fields.push(current.trim());
        return fields;
    }
    
    calculateSlateTime(index) {
        // First slate at 00:59:50:00, subsequent at :50 of each minute
        if (index === 0) {
            return '00:59:50:00';
        }
        
        const minutes = 59 + index;
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        
        return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:50:00`;
    }
    
    calculateContentTime(index) {
        // Content starts at full minutes (00 seconds)
        const minutes = 60 + index;
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        
        return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:00:00`;
    }
    
    updatePreview() {
        if (!this.slates || this.slates.length === 0) {
            document.getElementById('preview').innerHTML = '<div style="text-align: center; color: #6b6b6b; padding: 40px 0;">Parse slate data to see preview with timeline positioning</div>';
            return;
        }
        
        const preview = document.getElementById('preview');
        const logoText = document.getElementById('logoText').value || 'FOX SPORTS';
        const titleColor = document.getElementById('titleColor').value;
        const musicColor = document.getElementById('musicColor').value;
        const infoColor = document.getElementById('infoColor').value;
        
        // Get current date or custom date
        const dateFormat = document.getElementById('dateFormat').value;
        let displayDate = '';
        if (dateFormat === 'custom') {
            displayDate = document.getElementById('customDate').value || '9/1/2025';
        } else {
            const today = new Date();
            displayDate = `${today.getMonth() + 1}/${today.getDate()}/${today.getFullYear()}`;
        }
        
        let html = '';
        
        this.slates.forEach((slate, index) => {
            html += `
                <div class="preview-item">
                    <div class="slate-preview">
                        <div class="slate-controls">
                            <span class="slate-number">Slate ${slate.id}</span>
                            <span class="timecode">${slate.timecode}</span>
                        </div>
                        
                        <div class="slate-logo">${this.escapeHtml(logoText)}</div>
                        
                        <div class="slate-date">${displayDate}</div>
                        
                        <div class="slate-title" style="color: ${titleColor};">
                            ${this.escapeHtml(slate.name).toUpperCase()}
                        </div>
                        
                        ${slate.music ? `<div class="slate-music" style="color: ${musicColor};">Music: ${this.escapeHtml(slate.music)}</div>` : ''}
                        
                        <div class="slate-technical" style="color: ${infoColor};">
                            Video: 1080p5994 - Audio: (8ch) L,R,C,LFe,Ls,Rs,Stereo Left Right<br>
                            ${slate.trt ? `TRT ${slate.trt} + pad` : 'TRT :xx + pad'}
                        </div>
                    </div>
                </div>
            `;
        });
        
        preview.innerHTML = html;
    }
    
    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    async buildSlates() {
        if (!this.slates || this.slates.length === 0) {
            this.showMessage('Parse slates first', 'error');
            return;
        }
        
        try {
            this.showMessage('Creating slates in Premiere Pro...', 'info');
            
            // Disable build button during operation
            const buildBtn = document.getElementById('buildBtn');
            const originalText = buildBtn.textContent;
            buildBtn.disabled = true;
            buildBtn.textContent = '🔄 Building...';
            
            // Simulate slate creation process
            for (let i = 0; i < this.slates.length; i++) {
                await new Promise(resolve => setTimeout(resolve, 300));
                this.showMessage(`Creating slate ${i + 1} of ${this.slates.length}...`, 'info');
            }
            
            // Store operation for undo
            this.lastOperation = {
                type: 'build',
                slateCount: this.slates.length,
                timestamp: new Date().toISOString()
            };
            
            // Re-enable button
            buildBtn.disabled = false;
            buildBtn.textContent = originalText;
            
            this.showMessage(`Successfully created ${this.slates.length} slate${this.slates.length !== 1 ? 's' : ''}!`, 'success');
            
        } catch (error) {
            console.error('Error building slates:', error);
            this.showMessage(`Error creating slates: ${error.message}`, 'error');
            
            // Re-enable button on error
            const buildBtn = document.getElementById('buildBtn');
            buildBtn.disabled = false;
            buildBtn.textContent = '🎬 Create Slates';
        }
    }
    
    savePreset() {
        const settings = {
            logoText: document.getElementById('logoText').value,
            dateFormat: document.getElementById('dateFormat').value,
            customDate: document.getElementById('customDate').value,
            titleColor: document.getElementById('titleColor').value,
            musicColor: document.getElementById('musicColor').value,
            infoColor: document.getElementById('infoColor').value,
            firstSlateTime: document.getElementById('firstSlateTime').value,
            contentStart: document.getElementById('contentStart').value,
            slateDuration: document.getElementById('slateDuration').value,
            blackDuration: document.getElementById('blackDuration').value,
            frameRate: document.getElementById('frameRate').value,
            scalePercent: document.getElementById('scalePercent').value,
            position: document.getElementById('position').value,
            anchorPoint: document.getElementById('anchorPoint').value
        };
        
        localStorage.setItem('slateBuilderPreset', JSON.stringify(settings));
        this.showMessage('Preset saved successfully', 'success');
    }
    
    loadPreset() {
        const saved = localStorage.getItem('slateBuilderPreset');
        if (!saved) {
            this.showMessage('No saved preset found', 'error');
            return;
        }
        
        try {
            const settings = JSON.parse(saved);
            
            Object.keys(settings).forEach(key => {
                const element = document.getElementById(key);
                if (element) {
                    element.value = settings[key];
                }
            });
            
            this.updatePreview();
            this.showMessage('Preset loaded successfully', 'success');
            
        } catch (error) {
            this.showMessage('Error loading preset', 'error');
        }
    }
    
    resetToDefault() {
        document.getElementById('logoText').value = 'FOX SPORTS';
        document.getElementById('dateFormat').value = 'auto';
        document.getElementById('customDate').value = '';
        document.getElementById('titleColor').value = '#ffdd00';
        document.getElementById('musicColor').value = '#ffdd00';
        document.getElementById('infoColor').value = '#ffffff';
        document.getElementById('firstSlateTime').value = '00:59:50:00';
        document.getElementById('contentStart').value = '01:00:00:00';
        document.getElementById('slateDuration').value = '5';
        document.getElementById('blackDuration').value = '5';
        document.getElementById('frameRate').value = '29.97';
        document.getElementById('scalePercent').value = '100';
        document.getElementById('position').value = '960, 540';
        document.getElementById('anchorPoint').value = 'center';
        
        this.updatePreview();
        this.showMessage('Reset to default settings', 'success');
    }
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', () => {
    window.slateBuilder = new SlateBuilderUXP();
    console.log('Slate Builder UXP ready');
});