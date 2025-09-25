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
