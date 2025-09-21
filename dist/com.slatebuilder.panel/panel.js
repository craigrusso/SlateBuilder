console.log('Slate Builder CEP Loading...');

// Visible debug logging function
function debugLog(message) {
    try {
        const debugElement = document.getElementById('debugLog');
        if (debugElement) {
            const timestamp = new Date().toLocaleTimeString();
            debugElement.innerHTML += `<br/>[${timestamp}] ${message}`;
            debugElement.scrollTop = debugElement.scrollHeight;
        }
        console.log(`[DEBUG] ${message}`);
    } catch (e) {
        console.error('Debug log error:', e);
    }
}

// Test if script starts loading
try {
    debugLog('Script loading...');
} catch (e) {
    console.error('Initial debug log failed:', e);
}

// Import DOM IDs
import { DOM_IDS, getElement, getRequiredElement } from './src/browser/dom/ids.js';
// Import CSV handlers
import { handleImportClick } from './src/browser/csv/onImportClick.js';
// Import preview orchestration
import { updatePreview, nextSlate, prevSlate, resetSlateIndex } from './src/browser/preview/showPreviews.js';
// Import build handlers
import { handleBuildClick } from './src/browser/build/onBuildClick.js';
import './src/browser/build/assemblePayload.js'; // CRITICAL: Manually import for window-scoping
import './src/browser/assets/resolvePaths.js'; // CRITICAL: Manually import for window-scoping
// Import state management
import { loadLogo, handleLogoSelection, persistLogoMetadata, refreshLogoPreview, loadExistingLogo, extractEmbeddedLogo } from './src/browser/state/logoManagement.js';
// Import utilities
import { collectTemplateSettings, saveTemplate, loadSavedSettings } from './src/browser/utils/templateSettings.js';
import { getNodeModule, normalizeExtensionPath, getExtensionRoot, ensureDirectory, joinPath, readFileBinary, writeFileBinary, pathExists } from './src/browser/utils/fileOperations.js';
// Import data processing
import { handleParseInput } from './src/browser/data/parseInput.js';
// Import timeline sync
import { syncTimelineDefaultsFromSequence } from './src/browser/timeline/sequenceSync.js';
// Import build operations
import { buildSlatesDirectly } from './src/browser/build/buildSlatesDirectly.js';
import { loadJSXWithRetry } from './src/browser/jsx/jsxLoader.js';

// Centralized evalScript wrapper - keep all calls through this
const CallJsx = {
    callRaw: function(cs, script, cb) {
        try {
            cs.evalScript(script, cb);
        } catch (e) {
            if (cb) cb(String(e));
        }
    },
    
    runBuildSlates: function(cs, jsonPayload, cb) {
        const script = `buildSlatesInTimeline("${jsonPayload}")`;
        return CallJsx.callRaw(cs, script, cb);
    },
    
    checkFunctionType: function(cs, functionName, cb) {
        return CallJsx.callRaw(cs, `typeof ${functionName}`, cb);
    },
    
    callParseInput: function(cs, textData, cb) {
        const escapedData = JSON.stringify(textData).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
        const script = `parseInput("${escapedData}")`;
        return CallJsx.callRaw(cs, script, cb);
    },
    
    testJSXBridge: function(cs, cb) {
        return CallJsx.callRaw(cs, 'testJSXBridge()', cb);
    },
    
    testMogrtImport: function(cs, cb) {
        return CallJsx.callRaw(cs, 'testMogrtImport()', cb);
    },
    
    testToneImport: function(cs, cb) {
        return CallJsx.callRaw(cs, 'testToneImport()', cb);
    },

    testBlackVideo: function(cs, cb) {
        return CallJsx.callRaw(cs, 'testBlackVideo()', cb);
    }
};

// Expose CallJsx globally for extracted modules
window.CallJsx = CallJsx;

class SlateBuilderCEP {
    constructor() {
        debugLog('Constructor starting...');
        this.parsedData = null;
        this.mogrtDefaults = null;
        this.jsxReady = false;
        this.currentSlateIndex = 0; // Current preview slate index
        this.cachedExtensionPath = null;
        this.nodeCache = {};
        this.defaultLogoDataURI = null;
        this.embeddedLogoInfo = null;
        this.sequenceTimingInfo = null;
        this.defaultFirstSlateTimecode = '00;59;50;00';
        
        // Wait for CEP to be available before initializing CSInterface
        this.waitForCEP().then(() => {
            try {
                debugLog('CEP ready, initializing CSInterface...');
                this.cs = new CSInterface();
                debugLog('CSInterface created: ' + (!!this.cs));
                this.jsxBridge = new JSXBridge(this.cs);
                debugLog('JSXBridge created: ' + (!!this.jsxBridge));
                
                debugLog('Starting extension initialization...');
                
                // Initialize extension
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
            const maxAttempts = 100; // 10 seconds max wait
            
            const checkCEP = () => {
                attempts++;
                
                if (window.__adobe_cep__ && typeof CSInterface === 'function') {
                    // Additional stability check - wait a bit more for CEP to fully stabilize
                    setTimeout(() => resolve(), 250);
                } else if (attempts >= maxAttempts) {
                    console.error('CEP failed to load after', maxAttempts, 'attempts');
                    reject(new Error('CEP initialization timeout'));
                } else {
                    setTimeout(checkCEP, 100);
                }
            };
            checkCEP();
        });
    }
    
    // Delegated to extracted JSX loader module
    
    async initializeExtension() {
        try {
            console.log('=== Extension Initialization Starting ===');
            console.log('CSInterface created:', !!this.cs);
            console.log('Extension path:', this.cs ? this.cs.getSystemPath(this.cs.SystemPath.EXTENSION) : 'N/A');
            
            // Initialize UI immediately so buttons work even if JSX load fails
            this.initializeUI();
            console.log('UI initialized');
            
            loadSavedSettings(this);
            if (!this.logoFile) {
                this.loadExistingLogo();
            }

            // First paint of preview once controls exist
            setTimeout(() => updatePreview(this), 150);

            // Show initial status
            this.showMessage('Extension loaded. CSInterface: ' + (this.cs ? 'OK' : 'FAILED'), this.cs ? 'success' : 'error');

            // Improved JSX loading with retry mechanism and better error handling
            console.log('Starting JSX loading...');
            await loadJSXWithRetry(this);

        } catch (error) {
            console.error('Failed to initialize SlateBuilderCEP:', error);
            this.showMessage('Extension initialization failed: ' + error.message, 'error');
        }
    }

    getNodeModule(name) {
        return getNodeModule(name, this);
    }

    normalizeExtensionPath(rawPath) {
        return normalizeExtensionPath(rawPath);
    }

    getExtensionRoot() {
        return getExtensionRoot(this);
    }

    ensureDirectory(dirPath) {
        return ensureDirectory(dirPath, this);
    }

    joinPath(...parts) {
        return joinPath(this, ...parts);
    }

    readFileBinary(pathname) {
        return readFileBinary(pathname, this);
    }

    writeFileBinary(pathname, buffer) {
        return writeFileBinary(pathname, buffer, this);
    }

    pathExists(pathname) {
        return pathExists(pathname, this);
    }
    
    // JSX loading delegated to extracted module

    // JSX loading delegated to extracted module  
    
    initializeUI() {
        const importBtn = getElement(DOM_IDS.importBtn);
        const parseBtn = getElement('parseBtn'); // Keep as-is since not in DOM_IDS yet
        const buildBtn = getElement(DOM_IDS.buildBtn);
        const testJsxBtn = getElement('testJsxBtn');
        const testMogrtBtn = getElement('testMogrtBtn');
        const testToneBtn = getElement('testToneBtn');
        const testBlackBtn = getElement('testBlackBtn');

        if (importBtn) importBtn.onclick = () => this.importCSV();
        if (parseBtn) parseBtn.onclick = () => this.parseInput();
        if (buildBtn) buildBtn.onclick = () => this.buildSlates();
        if (testJsxBtn) testJsxBtn.onclick = () => this.testJSXConnection();
        if (testMogrtBtn) testMogrtBtn.onclick = () => this.testMogrtImport();
        if (testToneBtn) testToneBtn.onclick = () => this.testToneImport();
        if (testBlackBtn) testBlackBtn.onclick = () => this.testBlackVideo();

        // Keep preview responsive
        window.addEventListener('resize', () => updatePreview(this));
    }

    showMessage(message, type = 'info') {
        const messageArea = getElement(DOM_IDS.messageArea);
        // Render message
        messageArea.innerHTML = '';
        const span = document.createElement('span');
        span.textContent = message + ' ';
        messageArea.appendChild(span);
        messageArea.className = type;
        messageArea.style.display = 'block';
        
        if (type === 'success') {
            setTimeout(() => {
                messageArea.style.display = 'none';
            }, 4000);
        }
    }

    
    importCSV() {
        handleImportClick(this);
    }
    
    parseInput() {
        handleParseInput(this);
        resetSlateIndex(this);
        updatePreview(this);
    }

    syncTimelineDefaultsFromSequence() {
        syncTimelineDefaultsFromSequence(this);
    }

    getMogrtAbsolutePath() {
        return window.AssetResolver.resolveMogrtPath(this.cs);
    }
    
    buildSlates() {
        handleBuildClick(this);
    }
    
    testJSXConnection() {
        debugLog('Testing JSX connection...');
        debugLog('CSInterface available: ' + !!this.cs);
        debugLog('CSInterface type: ' + typeof this.cs);
        
        if (!this.cs) {
            debugLog('❌ CSInterface not available');
            this.showMessage('❌ CSInterface not available', 'error');
            return;
        }
        
        // Test if evalScript method exists
        if (!this.cs.evalScript) {
            debugLog('❌ evalScript method not available');
            this.showMessage('❌ evalScript method not available', 'error');
            return;
        }
        
        debugLog('Testing basic ExtendScript...');
        this.showMessage('Testing ExtendScript engine...', 'info');
        
        // First test basic ExtendScript
        this.cs.evalScript('1 + 1', (result) => {
            debugLog('Basic ExtendScript result: ' + result + ' (type: ' + typeof result + ')');
            
            if (result === '2') {
                debugLog('✅ ExtendScript working!');
                this.showMessage('✅ ExtendScript working: ' + result, 'success');
                
                // If basic works, try our function
                debugLog('Testing custom JSX functions...');
                const CallJsx = window.CallJsx;
                CallJsx.testJSXBridge(this.cs, (result2) => {
                    debugLog('JSX Bridge result: ' + result2);
                    this.showMessage('JSX Test: ' + result2, 'info');
                });
            } else {
                debugLog('❌ ExtendScript failed: ' + result);
                this.showMessage('❌ ExtendScript failed: ' + result, 'error');
            }
        });
    }
    
    testMogrtImport() {
        const CallJsx = window.CallJsx;
        CallJsx.testMogrtImport(this.cs, (result) => {
            console.log('MOGRT Import Test Result:', result);
            this.showMessage('MOGRT Test: ' + result, 'info');
        });
    }

    testToneImport() {
        const CallJsx = window.CallJsx;
        CallJsx.testToneImport(this.cs, (result) => {
            console.log('Tone Import Test Result:', result);
            this.showMessage('Tone Test: ' + result, 'info');
        });
    }

    testBlackVideo() {
        const CallJsx = window.CallJsx;
        CallJsx.testBlackVideo(this.cs, (result) => {
            console.log('Black Video Test Result:', result);
            this.showMessage('Black Video Test: ' + result, 'info');
        });
    }
    
    async buildSlatesDirectly() {
        return buildSlatesDirectly(this);
    }
    
    loadLogo() {
        loadLogo(this);
    }

    handleLogoSelection(absolutePath) {
        handleLogoSelection(absolutePath, this);
        updatePreview(this);
    }

    persistLogoMetadata() {
        persistLogoMetadata(this);
    }

    refreshLogoPreview(info) {
        refreshLogoPreview(info, this);
    }

    extractEmbeddedLogo() {
        return extractEmbeddedLogo(this);
    }

    collectTemplateSettings() {
        return collectTemplateSettings(this);
    }

    saveTemplate() {
        saveTemplate(this);
        this.persistLogoMetadata();
    }

    loadExistingLogo() {
        loadExistingLogo(this);
    }

    loadSavedSettings(options = {}) {
        loadSavedSettings(this, options);
        updatePreview(this);
    }

    nextSlate() {
        nextSlate(this);
    }

    prevSlate() {
        prevSlate(this);
    }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.slateBuilderInstance = new SlateBuilderCEP();
    });
} else {
    window.slateBuilderInstance = new SlateBuilderCEP();
}