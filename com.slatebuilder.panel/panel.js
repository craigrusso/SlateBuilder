console.log('Slate Builder CEP Loading...');

class SlateBuilderCEP {
    constructor() {
        this.parsedData = null;
        this.mogrtDefaults = null;
        this.cs = new CSInterface();
        this.jsxBridge = new JSXBridge(this.cs);
        this.testRunner = new TestRunner(this.jsxBridge);
        
        // Load JSX files first
        this.loadJSXFiles();
        
        // Setup tests for development
        this.setupTests();
        this.initializeUI();
        this.loadMOGRTDefaults();
        this.loadExistingLogo();
        this.loadSavedSettings();
        // Initial preview update after a short delay to let settings load
        setTimeout(() => this.updatePreview(), 300);
        console.log('SlateBuilderCEP initialized');
    }
    
    loadJSXFiles() {
        console.log('Loading JSX files...');
        
        // List of JSX files to load in order
        const jsxFiles = [
            'jsx/utils.jsx',
            'jsx/parseInput.jsx',
            'jsx/buildSlates.jsx',
            'jsx/ppro.jsx'
        ];
        
        // Load each JSX file
        jsxFiles.forEach((file, index) => {
            this.cs.evalScript(`$.evalFile('${file}')`, (result) => {
                console.log(`Loaded ${file}:`, result);
                if (result === "EvalScript error.") {
                    console.error(`Failed to load ${file}`);
                }
            });
        });
    }
    
    initializeUI() {
        document.getElementById('importBtn').onclick = () => this.importCSV();
        document.getElementById('parseBtn').onclick = () => this.parseInput();
        document.getElementById('buildBtn').onclick = () => this.buildSlates();
        
        // Logo controls
        document.getElementById('loadLogoBtn').onclick = () => this.loadLogo();
        document.getElementById('saveTemplateBtn').onclick = () => this.saveTemplate();
        
        // Slider controls
        this.initializeSliders();
        
        // Color picker controls
        this.initializeColorPickers();
        
        // Text controls
        this.initializeTextControls();
    }
    
    initializeSliders() {
        // Position X slider
        const posXSlider = document.getElementById('positionX');
        const posXValue = document.getElementById('posXValue');
        posXSlider.oninput = () => {
            posXValue.textContent = posXSlider.value;
            this.updatePreview();
        };
        
        // Position Y slider  
        const posYSlider = document.getElementById('positionY');
        const posYValue = document.getElementById('posYValue');
        posYSlider.oninput = () => {
            posYValue.textContent = posYSlider.value;
            this.updatePreview();
        };
        
        // Scale slider
        const scaleSlider = document.getElementById('scale');
        const scaleValue = document.getElementById('scaleValue');
        scaleSlider.oninput = () => {
            scaleValue.textContent = scaleSlider.value + '%';
            this.updatePreview();
        };
    }
    
    initializeColorPickers() {
        ['titleColor', 'musicColor', 'dateColor'].forEach(colorId => {
            const colorPicker = document.getElementById(colorId);
            colorPicker.onchange = () => {
                this.updatePreview();
                this.showMessage(`${colorId} updated to ${colorPicker.value}`, 'info');
            };
        });
    }
    
    initializeTextControls() {
        // Title controls
        const titleSize = document.getElementById('titleSize');
        const titleSizeValue = document.getElementById('titleSizeValue');
        const titlePosY = document.getElementById('titlePosY');
        const titlePosYValue = document.getElementById('titlePosYValue');
        
        if (titleSize) {
            titleSize.oninput = () => {
                titleSizeValue.textContent = titleSize.value + 'px';
                this.updatePreview();
            };
        }
        
        if (titlePosY) {
            titlePosY.oninput = () => {
                titlePosYValue.textContent = titlePosY.value + '%';
                this.updatePreview();
            };
        }
        
        // EVS controls
        const evsSize = document.getElementById('evsSize');
        const evsSizeValue = document.getElementById('evsSizeValue');
        const evsPosY = document.getElementById('evsPosY');
        const evsPosYValue = document.getElementById('evsPosYValue');
        
        if (evsSize) {
            evsSize.oninput = () => {
                evsSizeValue.textContent = evsSize.value + 'px';
                this.updatePreview();
            };
        }
        
        if (evsPosY) {
            evsPosY.oninput = () => {
                evsPosYValue.textContent = evsPosY.value + '%';
                this.updatePreview();
            };
        }
        
        // Music controls
        const musicSize = document.getElementById('musicSize');
        const musicSizeValue = document.getElementById('musicSizeValue');
        const musicPosY = document.getElementById('musicPosY');
        const musicPosYValue = document.getElementById('musicPosYValue');
        
        if (musicSize) {
            musicSize.oninput = () => {
                musicSizeValue.textContent = musicSize.value + 'px';
                this.updatePreview();
            };
        }
        
        if (musicPosY) {
            musicPosY.oninput = () => {
                musicPosYValue.textContent = musicPosY.value + '%';
                this.updatePreview();
            };
        }
        
        // Date controls
        const dateSize = document.getElementById('dateSize');
        const dateSizeValue = document.getElementById('dateSizeValue');
        const datePosY = document.getElementById('datePosY');
        const datePosYValue = document.getElementById('datePosYValue');
        
        if (dateSize) {
            dateSize.oninput = () => {
                dateSizeValue.textContent = dateSize.value + 'px';
                this.updatePreview();
            };
        }
        
        if (datePosY) {
            datePosY.oninput = () => {
                datePosYValue.textContent = datePosY.value + '%';
                this.updatePreview();
            };
        }
    }
    
    showMessage(message, type = 'info') {
        const messageArea = document.getElementById('messageArea');
        messageArea.textContent = message;
        messageArea.className = type;
        messageArea.style.display = 'block';
        
        if (type === 'success' || type === 'error') {
            setTimeout(() => {
                messageArea.style.display = 'none';
            }, 5000);
        }
    }
    
    
    importCSV() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.csv,.txt';
        input.style.display = 'none';
        document.body.appendChild(input);
        
        input.onchange = (event) => {
            const file = event.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    const content = e.target.result;
                    document.getElementById('inputText').value = content;
                    
                    const lines = content.split('\n').length;
                    const isCSV = content.includes(',');
                    this.showMessage(`Loaded ${file.name}: ${lines} lines (${isCSV ? 'CSV' : 'TXT'} format)`, 'success');
                };
                reader.readAsText(file);
            }
            document.body.removeChild(input);
        };
        
        input.click();
    }
    
    parseInput() {
        this.showMessage('Parsing input data...', 'info');
        
        const inputText = document.getElementById('inputText').value.trim();
        if (!inputText) {
            this.showMessage('Please enter slate data', 'error');
            return;
        }
        
        const inputType = inputText.includes(',') ? 'csv' : 'txt';
        const globals = { project: "", evs: "", music: "" };
        
        // Test basic JSX communication for debugging
        if (inputText.trim() === 'test') {
            this.jsxBridge.simpleCall('testJSX', (result) => {
                console.log('testJSX result:', result);
                this.showMessage(`testJSX result: ${result}`, 'info');
            });
            return;
        }
        
        // Use safe JSX bridge to call parseInput function
        this.jsxBridge.safeCall('parseInput', [inputText, inputType, globals], (result) => {
            console.log('parseInput raw result:', result);
            console.log('parseInput result type:', typeof result);
            console.log('parseInput result length:', result ? result.length : 'null/undefined');
            
            try {
                const response = JSON.parse(result);
                console.log('parseInput parsed response:', response);
                
                if (response.ok) {
                    this.parsedData = response.data;
                    const itemCount = response.data.items ? response.data.items.length : 0;
                    this.showMessage(`Parsed ${itemCount} slates successfully (${inputType.toUpperCase()})`, 'success');
                    document.getElementById('buildBtn').disabled = false;
                    this.updatePreview(); // Show first slate data in preview
                } else {
                    this.showMessage(`Parse error: ${response.error}`, 'error');
                    document.getElementById('buildBtn').disabled = true;
                    this.parsedData = null;
                }
            } catch (e) {
                console.error('parseInput JSON parse error:', e);
                console.error('parseInput raw result that failed:', result);
                
                // Show first 200 characters of raw result in UI for debugging
                const preview = result ? String(result).substring(0, 200) : 'null/undefined';
                this.showMessage(`Parse error: Invalid response - Raw result: "${preview}"`, 'error');
                document.getElementById('buildBtn').disabled = true;
                this.parsedData = null;
            }
        });
    }
    
    buildSlates() {
        if (!this.parsedData) {
            this.showMessage('No parsed data available', 'error');
            return;
        }
        
        this.showMessage('Building slates in timeline...', 'info');
        document.getElementById('buildBtn').disabled = true;
        
        const opts = {
            slateSec: 5, // Fixed for now
            blackSec: 5, // Fixed for now
            logoX: parseInt(document.getElementById('positionX').value),
            logoY: parseInt(document.getElementById('positionY').value),
            logoScale: parseInt(document.getElementById('scale').value),
            titleColor: document.getElementById('titleColor').value,
            musicColor: document.getElementById('musicColor').value,
            dateColor: document.getElementById('dateColor').value
        };
        
        this.jsxBridge.safeCall('buildSlates', [this.parsedData, opts], (result) => {
            try {
                const response = JSON.parse(result);
                
                if (response.ok) {
                    this.showMessage(`Successfully built ${response.built} slates`, 'success');
                    document.getElementById('buildBtn').disabled = false;
                } else {
                    this.showMessage(`Build error: ${response.error}`, 'error');
                    document.getElementById('buildBtn').disabled = false;
                }
            } catch (e) {
                this.showMessage('Build error: Invalid response', 'error');
                document.getElementById('buildBtn').disabled = false;
            }
        });
    }
    
    loadLogo() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.png,.jpg,.jpeg,.svg,.ai,.psd';
        input.style.display = 'none';
        document.body.appendChild(input);
        
        input.onchange = (event) => {
            const file = event.target.files[0];
            if (file) {
                this.showMessage(`Loading logo: ${file.name}...`, 'info');
                
                const filePath = file.path || file.name;
                // Use safe JSX bridge to call loadLogoFile function
                this.jsxBridge.safeCall('loadLogoFile', [filePath], (result) => {
                    try {
                        const response = JSON.parse(result);
                        if (response.ok) {
                            this.showMessage(`Logo loaded: ${file.name}`, 'success');
                            document.querySelector('.logo-preview').textContent = file.name.substring(0, 8);
                        } else {
                            this.showMessage(`Logo load error: ${response.error}`, 'error');
                        }
                    } catch (e) {
                        this.showMessage('Logo load error: Invalid response', 'error');
                    }
                });
            }
            document.body.removeChild(input);
        };
        
        input.click();
    }
    
    saveTemplate() {
        this.showMessage('Saving current template settings...', 'info');
        
        const settings = {
            logoX: parseInt(document.getElementById('positionX').value),
            logoY: parseInt(document.getElementById('positionY').value),
            logoScale: parseInt(document.getElementById('scale').value),
            titleColor: document.getElementById('titleColor').value,
            musicColor: document.getElementById('musicColor').value,
            dateColor: document.getElementById('dateColor').value
        };
        
        this.jsxBridge.safeCall('saveTemplateSettings', [settings], (result) => {
            try {
                const response = JSON.parse(result);
                if (response.ok) {
                    this.showMessage('Template settings saved', 'success');
                } else {
                    this.showMessage(`Save error: ${response.error}`, 'error');
                }
            } catch (e) {
                this.showMessage('Save error: Invalid response', 'error');
            }
        });
    }
    
    loadExistingLogo() {
        this.jsxBridge.simpleCall('extractMOGRTLogo', (result) => {
            try {
                const response = JSON.parse(result);
                if (response.ok && response.logoPath) {
                    // Update the preview logo with the existing MOGRT logo
                    const previewLogo = document.getElementById('previewLogo');
                    if (previewLogo && response.logoPath.toLowerCase().match(/\.(png|jpg|jpeg|svg)$/)) {
                        previewLogo.src = 'file://' + response.logoPath;
                        console.log('Loaded existing MOGRT logo:', response.logoPath);
                    }
                }
            } catch (e) {
                console.log('Could not load existing logo:', e);
            }
        });
    }
    
    loadMOGRTDefaults() {
        this.jsxBridge.simpleCall('getMOGRTDefaults', (result) => {
            try {
                const response = JSON.parse(result);
                if (response.ok) {
                    this.mogrtDefaults = response.defaults;
                    console.log('MOGRT defaults loaded:', this.mogrtDefaults);
                }
            } catch (e) {
                console.log('Could not load MOGRT defaults:', e);
            }
        });
    }
    
    loadSavedSettings() {
        this.jsxBridge.simpleCall('loadTemplateSettings', (result) => {
            try {
                const response = JSON.parse(result);
                if (response.ok && response.settings) {
                    const settings = response.settings;
                    
                    // Apply settings to UI
                    document.getElementById('positionX').value = settings.logoX || 960;
                    document.getElementById('posXValue').textContent = settings.logoX || 960;
                    
                    document.getElementById('positionY').value = settings.logoY || 540;
                    document.getElementById('posYValue').textContent = settings.logoY || 540;
                    
                    document.getElementById('scale').value = settings.logoScale || 100;
                    document.getElementById('scaleValue').textContent = (settings.logoScale || 100) + '%';
                    
                    document.getElementById('titleColor').value = settings.titleColor || '#ffdd00';
                    document.getElementById('musicColor').value = settings.musicColor || '#ffdd00';
                    document.getElementById('dateColor').value = settings.dateColor || '#ffffff';
                    
                    this.showMessage('Settings loaded', 'info');
                }
            } catch (e) {
                // Silent fail - use defaults
            }
        });
    }
    
    updatePreview() {
        // Get current values
        const posX = parseInt(document.getElementById('positionX').value);
        const posY = parseInt(document.getElementById('positionY').value);
        const scale = parseInt(document.getElementById('scale').value);
        const titleColor = document.getElementById('titleColor').value;
        const musicColor = document.getElementById('musicColor').value;
        const dateColor = document.getElementById('dateColor').value;
        
        // Get preview elements
        const previewLogo = document.getElementById('previewLogo');
        const previewTitle = document.getElementById('previewTitle');
        const previewDate = document.getElementById('previewDate');
        const previewEvs = document.getElementById('previewEvs');
        const previewMusic = document.getElementById('previewMusic');
        const previewTrt = document.getElementById('previewTrt');
        const slatePreview = document.getElementById('slatePreview');
        
        if (!previewLogo || !slatePreview) return;
        
        // Get preview container dimensions (16:9 aspect ratio)
        const previewRect = slatePreview.getBoundingClientRect();
        const previewWidth = previewRect.width;
        const previewHeight = previewWidth * (9/16); // Maintain 16:9
        
        // Scale factors from 1920x1080 to preview dimensions
        const scaleX = previewWidth / 1920;
        const scaleY = previewHeight / 1080;
        
        // Position logo based on sliders
        const logoX = posX * scaleX;
        const logoY = posY * scaleY;
        const logoScale = scale / 100;
        
        previewLogo.style.left = `${logoX - 40}px`; // Center the logo
        previewLogo.style.top = `${logoY - 20}px`;
        previewLogo.style.transform = `scale(${logoScale * 0.6})`; // Scale down for preview
        
        // Get text control values for positioning and sizing
        const titleSizeEl = document.getElementById('titleSize');
        const titlePosYEl = document.getElementById('titlePosY');
        const evsSizeEl = document.getElementById('evsSize');
        const evsPosYEl = document.getElementById('evsPosY');
        const musicSizeEl = document.getElementById('musicSize');
        const musicPosYEl = document.getElementById('musicPosY');
        const dateSizeEl = document.getElementById('dateSize');
        const datePosYEl = document.getElementById('datePosY');
        
        // Apply text positioning and sizing from controls
        if (previewTitle && titleSizeEl && titlePosYEl) {
            previewTitle.style.left = '50%';
            previewTitle.style.top = titlePosYEl.value + '%';
            previewTitle.style.fontSize = titleSizeEl.value + 'px';
        }
        
        if (previewEvs && evsSizeEl && evsPosYEl) {
            previewEvs.style.left = '50%';
            previewEvs.style.top = evsPosYEl.value + '%';
            previewEvs.style.fontSize = evsSizeEl.value + 'px';
        }
        
        if (previewMusic && musicSizeEl && musicPosYEl) {
            previewMusic.style.left = '50%';
            previewMusic.style.top = musicPosYEl.value + '%';
            previewMusic.style.fontSize = musicSizeEl.value + 'px';
        }
        
        if (previewDate && dateSizeEl && datePosYEl) {
            previewDate.style.left = '50%';
            previewDate.style.top = datePosYEl.value + '%';
            previewDate.style.fontSize = dateSizeEl.value + 'px';
        }
        
        // TRT stays in fixed position
        if (previewTrt) {
            previewTrt.style.left = '50%';
            previewTrt.style.top = '85%';
        }
        
        // Update text colors
        if (previewTitle) previewTitle.style.color = titleColor;
        if (previewDate) previewDate.style.color = dateColor;
        if (previewEvs) previewEvs.style.color = titleColor; // EVS uses title color
        if (previewMusic) previewMusic.style.color = musicColor;
        if (previewTrt) previewTrt.style.color = '#ffffff'; // TRT stays white
        
        // Update preview with current parsed data if available
        if (this.parsedData && this.parsedData.items && this.parsedData.items.length > 0) {
            const firstItem = this.parsedData.items[0];
            if (previewTitle) previewTitle.textContent = firstItem.title || 'PROJECT NAME';
            if (previewEvs) previewEvs.textContent = firstItem.evs || 'EVS NAME';
            if (previewMusic) previewMusic.textContent = `MUSIC: ${firstItem.music || 'MUSIC CUT'}`;
            if (previewDate) previewDate.textContent = firstItem.date || new Date().toLocaleDateString();
        }
    }
    
    /**
     * Setup automated tests for development and debugging
     */
    setupTests() {
        this.testRunner.addTest('Parse CSV with Special Characters', () => {
            return this.testRunner.testParseWithSpecialChars();
        });
        
        // Add to global scope for debugging
        window.runTests = () => {
            return this.testRunner.runAllTests();
        };
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM Content Loaded - Initializing SlateBuilderCEP');
    
    // Add a small delay to ensure all resources are loaded
    setTimeout(() => {
        try {
            window.slateBuilder = new SlateBuilderCEP();
            console.log('SlateBuilderCEP initialized successfully');
        } catch (error) {
            console.error('Failed to initialize SlateBuilderCEP:', error);
            // Show error message in UI
            const messageArea = document.getElementById('messageArea');
            if (messageArea) {
                messageArea.textContent = 'Panel initialization failed: ' + error.message;
                messageArea.className = 'error';
                messageArea.style.display = 'block';
            }
        }
    }, 100);
});