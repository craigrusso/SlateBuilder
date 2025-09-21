/**
 * Slate Builder CEP Panel - Standalone Browser Version
 * All modules inlined for CEP compatibility (no require() support)
 */

console.log('Slate Builder CEP Loading...');

// === CSV SERVICE ===
const csvService = {
    parseCSVLine(line) {
        const result = [];
        let current = '';
        let inQuotes = false;
        let i = 0;
        
        while (i < line.length) {
            const char = line[i];
            const nextChar = line[i + 1];
            
            if (char === '"') {
                if (inQuotes && nextChar === '"') {
                    current += '"';
                    i += 2;
                    continue;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (char === ',' && !inQuotes) {
                result.push(current.trim());
                current = '';
            } else {
                current += char;
            }
            i++;
        }
        
        result.push(current.trim());
        return result;
    },

    stripBOM(content) {
        return content.replace(/^\uFEFF/, '');
    },

    isPlaceholderRow(desc, date, evs) {
        const placeholderPatterns = [
            /^(example|sample|test|placeholder)/i,
            /^(title|description|matchup)/i,
            /^(\s*-\s*|\s*\.\.\.\s*)$/
        ];
        
        return placeholderPatterns.some(pattern => 
            pattern.test(desc) || pattern.test(date) || pattern.test(evs)
        );
    },

    parseCSVData(content) {
        const cleanContent = this.stripBOM(content);
        const lines = cleanContent
            .split(/\r?\n/)
            .map(line => line.trim())
            .filter(line => line.length > 0);
            
        if (lines.length < 1) {
            throw new Error('CSV cannot be empty');
        }
        
        const parsedLines = lines.map(line => this.parseCSVLine(line));
        
        const firstLine = parsedLines[0];
        const hasHeader = firstLine.some(cell => 
            cell.toUpperCase().includes('DATE') || 
            cell.toUpperCase().includes('DESCRIPTION') || 
            cell.toUpperCase().includes('MATCHUP')
        );
        
        let dataLines, headerIndexes;
        
        if (hasHeader) {
            const header = firstLine.map(h => h.toUpperCase());
            headerIndexes = {
                DATE: header.indexOf('DATE'),
                DESC: Math.max(header.indexOf('DESCRIPTION'), header.indexOf('MATCHUP')),
                EVS: header.indexOf('EVS'), 
                MUSIC: header.indexOf('MUSIC')
            };
            dataLines = parsedLines.slice(1);
        } else {
            headerIndexes = { DATE: 0, DESC: 2, EVS: 3, MUSIC: 4 };
            dataLines = parsedLines;
        }
        
        const titles = [];
        dataLines.forEach((row, index) => {
            const desc = headerIndexes.DESC >= 0 ? (row[headerIndexes.DESC] || '') : (row[0] || '');
            const date = headerIndexes.DATE >= 0 ? (row[headerIndexes.DATE] || '') : '';
            const evs = headerIndexes.EVS >= 0 ? (row[headerIndexes.EVS] || '') : '';
            const music = headerIndexes.MUSIC >= 0 ? (row[headerIndexes.MUSIC] || '') : '';
            
            if (this.isPlaceholderRow(desc, date, evs)) {
                return;
            }
            
            if (desc.trim()) {
                titles.push({
                    title: desc.trim(),
                    date: date.trim(),
                    evs: evs.trim(),
                    music: music.trim()
                });
            }
        });
        
        return {
            project: '',
            evs: '',
            music: '',
            titles: titles,
            hasDetailedData: true
        };
    }
};

// === UI SERVICE ===
const ui = {
    showMessage(message, type = 'info') {
        console.log(`[${type.toUpperCase()}] ${message}`);
        
        let messageContainer = document.getElementById('messageContainer');
        if (!messageContainer) {
            messageContainer = document.createElement('div');
            messageContainer.id = 'messageContainer';
            messageContainer.style.cssText = `
                position: fixed;
                top: 10px;
                right: 10px;
                z-index: 10000;
                max-width: 300px;
            `;
            document.body.appendChild(messageContainer);
        }
        
        const messageEl = document.createElement('div');
        messageEl.className = `message message-${type}`;
        messageEl.textContent = message;
        messageEl.style.cssText = `
            background: ${this.getMessageColor(type)};
            color: white;
            padding: 10px 15px;
            margin-bottom: 5px;
            border-radius: 4px;
            animation: slideIn 0.3s ease-in-out;
        `;
        
        messageContainer.appendChild(messageEl);
        
        const delay = type === 'error' ? 5000 : 3000;
        setTimeout(() => {
            if (messageEl.parentNode) {
                messageEl.style.animation = 'slideOut 0.3s ease-in-out';
                setTimeout(() => messageEl.remove(), 300);
            }
        }, delay);
    },

    getMessageColor(type) {
        const colors = {
            info: '#007acc',
            success: '#28a745',
            error: '#dc3545',
            warning: '#ffc107'
        };
        return colors[type] || colors.info;
    },

    setBuildButtonEnabled(buttonId, enabled) {
        const button = document.getElementById(buttonId);
        if (button) {
            button.disabled = !enabled;
            button.style.opacity = enabled ? '1' : '0.6';
            button.style.cursor = enabled ? 'pointer' : 'not-allowed';
        }
    },

    getElementValue(elementId, defaultValue = '') {
        const element = document.getElementById(elementId);
        return element ? element.value : defaultValue;
    },

    initializeUI() {
        const style = document.createElement('style');
        style.textContent = `
            @keyframes slideIn {
                from { opacity: 0; transform: translateX(100%); }
                to { opacity: 1; transform: translateX(0); }
            }
            @keyframes slideOut {
                from { opacity: 1; transform: translateX(0); }
                to { opacity: 0; transform: translateX(100%); }
            }
            .message {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
                font-size: 13px;
                line-height: 1.4;
                box-shadow: 0 2px 8px rgba(0,0,0,0.15);
            }
        `;
        document.head.appendChild(style);
    }
};

// === MAIN SLATE BUILDER CLASS ===
class SlateBuilderCEP {
    constructor() {
        this.parsedData = null;
        this.jsxReady = false;
        this.logoFile = null;
        
        this.waitForCEP().then(() => {
            try {
                console.log('CEP ready, initializing CSInterface...');
                this.cs = new CSInterface();
                this.jsxBridge = new JSXBridge(this.cs);
                
                console.log('CSInterface created, starting extension initialization...');
                this.initializeExtension().catch(error => {
                    console.error('Extension initialization failed:', error);
                    this.handleInitializationError(error);
                });
            } catch (error) {
                console.error('CSInterface creation failed:', error);
                this.handleInitializationError(error);
            }
        }).catch(error => {
            console.error('CEP wait failed:', error);
            this.handleInitializationError(error);
        });
    }
    
    async waitForCEP() {
        return new Promise((resolve, reject) => {
            let attempts = 0;
            const maxAttempts = 100;
            
            const checkCEP = () => {
                attempts++;
                
                if (window.__adobe_cep__ && typeof CSInterface === 'function') {
                    console.log('CEP is ready after', attempts, 'attempts');
                    resolve();
                } else if (attempts >= maxAttempts) {
                    reject(new Error('CEP failed to load after maximum attempts'));
                } else {
                    setTimeout(checkCEP, 100);
                }
            };
            
            checkCEP();
        });
    }
    
    async initializeExtension() {
        try {
            ui.initializeUI();
            this.bindEventHandlers();
            await this.testJSXFunctions();
            ui.showMessage('✅ Slate Builder initialized successfully', 'success');
        } catch (error) {
            console.error('Extension initialization error:', error);
            ui.showMessage(`❌ Initialization failed: ${error.message}`, 'error');
        }
    }
    
    bindEventHandlers() {
        // Fix button ID - it's 'importBtn' not 'csvImportBtn'
        const importBtn = document.getElementById('importBtn');
        if (importBtn) {
            importBtn.addEventListener('click', () => this.importCSV());
        }
        
        const buildBtn = document.getElementById('buildBtn');
        if (buildBtn) {
            buildBtn.addEventListener('click', () => this.buildSlates());
        }
        
        // Hide diagnostics button for production
        const diagBtn = document.getElementById('diagToggleTopBtn');
        if (diagBtn) {
            diagBtn.style.display = 'none';
        }
        
        // Auto-parse when text changes (no separate parse button needed)
        const inputText = document.getElementById('inputText');
        if (inputText) {
            inputText.addEventListener('input', () => {
                this.autoParseInput();
            });
        }
    }
    
    async testJSXFunctions() {
        try {
            // Test if JSX functions are available
            const available = await new Promise((resolve) => 
                this.cs.evalScript('typeof parseInput', (r) => resolve(r === 'function'))
            );
            
            if (available) {
                console.log('✅ JSX functions available');
                this.jsxReady = true;
            } else {
                console.warn('⚠️ JSX functions not available, attempting to load...');
                await this.loadJSXFiles();
            }
        } catch (error) {
            console.error('JSX function test failed:', error);
            await this.loadJSXFiles();
        }
    }
    
    async loadJSXFiles() {
        try {
            // Get extension path and load JSX files
            const extPath = this.cs.getSystemPath('extension');
            const jsxFiles = ['parseInput.jsx', 'utils.jsx', 'buildSlates.jsx'];
            
            for (const file of jsxFiles) {
                const filePath = extPath + '/jsx/' + file;
                await new Promise((resolve, reject) => {
                    this.cs.evalScript(`$.evalFile("${filePath}")`, (result) => {
                        if (result === "EvalScript error.") {
                            console.warn(`Failed to load ${file}`);
                        }
                        resolve();
                    });
                });
            }
            
            // Test again after loading
            const available = await new Promise((resolve) => 
                this.cs.evalScript('typeof parseInput', (r) => resolve(r === 'function'))
            );
            
            if (available) {
                console.log('✅ JSX functions loaded successfully');
                this.jsxReady = true;
                ui.showMessage('✅ JSX functions loaded', 'success');
            } else {
                console.warn('❌ JSX functions still not available');
                ui.showMessage('⚠️ Some features may not work - JSX loading failed', 'warning');
            }
        } catch (error) {
            console.error('Failed to load JSX files:', error);
            ui.showMessage('⚠️ Some features may not work - JSX loading failed', 'warning');
        }
    }
    
    importCSV() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.csv';
        input.style.display = 'none';
        
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (event) => {
                    const csvContent = event.target.result;
                    // Fix textarea ID - it's 'inputText' not 'inputTextarea'
                    const textarea = document.getElementById('inputText');
                    if (textarea) {
                        textarea.value = csvContent;
                        ui.showMessage(`✅ CSV file "${file.name}" loaded`, 'success');
                        // Auto-parse after loading
                        this.parseInput();
                    }
                };
                reader.readAsText(file);
            }
        };
        
        document.body.appendChild(input);
        input.click();
        document.body.removeChild(input);
    }
    
    autoParseInput() {
        // Debounce auto-parsing
        clearTimeout(this.parseTimeout);
        this.parseTimeout = setTimeout(() => {
            this.parseInput();
        }, 500);
    }
    
    parseInput() {
        const inputText = ui.getElementValue('inputText', '').trim();
        if (!inputText) {
            ui.showMessage('Please enter some text to parse', 'warning');
            return;
        }
        
        try {
            const isCSV = inputText.includes(',') || inputText.includes(';');
            let parsed;
            
            if (isCSV) {
                parsed = csvService.parseCSVData(inputText);
            } else {
                const lines = inputText.split('\n').filter(line => line.trim());
                parsed = {
                    project: '',
                    evs: '',
                    music: '',
                    titles: lines.map(line => ({ title: line.trim() })),
                    hasDetailedData: false
                };
            }
            
            this.parsedData = parsed;
            ui.showMessage(`✅ Parsed ${parsed.titles.length} items`, 'success');
            ui.setBuildButtonEnabled('buildBtn', true);
            
            // Generate previews
            this.updatePreviews();
            
        } catch (error) {
            console.error('Parse error:', error);
            ui.showMessage(`❌ Parse failed: ${error.message}`, 'error');
            this.parsedData = null;
            ui.setBuildButtonEnabled('buildBtn', false);
            this.clearPreviews();
        }
    }
    
    updatePreviews() {
        if (!this.parsedData || !this.parsedData.titles || this.parsedData.titles.length === 0) {
            this.clearPreviews();
            return;
        }
        
        // Reset to first slate
        this.currentSlateIndex = 0;
        
        // Show navigation if multiple slates
        const previewNav = document.getElementById('previewNav');
        if (previewNav) {
            previewNav.style.display = this.parsedData.titles.length > 1 ? 'block' : 'none';
        }
        
        // Update counter and buttons
        this.updateSlateCounter();
        this.renderCurrentSlate();
    }
    
    updateSlateCounter() {
        const counter = document.getElementById('slateCounter');
        if (counter && this.parsedData && this.parsedData.titles) {
            counter.textContent = `${this.currentSlateIndex + 1} / ${this.parsedData.titles.length}`;
        }
        
        // Update navigation buttons
        const prevBtn = document.getElementById('prevBtn');
        const nextBtn = document.getElementById('nextBtn');
        
        if (prevBtn) prevBtn.disabled = this.currentSlateIndex === 0;
        if (nextBtn) nextBtn.disabled = this.currentSlateIndex >= this.parsedData.titles.length - 1;
    }
    
    renderCurrentSlate() {
        if (!this.parsedData || !this.parsedData.titles || this.parsedData.titles.length === 0) {
            return;
        }
        
        const slate = this.parsedData.titles[this.currentSlateIndex];
        if (!slate) return;
        
        // Update preview elements
        const previewDate = document.getElementById('previewDate');
        const previewTitle = document.getElementById('previewTitle');
        const previewEvs = document.getElementById('previewEvs');
        const previewMusic = document.getElementById('previewMusic');
        
        if (previewDate) {
            previewDate.textContent = slate.date || new Date().toLocaleDateString();
        }
        
        if (previewTitle) {
            previewTitle.textContent = slate.title || 'PROJECT NAME';
        }
        
        if (previewEvs) {
            previewEvs.textContent = slate.evs || 'EVS NAME';
        }
        
        if (previewMusic) {
            previewMusic.textContent = slate.music ? `MUSIC: ${slate.music}` : 'MUSIC: MUSIC CUT';
        }
    }
    
    clearPreviews() {
        const previewNav = document.getElementById('previewNav');
        if (previewNav) {
            previewNav.style.display = 'none';
        }
        
        // Reset to default content
        const previewDate = document.getElementById('previewDate');
        const previewTitle = document.getElementById('previewTitle');
        const previewEvs = document.getElementById('previewEvs');
        const previewMusic = document.getElementById('previewMusic');
        
        if (previewDate) previewDate.textContent = '09/18/2025';
        if (previewTitle) previewTitle.textContent = 'PROJECT NAME';
        if (previewEvs) previewEvs.textContent = 'EVS NAME';
        if (previewMusic) previewMusic.textContent = 'MUSIC: MUSIC CUT';
    }
    
    nextSlate() {
        if (this.parsedData && this.parsedData.titles && this.currentSlateIndex < this.parsedData.titles.length - 1) {
            this.currentSlateIndex++;
            this.updateSlateCounter();
            this.renderCurrentSlate();
        }
    }
    
    prevSlate() {
        if (this.currentSlateIndex > 0) {
            this.currentSlateIndex--;
            this.updateSlateCounter();
            this.renderCurrentSlate();
        }
    }
    
    async buildSlates() {
        if (!this.parsedData) {
            ui.showMessage('No data to build. Please parse input first.', 'warning');
            return;
        }
        
        if (!this.jsxReady) {
            ui.showMessage('JSX functions not ready. Cannot build slates.', 'error');
            return;
        }
        
        try {
            ui.setBuildButtonEnabled('buildBtn', false);
            ui.showMessage('Building slates...', 'info');
            
            // Use JSXBridge to safely call buildSlatesInTimeline
            const payload = {
                parsedData: this.parsedData,
                slateDuration: 5,
                blackDuration: 5,
                startTimecode: '01:00:00:00'
            };
            
            this.jsxBridge.safeCall('buildSlatesInTimeline', [JSON.stringify(payload)], (result) => {
                try {
                    const response = JSON.parse(result);
                    if (response && response.success) {
                        ui.showMessage(`✅ Successfully created slates in timeline!`, 'success');
                    } else {
                        ui.showMessage(`❌ Build failed: ${response?.error || result}`, 'error');
                    }
                } catch (e) {
                    ui.showMessage(`❌ Build failed: ${result}`, 'error');
                }
                ui.setBuildButtonEnabled('buildBtn', true);
            });
            
        } catch (error) {
            console.error('Build error:', error);
            ui.showMessage(`❌ Build failed: ${error.message}`, 'error');
            ui.setBuildButtonEnabled('buildBtn', true);
        }
    }
    
    handleInitializationError(error) {
        console.error('Initialization error:', error);
        
        const body = document.body;
        if (body) {
            body.innerHTML = `
                <div style="padding: 20px; color: #e74c3c; background: #2a2a2a; font-family: Arial, sans-serif;">
                    <h2>❌ Slate Builder Failed to Initialize</h2>
                    <p><strong>Error:</strong> ${error.message}</p>
                    <p>Please check that:</p>
                    <ul>
                        <li>Premiere Pro is running</li>
                        <li>CEP debugging is enabled</li>
                        <li>Extension files are properly installed</li>
                    </ul>
                    <button onclick="location.reload()" style="margin-top: 15px; padding: 8px 16px; background: #007acc; color: white; border: none; border-radius: 3px; cursor: pointer;">
                        Retry
                    </button>
                </div>
            `;
        }
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM ready, creating SlateBuilderCEP instance...');
    window.slateBuilder = new SlateBuilderCEP();
});

// Global functions for HTML onclick handlers
window.nextSlate = function() {
    if (window.slateBuilder) {
        window.slateBuilder.nextSlate();
    }
};

window.prevSlate = function() {
    if (window.slateBuilder) {
        window.slateBuilder.prevSlate();
    }
};

// Global error handling
window.addEventListener('error', (event) => {
    console.error('Global error:', event.error);
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
});

console.log('Slate Builder CEP script loaded.');