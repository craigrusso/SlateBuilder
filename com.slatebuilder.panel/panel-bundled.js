/**
 * Slate Builder CEP Panel - Browser Bundle
 * Generated from modular source files (each under 300 lines)
 * 
 * Source modules:
 * - csvService.js
 * - uiService.js
 * - previewService.js
 * - jsxLoader.js
 * - slateBuilder.js
 * - init.js
 */

console.log('Slate Builder CEP Loading...');


// === CSVSERVICE ===
/**
 * CSV Service - Browser-compatible CSV parsing
 * Under 300 lines, focused responsibility
 */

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


// === UISERVICE ===
/**
 * UI Service - Browser-compatible UI utilities
 * Under 300 lines, focused responsibility
 */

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


// === PREVIEWSERVICE ===
/**
 * Preview Service - Browser-compatible preview rendering
 * Under 300 lines, focused responsibility
 */

const previewService = {
    updatePreviews(parsedData, currentSlateIndex = 0) {
        if (!parsedData || !parsedData.titles || parsedData.titles.length === 0) {
            this.clearPreviews();
            return currentSlateIndex;
        }
        
        // Reset to first slate
        currentSlateIndex = 0;
        
        // Show navigation if multiple slates
        const previewNav = document.getElementById('previewNav');
        if (previewNav) {
            previewNav.style.display = parsedData.titles.length > 1 ? 'block' : 'none';
        }
        
        // Update counter and buttons
        this.updateSlateCounter(parsedData, currentSlateIndex);
        this.renderCurrentSlate(parsedData, currentSlateIndex);
        
        return currentSlateIndex;
    },
    
    updateSlateCounter(parsedData, currentSlateIndex) {
        const counter = document.getElementById('slateCounter');
        if (counter && parsedData && parsedData.titles) {
            counter.textContent = `${currentSlateIndex + 1} / ${parsedData.titles.length}`;
        }
        
        // Update navigation buttons
        const prevBtn = document.getElementById('prevBtn');
        const nextBtn = document.getElementById('nextBtn');
        
        if (prevBtn) prevBtn.disabled = currentSlateIndex === 0;
        if (nextBtn) nextBtn.disabled = currentSlateIndex >= parsedData.titles.length - 1;
    },
    
    renderCurrentSlate(parsedData, currentSlateIndex) {
        if (!parsedData || !parsedData.titles || parsedData.titles.length === 0) {
            return;
        }
        
        const slate = parsedData.titles[currentSlateIndex];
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
    },
    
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
    },
    
    nextSlate(parsedData, currentSlateIndex) {
        if (parsedData && parsedData.titles && currentSlateIndex < parsedData.titles.length - 1) {
            currentSlateIndex++;
            this.updateSlateCounter(parsedData, currentSlateIndex);
            this.renderCurrentSlate(parsedData, currentSlateIndex);
        }
        return currentSlateIndex;
    },
    
    prevSlate(parsedData, currentSlateIndex) {
        if (currentSlateIndex > 0) {
            currentSlateIndex--;
            this.updateSlateCounter(parsedData, currentSlateIndex);
            this.renderCurrentSlate(parsedData, currentSlateIndex);
        }
        return currentSlateIndex;
    }
};


// === JSXLOADER ===
/**
 * JSX Loader Service - Browser-compatible JSX loading utilities
 * Under 300 lines, handles JSX file loading and communication
 */

const jsxLoader = {
    async testJSXFunctions(cs) {
        try {
            // Test if JSX functions are available
            const parseInputAvailable = await new Promise((resolve) => 
                cs.evalScript('typeof parseInput', (r) => resolve(r === 'function'))
            );
            
            const buildSlatesAvailable = await new Promise((resolve) => 
                cs.evalScript('typeof buildSlatesInTimeline', (r) => resolve(r === 'function'))
            );
            
            if (parseInputAvailable && buildSlatesAvailable) {
                console.log('✅ JSX functions available');
                return true;
            } else {
                console.warn('⚠️ JSX functions not available, attempting to load...');
                console.log(`parseInput: ${parseInputAvailable}, buildSlatesInTimeline: ${buildSlatesAvailable}`);
                return await this.loadJSXFiles(cs);
            }
        } catch (error) {
            console.error('JSX function test failed:', error);
            return await this.loadJSXFiles(cs);
        }
    },
    
    async loadJSXFiles(cs) {
        try {
            // Get extension path and load JSX files
            const extPath = cs.getSystemPath('extension');
            const jsxFiles = ['parseInput.jsx', 'utils.jsx', 'buildSlates.jsx'];
            
            for (const file of jsxFiles) {
                const filePath = extPath + '/jsx/' + file;
                await new Promise((resolve, reject) => {
                    cs.evalScript(`$.evalFile("${filePath}")`, (result) => {
                        if (result === "EvalScript error.") {
                            console.warn(`Failed to load ${file}`);
                        }
                        resolve();
                    });
                });
            }
            
            // Test again after loading
            const parseInputAvailable = await new Promise((resolve) => 
                cs.evalScript('typeof parseInput', (r) => resolve(r === 'function'))
            );
            
            const buildSlatesAvailable = await new Promise((resolve) => 
                cs.evalScript('typeof buildSlatesInTimeline', (r) => resolve(r === 'function'))
            );
            
            if (parseInputAvailable && buildSlatesAvailable) {
                console.log('✅ JSX functions loaded successfully');
                ui.showMessage('✅ JSX functions loaded', 'success');
                return true;
            } else {
                console.warn('❌ JSX functions still not available');
                console.log(`parseInput: ${parseInputAvailable}, buildSlatesInTimeline: ${buildSlatesAvailable}`);
                ui.showMessage('⚠️ Some features may not work - JSX loading failed', 'warning');
                return false;
            }
        } catch (error) {
            console.error('Failed to load JSX files:', error);
            ui.showMessage('⚠️ Some features may not work - JSX loading failed', 'warning');
            return false;
        }
    },
    
    async buildSlatesViaJSX(jsxBridge, parsedData) {
        try {
            ui.setBuildButtonEnabled('buildBtn', false);
            ui.showMessage('Building slates...', 'info');
            
            // Double-check that buildSlatesInTimeline function exists
            const functionExists = await new Promise((resolve) => 
                jsxBridge.cs.evalScript('typeof buildSlatesInTimeline', (r) => resolve(r === 'function'))
            );
            
            if (!functionExists) {
                ui.showMessage('❌ buildSlatesInTimeline function not found in JSX', 'error');
                ui.setBuildButtonEnabled('buildBtn', true);
                return false;
            }
            
            // Use JSXBridge to safely call buildSlatesInTimeline
            const payload = {
                parsedData: parsedData,
                slateDuration: 5,
                blackDuration: 5,
                startTimecode: '01:00:00:00'
            };
            
            console.log('Sending payload to JSX:', payload);
            
            // First, test basic JSX communication
            const testResult = await new Promise((resolve) => 
                jsxBridge.cs.evalScript('app.project ? "PROJECT_LOADED" : "NO_PROJECT"', (r) => resolve(r))
            );
            console.log('Project test result:', testResult);
            
            return new Promise((resolve) => {
                jsxBridge.safeCall('buildSlatesInTimeline', [JSON.stringify(payload)], (result) => {
                    console.log('buildSlatesInTimeline result:', result);
                    
                    try {
                        const response = JSON.parse(result);
                        if (response && response.success) {
                            ui.showMessage(`✅ Successfully created slates in timeline!`, 'success');
                            resolve(true);
                        } else {
                            console.error('Build failed with response:', response);
                            ui.showMessage(`❌ Build failed: ${response?.error || result}`, 'error');
                            resolve(false);
                        }
                    } catch (e) {
                        console.error('Failed to parse JSX result:', e, 'Raw result:', result);
                        ui.showMessage(`❌ Build failed: ${result}`, 'error');
                        resolve(false);
                    }
                    ui.setBuildButtonEnabled('buildBtn', true);
                });
            });
            
        } catch (error) {
            console.error('Build error:', error);
            ui.showMessage(`❌ Build failed: ${error.message}`, 'error');
            ui.setBuildButtonEnabled('buildBtn', true);
            return false;
        }
    }
};


// === SLATEBUILDER ===
/**
 * Main Slate Builder Class - Browser-compatible main controller
 * Under 300 lines, delegates to services
 */

class SlateBuilderCEP {
    constructor() {
        this.parsedData = null;
        this.jsxReady = false;
        this.logoFile = null;
        this.currentSlateIndex = 0;
        this.parseTimeout = null;
        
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
            if (typeof window.hideLoadingIndicator === 'function') {
                window.hideLoadingIndicator();
            }
        } catch (error) {
            console.error('Extension initialization error:', error);
            ui.showMessage(`❌ Initialization failed: ${error.message}`, 'error');
            if (typeof window.hideLoadingIndicator === 'function') {
                window.hideLoadingIndicator();
            }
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
        this.jsxReady = await jsxLoader.testJSXFunctions(this.cs);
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
            this.parsedData = null;
            ui.setBuildButtonEnabled('buildBtn', false);
            previewService.clearPreviews();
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
            this.currentSlateIndex = previewService.updatePreviews(this.parsedData, this.currentSlateIndex);
            
        } catch (error) {
            console.error('Parse error:', error);
            ui.showMessage(`❌ Parse failed: ${error.message}`, 'error');
            this.parsedData = null;
            ui.setBuildButtonEnabled('buildBtn', false);
            previewService.clearPreviews();
        }
    }
    
    nextSlate() {
        this.currentSlateIndex = previewService.nextSlate(this.parsedData, this.currentSlateIndex);
    }
    
    prevSlate() {
        this.currentSlateIndex = previewService.prevSlate(this.parsedData, this.currentSlateIndex);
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
        
        await jsxLoader.buildSlatesViaJSX(this.jsxBridge, this.parsedData);
    }
    
    handleInitializationError(error) {
        console.error('Initialization error:', error);

        if (typeof window.hideLoadingIndicator === 'function') {
            window.hideLoadingIndicator();
        }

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



// === INIT ===
/**
 * Initialization - Browser-compatible initialization and global functions
 * Under 300 lines, handles startup and global scope
 */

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

