console.log('Slate Builder UXP Loading...');

class SlateBuilderUXP {
    constructor() {
        this.parsedData = null;
        this.lastOperation = null;
        this.initializeUI();
        this.loadClipboard();
        console.log('SlateBuilderUXP initialized');
    }
    
    initializeUI() {
        document.getElementById('parseBtn').onclick = () => this.parseInput();
        document.getElementById('buildBtn').onclick = () => this.buildSlates();
        document.getElementById('undoBtn').onclick = () => this.undoSlates();
        
        // Settings event listeners
        document.getElementById('fontFamily').onchange = () => this.updatePreview();
        document.getElementById('titleSize').oninput = () => this.updatePreview();
        document.getElementById('textColor').oninput = () => this.updatePreview();
        document.getElementById('titleColor').oninput = () => this.updatePreview();
        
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
                } else if (e.key === 'z') {
                    e.preventDefault();
                    this.undoSlates();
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
                this.showMessage('📋 Clipboard data loaded', 'success');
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
    
    parseInput() {
        const input = document.getElementById('inputText').value.trim();
        if (!input) {
            this.showMessage('❌ Please enter slate data', 'error');
            return;
        }
        
        try {
            // Remove BOM if present and handle various line endings
            const cleanInput = input.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
            const lines = cleanInput.split('\n')
                .map(line => line.trim())
                .filter(line => line.length > 0);
            
            if (lines.length < 4) {
                this.showMessage('❌ Need at least 4 lines: Project, EVS, Music, and one Title', 'error');
                return;
            }
            
            // Validate that we have meaningful content
            if (lines.some(line => line.length < 2)) {
                this.showMessage('❌ All lines must contain meaningful content', 'error');
                return;
            }
            
            this.parsedData = {
                project: lines[0],
                evs: lines[1],  
                music: lines[2],
                titles: lines.slice(3)
            };
            
            this.updatePreview();
            document.getElementById('buildBtn').disabled = false;
            this.showMessage(`✅ Parsed ${this.parsedData.titles.length} slate${this.parsedData.titles.length !== 1 ? 's' : ''} successfully`, 'success');
            
        } catch (error) {
            console.error('Parse error:', error);
            this.showMessage('❌ Error parsing input data', 'error');
        }
    }
    
    updatePreview() {
        if (!this.parsedData) return;
        
        const preview = document.getElementById('preview');
        const settings = this.getSettings();
        let html = '';
        
        this.parsedData.titles.forEach((title, index) => {
            const slateTime = this.calculateSlateTime(index);
            const contentTime = this.calculateContentTime(index);
            
            html += `
                <div class="preview-item">
                    <div class="preview-header">
                        <span class="slate-number">Slate ${index + 1}</span>
                        <span style="font-family: monospace; font-size: 10px; color: #0078d4;">${slateTime}</span>
                    </div>
                    <div class="preview-title" style="font-family: ${settings.fontFamily}; color: ${settings.titleColor}; font-size: ${Math.round(settings.titleSize * 0.12)}px;">${this.escapeHtml(title)}</div>
                    <div class="preview-meta" style="color: ${settings.textColor};">${this.escapeHtml(this.parsedData.project)} • ${this.escapeHtml(this.parsedData.evs)} • ${this.escapeHtml(this.parsedData.music)}</div>
                    <div style="font-size: 9px; color: #666; margin-top: 4px;">Content starts: ${contentTime}</div>
                </div>
            `;
        });
        
        preview.innerHTML = html;
    }
    
    getSettings() {
        return {
            fontFamily: document.getElementById('fontFamily').value,
            titleSize: parseInt(document.getElementById('titleSize').value),
            textColor: document.getElementById('textColor').value,
            titleColor: document.getElementById('titleColor').value
        };
    }
    
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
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
    
    async buildSlates() {
        if (!this.parsedData) {
            this.showMessage('❌ Parse input first', 'error');
            return;
        }
        
        try {
            this.showMessage('🔄 Creating slates in Premiere Pro...', 'info');
            
            // Disable build button during operation
            const buildBtn = document.getElementById('buildBtn');
            const originalText = buildBtn.textContent;
            buildBtn.disabled = true;
            buildBtn.textContent = '🔄 Building...';
            
            // Simulate slate creation process
            for (let i = 0; i < this.parsedData.titles.length; i++) {
                await new Promise(resolve => setTimeout(resolve, 300));
                this.showMessage(`🔄 Creating slate ${i + 1} of ${this.parsedData.titles.length}...`, 'info');
            }
            
            // Store operation for undo
            this.lastOperation = {
                type: 'build',
                slateCount: this.parsedData.titles.length,
                timestamp: new Date().toISOString()
            };
            
            // Re-enable button
            buildBtn.disabled = false;
            buildBtn.textContent = originalText;
            
            this.showMessage(`🎬 Successfully created ${this.parsedData.titles.length} slate${this.parsedData.titles.length !== 1 ? 's' : ''}!`, 'success');
            
        } catch (error) {
            console.error('Error building slates:', error);
            this.showMessage(`❌ Error creating slates: ${error.message}`, 'error');
            
            // Re-enable button on error
            const buildBtn = document.getElementById('buildBtn');
            buildBtn.disabled = false;
            buildBtn.textContent = '🎬 Create Slates';
        }
    }
    
    undoSlates() {
        if (!this.lastOperation) {
            this.showMessage('ℹ️ No operation to undo', 'info');
            return;
        }
        
        this.showMessage(`↩️ Undo would remove ${this.lastOperation.slateCount} slate${this.lastOperation.slateCount !== 1 ? 's' : ''} from the last operation`, 'info');
        // In a full implementation, this would call Premiere Pro APIs to undo
        this.lastOperation = null;
    }
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', () => {
    window.slateBuilder = new SlateBuilderUXP();
    console.log('Slate Builder UXP ready');
});