console.log('Slate Builder CEP Loading...');

class SlateBuilderCEP {
    constructor() {
        this.parsedData = null;
        this.mogrtDefaults = null;
        this.jsxReady = false;
        this.currentSlateIndex = 0; // Current preview slate index
        this.logoFile = null; // Cached logo metadata
        this.cachedExtensionPath = null;
        this.nodeCache = {};
        this.defaultLogoDataURI = null;
        this.embeddedLogoInfo = null;
        this.latestDiagnosticsLog = '';
        
        // Wait for CEP to be available before initializing CSInterface
        this.waitForCEP().then(() => {
            try {
                console.log('CEP ready, initializing CSInterface...');
                this.cs = new CSInterface();
                this.jsxBridge = new JSXBridge(this.cs);
                
                console.log('CSInterface created, starting extension initialization...');
                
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
        return new Promise((resolve) => {
            const checkCEP = () => {
                if (window.__adobe_cep__ && typeof CSInterface === 'function') {
                    console.log('CEP is ready');
                    resolve();
                } else {
                    console.log('Waiting for CEP...');
                    setTimeout(checkCEP, 100);
                }
            };
            checkCEP();
        });
    }
    
    async initializeExtension() {
        try {
            console.log('Starting CEP extension initialization...');

            // Initialize UI immediately so buttons work even if JSX load fails
            this.initializeUI();
            this.loadSavedSettings();
            if (!this.logoFile) {
                this.loadExistingLogo();
            }

            // First paint of preview once controls exist
            setTimeout(() => this.updatePreview(), 150);

            // For Premiere Pro 2025, use injection as primary method (most reliable)
            console.log('Using injection method as primary for Premiere Pro 2025...');
            this.injectJSXFromFiles()
                .then(() => {
                    this.jsxReady = true;
                    console.log('✅ JSX files injected successfully (primary method)');
                    this.showMessage('JSX functions loaded successfully', 'success');
                })
                .catch(async (error) => {
                    console.warn('File injection failed, trying direct function injection:', error);
                    try {
                        await this.injectCriticalFunctions();
                        this.jsxReady = true;
                        console.log('✅ Critical functions injected directly (fallback)');
                        this.showMessage('JSX functions loaded (limited mode)', 'info');
                    } catch (e) {
                        console.warn('Direct injection failed, trying robust loader:', e);
                        try {
                            await this.loadJSXFilesRobust();
                            this.jsxReady = true;
                            console.log('✅ JSX files loaded via robust loader (last resort)');
                            this.showMessage('JSX functions loaded (compatibility mode)', 'info');
                        } catch (e2) {
                            console.error('All JSX loading methods failed:', e2);
                            this.showMessage('JSX load failed. Extension will run in limited mode.', 'error');
                        }
                    }
                });

            console.log('SlateBuilderCEP UI initialized');
        } catch (error) {
            console.error('Failed to initialize SlateBuilderCEP:', error);
            this.showMessage('Extension initialization failed: ' + error.message, 'error');
        }
    }

    getNodeModule(name) {
        if (!name) return null;
        if (this.nodeCache && this.nodeCache[name]) {
            return this.nodeCache[name];
        }

        try {
            if (window.require) {
                const mod = window.require(name);
                if (mod) {
                    this.nodeCache[name] = mod;
                    return mod;
                }
            }
        } catch (error) {
            console.warn(`Node module '${name}' unavailable:`, error);
        }
        return null;
    }

    normalizeExtensionPath(rawPath) {
        if (!rawPath) return '';
        let normalized = String(rawPath);
        if (normalized.indexOf('file://') === 0) {
            normalized = normalized.replace(/^file:\/\//, '');
        }
        try {
            normalized = decodeURI(normalized);
        } catch (e) {
            // Leave as-is if decoding fails
        }
        return normalized;
    }

    getExtensionRoot() {
        if (this.cachedExtensionPath) {
            return this.cachedExtensionPath;
        }
        try {
            const rawPath = this.cs.getSystemPath(this.cs.SystemPath.EXTENSION);
            this.cachedExtensionPath = this.normalizeExtensionPath(rawPath);
            return this.cachedExtensionPath;
        } catch (error) {
            console.warn('Failed to resolve extension root:', error);
            return '';
        }
    }

    ensureDirectory(dirPath) {
        if (!dirPath) return false;
        const fs = this.getNodeModule('fs');
        if (!fs) return false;
        try {
            if (!fs.existsSync(dirPath)) {
                fs.mkdirSync(dirPath, { recursive: true });
            }
            return true;
        } catch (error) {
            console.warn('Failed to ensure directory:', dirPath, error);
            return false;
        }
    }

    joinPath(...parts) {
        const path = this.getNodeModule('path');
        if (path) {
            return path.join.apply(path, parts);
        }
        return parts.join('/');
    }

    readFileBinary(pathname) {
        const fs = this.getNodeModule('fs');
        if (!fs) return null;
        try {
            return fs.readFileSync(pathname);
        } catch (error) {
            console.warn('Failed to read file:', pathname, error);
            return null;
        }
    }

    writeFileBinary(pathname, buffer) {
        const fs = this.getNodeModule('fs');
        if (!fs) return false;
        try {
            fs.writeFileSync(pathname, buffer);
            return true;
        } catch (error) {
            console.warn('Failed to write file:', pathname, error);
            return false;
        }
    }

    pathExists(pathname) {
        const fs = this.getNodeModule('fs');
        if (!fs) return false;
        try {
            return fs.existsSync(pathname);
        } catch (_) {
            return false;
        }
    }
    
    async loadJSXFiles() {
        console.log('Loading JSX files with proper path escaping...');
        
        // Get extension path and normalize (strip file://, decode %20)  
        const cs = this.cs;
        const rawExtPath = cs.getSystemPath(cs.SystemPath.EXTENSION);
        const normalizePath = (p) => {
            try {
                if (p && p.indexOf('file://') === 0) {
                    // Remove scheme and decode URI components
                    const noScheme = p.replace(/^file:\/\//, '');
                    return decodeURI(noScheme);
                }
                return decodeURI(p || '');
            } catch (e) {
                return p || '';
            }
        };
        const extPath = normalizePath(rawExtPath);
        const jsxDir = (extPath.endsWith('/') ? extPath : extPath + '/') + "jsx/";
        console.log('JSX directory (raw):', rawExtPath);
        console.log('JSX directory (normalized):', jsxDir);
        
        // Escape function for paths (handles spaces and quotes on macOS)
        const escapePath = (path) => path.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
        
        // Test if buildSlatesInTimeline function already exists
        console.log('Testing if JSX functions already exist...');
        const functionsExist = await new Promise((resolve) => {
            cs.evalScript('typeof buildSlatesInTimeline', (result) => {
                console.log('buildSlatesInTimeline type:', result);
                resolve(result === 'function');
            });
        });
        
        if (functionsExist) {
            console.log('✅ JSX functions already loaded');
            return;
        }
        
        // JSX files to load in dependency order
        const jsxFiles = ['utils.jsx', 'test.jsx', 'parseInput.jsx', 'buildSlates.jsx'];
        const loadErrors = [];
        
        // Load each JSX file with proper path escaping
        for (const filename of jsxFiles) {
            const fullPath = jsxDir + filename;
            const safePath = escapePath(fullPath);
            
            await new Promise((resolve) => {
                console.log(`Loading ${filename} from: ${fullPath}`);
                cs.evalScript(`$.evalFile("${safePath}")`, (result) => {
                    console.log(`${filename} load result:`, result);
                    if (result === "EvalScript error.") {
                        console.error(`❌ Failed to load ${filename} - check path and syntax`);
                        loadErrors.push(filename);
                        resolve();
                    } else {
                        console.log(`✅ Loaded ${filename} successfully`);
                        resolve();
                    }
                });
            });
        }
        
        // Verify buildSlatesInTimeline is now available
        const loaded = await new Promise((resolve) => {
            cs.evalScript('typeof buildSlatesInTimeline', (result) => {
                console.log('Final check - buildSlatesInTimeline type:', result);
                resolve(result === 'function');
            });
        });
        
        if (!loaded) {
            // Check for parseInput as a useful partial success
            const parseLoaded = await new Promise((resolve) => {
                cs.evalScript('typeof parseInput', (result) => resolve(result === 'function'));
            });
            if (parseLoaded) {
                console.warn('buildSlatesInTimeline not found, but parseInput is available.');
            } else {
                console.warn('Neither buildSlatesInTimeline nor parseInput are available.');
            }
            if (loadErrors.length) {
                const first = loadErrors[0];
                const hintPath = jsxDir + first;
                this.showMessage(`JSX load warnings: ${loadErrors.join(', ')}. First missing/failed: ${hintPath}`, 'error');
                console.log('JSX resolved directory:', jsxDir);
            }
        } else {
            console.log('✅ All JSX files loaded successfully');
        }
    }

    // Robust loader that handles file:// URLs and %20 in paths within ExtendScript itself
    async loadJSXFilesRobust() {
        console.log('Loading JSX files (robust)...');
        const cs = this.cs;
        // Reuse normalized dir calculation
        const rawExtPath = cs.getSystemPath(cs.SystemPath.EXTENSION);
        const normalizePath = (p) => {
            try {
                if (p && p.indexOf('file://') === 0) {
                    const noScheme = p.replace(/^file:\/\//, '');
                    return decodeURI(noScheme);
                }
                return decodeURI(p || '');
            } catch (e) {
                return p || '';
            }
        };
        const extPath = normalizePath(rawExtPath);
        const jsxDir = (extPath.endsWith('/') ? extPath : extPath + '/') + 'jsx/';
        console.log('JSX directory (robust):', jsxDir);

        const jsxFiles = ['utils.jsx', 'test.jsx', 'parseInput.jsx', 'buildSlates.jsx'];
        const loadErrors = [];

        for (const filename of jsxFiles) {
            const fullPath = jsxDir + filename;
            await new Promise((resolve) => {
                const encoded = fullPath.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
                const script = `
                    (function(){
                        try {
                            var p = '${encoded}';
                            if (p.indexOf('file://') === 0) {
                                p = decodeURI(p.replace(/^file:\\/\//, ''));
                            } else {
                                p = decodeURI(p);
                            }
                            var f = new File(p);
                            if (!f || !f.exists) { return 'FILE_NOT_FOUND:' + p; }
                            $.evalFile(f);
                            return 'OK';
                        } catch (e) { return 'ERROR:' + e.toString(); }
                    })();
                `;
                cs.evalScript(script, (result) => {
                    console.log(`${filename} load result:`, result);
                    if (!result || result === 'EvalScript error.' || result.indexOf('ERROR:') === 0 || result.indexOf('FILE_NOT_FOUND:') === 0) {
                        loadErrors.push(filename);
                        try { this.diagLog && this.diagLog(`JSX robust load ${filename}: ${result || 'no result'}`); } catch(_) {}
                    } else {
                        try { this.diagLog && this.diagLog(`JSX robust load ${filename}: OK`); } catch(_) {}
                    }
                    resolve();
                });
            });
        }

        const okBuild = await new Promise((resolve) => cs.evalScript('typeof buildSlatesInTimeline', (r) => resolve(r === 'function')));
        const okParse = await new Promise((resolve) => cs.evalScript('typeof parseInput', (r) => resolve(r === 'function')));

        if (!okBuild && !okParse) {
            const msg = `JSX load warnings: ${loadErrors.join(', ')}. First missing/failed: ${jsxDir + (loadErrors[0] || '')}`;
            this.showMessage(msg, 'error');
            try { this.diagLog && this.diagLog('Robust loader summary: ' + msg); } catch(_) {}
            throw new Error('JSX failed to load');
        }

        console.log('✅ Robust JSX load completed');
    }

    // Last‑resort loader: read JSX files in the panel (CEP fs or Node fs) and eval as text in ExtendScript
    async injectJSXFromFiles() {
        console.log('Injecting JSX by reading files and evaluating source...');
        const cs = this.cs;

        // Resolve folder path
        const rawExtPath = cs.getSystemPath(cs.SystemPath.EXTENSION);
        const normalizePath = (p) => {
            try { return decodeURI((p || '').replace(/^file:\/\//, '')); } catch (_) { return p || ''; }
        };
        const extPath = normalizePath(rawExtPath);
        const jsxDir = (extPath.endsWith('/') ? extPath : extPath + '/') + 'jsx/';

        const jsxFiles = ['utils.jsx', 'test.jsx', 'parseInput.jsx', 'buildSlates.jsx'];

        // Reader that works with either CEP fs or Node fs
        const readTextFile = (absPath) => new Promise((resolve, reject) => {
            try {
                if (window.cep && window.cep.fs && window.cep.fs.readFile) {
                    const res = window.cep.fs.readFile(absPath);
                    if (res.err === 0) return resolve(res.data);
                    return reject(new Error('CEP fs error ' + res.err + ' for ' + absPath));
                }
            } catch (_) {}
            try {
                const fs = window.require ? window.require('fs') : null;
                if (fs && fs.readFile) {
                    fs.readFile(absPath, { encoding: 'utf8' }, (err, data) => {
                        if (err) reject(err); else resolve(data);
                    });
                    return;
                }
            } catch (e2) { return reject(e2); }
            reject(new Error('No filesystem API available to read ' + absPath));
        });

        // Eval a code block inside ExtendScript engine
        const evalCode = (code, label) => new Promise((resolve, reject) => {
            const safe = JSON.stringify(String(code)); // escape for embedding
            const script = `
                (function(){
                    try { eval(${safe}); return 'OK'; }
                    catch (e) { return 'ERROR:' + e.toString(); }
                })();`;
            cs.evalScript(script, (result) => {
                console.log(label + ' injection result:', result);
                if (!result || result === 'EvalScript error.' || String(result).indexOf('ERROR:') === 0) {
                    reject(new Error(label + ' injection failed: ' + result));
                } else { resolve(); }
            });
        });

        for (const filename of jsxFiles) {
            const path = jsxDir + filename;
            const code = await readTextFile(path);
            await evalCode(code, filename);
        }

        // Verify
        const okBuild = await new Promise((resolve) => cs.evalScript('typeof buildSlatesInTimeline', (r) => resolve(r === 'function')));
        const okParse = await new Promise((resolve) => cs.evalScript('typeof parseInput', (r) => resolve(r === 'function')));
        if (!okBuild && !okParse) {
            throw new Error('Injected JSX functions not available');
        }

        console.log('✅ JSX injection fallback completed');
    }
    
    async injectCriticalFunctions() {
        console.log('Injecting critical functions directly as strings...');
        // Inject the critical parseInput function directly
        const parseInputCode = `
function parseInput(text, kind, globals) {
    try {
        $.writeln("=== parseInput JSX START ===");
        text = String(text || "");
        kind = String(kind || "");
        globals = globals || {};
        
        if (text.length === 0) {
            throw "Input text cannot be empty";
        }
        
        var g = globals;
        var project = String(g.project || "").trim();
        var evs = String(g.evs || "").trim(); 
        var music = String(g.music || "").trim();

        if ((kind || "").toLowerCase() === "csv") {
            var rows = csvRows(text);
            if (!rows.length) throw "Empty CSV";
            
            var hdr = rows[0].map(function(h) { return String(h || "").toUpperCase(); });
            var idx = {
                DATE: hdr.indexOf("DATE"), 
                DESC: hdr.indexOf("DESCRIPTION"), 
                EVS: hdr.indexOf("EVS"), 
                MUSIC: hdr.indexOf("MUSIC"), 
                MATCHUP: hdr.indexOf("MATCHUP")
            };
            
            var data = rows.slice(1);
            var items = [];
            
            for (var i = 0; i < data.length; i++) {
                var r = data[i];
                var desc = idx.DESC >= 0 ? (r[idx.DESC] || "") : (r[0] || "");
                var evsCell = idx.EVS >= 0 ? (r[idx.EVS] || "") : "";
                var musCell = idx.MUSIC >= 0 ? (r[idx.MUSIC] || "") : "";
                var dateCell = idx.DATE >= 0 ? (r[idx.DATE] || "") : "";
                
                items.push({ 
                    project: project, 
                    title: desc, 
                    evs: evsCell || evs, 
                    music: musCell || music, 
                    date: dateCell 
                });
            }
            
            return JSON.stringify({
                ok: true, 
                data: { project: project, evs: evs, music: music, items: items }
            });
            
        } else {
            var lines = text.replace(/\\r\\n/g, "\\n").replace(/\\r/g, "\\n").split("\\n");
            lines = lines.map(function(l) { 
                return String(l || "").trim(); 
            }).filter(function(l) { return l.length > 0; });
            
            var items;
            if (lines.length === 1) {
                items = [{
                    project: project || "Project Name", 
                    title: lines[0], 
                    evs: evs || "EVS Name", 
                    music: music || "Music Cut", 
                    date: null
                }];
            } else if (lines.length >= 3) {
                project = lines[0]; 
                evs = lines[1]; 
                music = lines[2];
                items = lines.slice(3).map(function(t) { 
                    return {
                        project: project, 
                        title: t, 
                        evs: evs, 
                        music: music, 
                        date: null
                    }; 
                });
            } else {
                throw "For text input: use either 1 line (title only) or 3+ lines (Project, EVS, Music, then titles)";
            }
            
            return JSON.stringify({
                ok: true, 
                data: { project: project, evs: evs, music: music, items: items }
            });
        }
    } catch(e) { 
        return JSON.stringify({ok: false, error: String(e)}); 
    }
}

function csvRows(t) {
    var lines = t.replace(/\\r\\n/g, "\\n").replace(/\\r/g, "\\n").split("\\n");
    var rows = [];
    for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        if (line && String(line || "").trim()) {
            var cells = parseCSVLine(line);
            rows.push(cells);
        }
    }
    return rows;
}

function parseCSVLine(line) {
    var result = [];
    var current = '';
    var inQuotes = false;
    var i = 0;
    
    while (i < line.length) {
        var char = line[i];
        var nextChar = line[i + 1];
        
        if (char === '"') {
            if (inQuotes && nextChar === '"') {
                current += '"';
                i += 2;
                continue;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            result.push(String(current || "").trim());
            current = '';
        } else {
            current += char;
        }
        i++;
    }
    
    result.push(String(current || "").trim());
    return result;
}

function testJSX() {
    return JSON.stringify({ok: true, message: "JSX is working"});
}

function testBuildSingleSlate() {
    try {
        $.writeln("=== TEST BUILD SINGLE SLATE ===");
        
        // Check project status
        if (!app.project) {
            return JSON.stringify({ok: false, error: "No project open"});
        }
        if (!app.project.activeSequence) {
            return JSON.stringify({ok: false, error: "No active sequence"});
        }
        
        $.writeln("Project and sequence OK");
        
        // Test data
        var testData = {
            parsedData: {
                type: 'smart',
                project: 'TEST PROJECT',
                evs: 'TEST EVS',
                music: 'TEST MUSIC',
                items: [{
                    title: 'Test Slate Title',
                    evs: 'TEST EVS',
                    music: 'TEST MUSIC',
                    date: '9/15/2025',
                    project: 'TEST PROJECT'
                }]
            },
            slateDuration: 5,
            blackDuration: 5,
            mogrtPath: null
        };
        
        $.writeln("Test data prepared");
        
        // Try to build just one slate
        var result = buildSlatesInTimeline(JSON.stringify(testData));
        $.writeln("Build result: " + result);
        
        return result;
        
    } catch(e) {
        $.writeln("Error in testBuildSingleSlate: " + e.toString());
        return JSON.stringify({ok: false, error: String(e)});
    }
}
        `;
        
        await new Promise((resolve) => {
            console.log('Injecting parseInput function directly...');
            this.cs.evalScript(parseInputCode, (result) => {
                console.log('Direct injection result:', result);
                resolve();
            });
        });
        
        // Final test
        await new Promise((resolve) => {
            this.cs.evalScript('typeof parseInput', (result) => {
                if (result === 'function') {
                    console.log('✅ parseInput function now available via direct injection');
                } else {
                    console.error('❌ Direct injection failed too');
                }
                resolve();
            });
        });
    }
    
    async testJSXFunctions() {
        console.log('Testing JSX function availability...');
        
        const testFunctions = ['parseInput', 'testJSX', 'buildSlates'];
        
        for (const funcName of testFunctions) {
            await new Promise((resolve) => {
                this.cs.evalScript(`typeof ${funcName}`, (result) => {
                    if (result === 'function') {
                        console.log(`✅ ${funcName} function available`);
                    } else {
                        console.error(`❌ ${funcName} function not available (type: ${result})`);
                    }
                    resolve();
                });
            });
        }
    }
    
    initializeUI() {
        const importBtn = document.getElementById('importBtn');
        const parseBtn = document.getElementById('parseBtn');
        const buildBtn = document.getElementById('buildBtn');

        if (importBtn) importBtn.onclick = () => this.importCSV();
        if (parseBtn) parseBtn.onclick = () => this.parseInput();
        if (buildBtn) buildBtn.onclick = () => this.buildSlates();
        const diagTop = document.getElementById('diagToggleTopBtn');
        if (diagTop) diagTop.onclick = () => { this.scrollToDiagnostics(); };
        
        // Add test build button for debugging
        const testBuildBtn = document.createElement('button');
        testBuildBtn.textContent = 'Test Build Single Slate';
        testBuildBtn.style.backgroundColor = '#ff6b35';
        testBuildBtn.style.margin = '5px';
        testBuildBtn.onclick = () => this.testBuildSingleSlate();
        
        // Add simple ExtendScript test button
        const testESBtn = document.createElement('button');
        testESBtn.textContent = 'Test ExtendScript';
        testESBtn.style.backgroundColor = '#ff0066';
        testESBtn.style.margin = '5px';
        testESBtn.onclick = () => this.testExtendScriptBasic();
        
        const controls = document.querySelector('.controls');
        if (controls) {
            controls.appendChild(testBuildBtn);
            controls.appendChild(testESBtn);
        }
        
        // Logo controls
        document.getElementById('loadLogoBtn').onclick = () => this.loadLogo();
        document.getElementById('saveTemplateBtn').onclick = () => this.saveTemplate();
        
        // Slider controls
        this.initializeSliders();
        
        // Color picker controls
        this.initializeColorPickers();
        
        // Text controls
        this.initializeTextControls();

        // Keep preview responsive
        window.addEventListener('resize', () => this.updatePreview());

        // Diagnostics hooks
        this.initializeDiagnostics();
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
        // Render message and add diagnostics quick-action on errors
        messageArea.innerHTML = '';
        const span = document.createElement('span');
        span.textContent = message + ' ';
        messageArea.appendChild(span);
        if (type === 'error') {
            const btn = document.createElement('button');
            btn.textContent = 'Run Diagnostics';
            btn.className = 'small-btn';
            btn.style.marginLeft = '8px';
            btn.onclick = () => { this.scrollToDiagnostics(); this.runDiagnosticsSelfTest(); };
            messageArea.appendChild(btn);

            if (this.latestDiagnosticsLog) {
                const viewBtn = document.createElement('button');
                viewBtn.textContent = 'View Log';
                viewBtn.className = 'small-btn';
                viewBtn.style.marginLeft = '8px';
                viewBtn.onclick = () => this.openDiagnosticsWindow();
                messageArea.appendChild(viewBtn);

                const copyBtn = document.createElement('button');
                copyBtn.textContent = 'Copy Log';
                copyBtn.className = 'small-btn';
                copyBtn.style.marginLeft = '8px';
                copyBtn.onclick = () => this.copyDiagnosticsToClipboard(this.latestDiagnosticsLog);
                messageArea.appendChild(copyBtn);
            }
        }
        messageArea.className = type;
        messageArea.style.display = 'block';
        
        if (type === 'success') {
            setTimeout(() => {
                messageArea.style.display = 'none';
            }, 4000);
        }
    }

    scrollToDiagnostics() {
        const el = document.getElementById('diagnosticsSection');
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
        
        // Use the working UXP parsing logic directly in JavaScript
        try {
            const isCSV = inputText.includes(',') || inputText.includes(';');
            let parsed;

            if (isCSV) {
                parsed = this.parseCSVData(inputText);
            } else {
                parsed = this.parseTxtData(inputText);
            }

            const validationErrors = this.validateParsedInput(parsed);
            if (validationErrors.length > 0) {
                this.showMessage(`Parse errors: ${validationErrors.join(', ')}`, 'error');
                this.parsedData = null;
                document.getElementById('buildBtn').disabled = true;
                return;
            }

            // Convert to CEP format - NO DEFAULT VALUES, use blanks
            const normalizedItems = parsed.titles.map((titleObj) => {
                if (typeof titleObj === 'string') {
                    return {
                        title: titleObj,
                        evs: parsed.evs || '',
                        music: parsed.music || '',
                        date: '',
                        project: parsed.project || ''
                    };
                }
                return {
                    title: titleObj.title,
                    evs: titleObj.evs || parsed.evs || '',
                    music: titleObj.music || parsed.music || '',
                    date: titleObj.date || '',
                    project: parsed.project || ''
                };
            });

            this.parsedData = {
                project: parsed.project || '',
                evs: parsed.evs || '',
                music: parsed.music || '',
                type: isCSV ? 'csv' : 'smart',
                items: normalizedItems,
                titles: normalizedItems, // Maintain compatibility with legacy JSX expectations
                hasDetailedData: parsed.hasDetailedData === true
            };

            const itemCount = this.parsedData.items.length;
            this.showMessage(`Parsed ${itemCount} slates successfully (${isCSV ? 'CSV' : 'TXT'})`, 'success');
            document.getElementById('buildBtn').disabled = false;
            this.resetSlateIndex(); // Reset to first slate
            this.updatePreview();

        } catch (error) {
            console.error('Parse error:', error);
            this.showMessage(`Parse error: ${error.message}`, 'error');
            this.parsedData = null;
            document.getElementById('buildBtn').disabled = true;
        }
    }

    // ---------- Diagnostics UI ----------
    initializeDiagnostics() {
        const byId = (id) => document.getElementById(id);
        const btnSelf = byId('diagSelfTestBtn');
        const btnLoad = byId('diagLoadJSXBtn');
        const btnInject = byId('diagInjectBtn');
        const btnFuncs = byId('diagFuncsBtn');
        const btnPaths = byId('diagPathsBtn');
        const btnProbes = byId('diagProbesBtn');
        const btnHost = byId('diagHostBtn');
        const btnLogPath = byId('diagLogPathBtn');
        const btnOpenLog = byId('diagOpenLogBtn');
        const btnCopy = byId('diagCopyBtn');
        const btnReadLog = byId('diagReadLogBtn');
        const btnBackTop = byId('diagBackTopBtn');
        const btnClear = byId('diagClearBtn');

        if (btnSelf) btnSelf.onclick = () => this.runDiagnosticsSelfTest();
        if (btnLoad) btnLoad.onclick = async () => {
            this.diagLog('Loading JSX (robust)...');
            try { await this.loadJSXFilesRobust(); this.diagLog('✅ Robust JSX load OK'); }
            catch (e) { this.diagLog('❌ Robust load failed: ' + e.message); }
        };
        if (btnInject) btnInject.onclick = async () => {
            this.diagLog('Injecting JSX fallback...');
            try { await this.injectJSXFromFiles(); this.diagLog('✅ Injection fallback OK'); }
            catch (e) { this.diagLog('❌ Injection failed: ' + e.message); }
        };
        if (btnFuncs) btnFuncs.onclick = () => this.reportJSXFunctions();
        if (btnPaths) btnPaths.onclick = () => this.reportPaths();
        if (btnProbes) btnProbes.onclick = () => this.runEngineProbes();
        if (btnHost) btnHost.onclick = () => this.reportHostInfo();
        if (btnLogPath) btnLogPath.onclick = () => this.showCEPLogPath();
        if (btnOpenLog) btnOpenLog.onclick = () => this.openCEPLog();
        if (btnCopy) btnCopy.onclick = () => this.copyDiagnostics();
        if (btnReadLog) btnReadLog.onclick = () => this.readCEPLog();
        if (btnBackTop) btnBackTop.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
        if (btnClear) btnClear.onclick = () => this.clearDiag();
    }

    diagLog(msg) {
        const el = document.getElementById('diagLog');
        if (!el) return;
        const ts = new Date().toISOString().substr(11,8);
        el.textContent += `[${ts}] ${msg}\n`;
        el.scrollTop = el.scrollHeight;
    }

    clearDiag() {
        const el = document.getElementById('diagLog');
        if (el) el.textContent = '';
    }

    reportPaths() {
        try {
            const rawExtPath = this.cs.getSystemPath(this.cs.SystemPath.EXTENSION);
            const normalizePath = (p) => { try { return decodeURI((p || '').replace(/^file:\/\//, '')); } catch (_) { return p || ''; } };
            const extPath = normalizePath(rawExtPath);
            const jsxDir = (extPath.endsWith('/') ? extPath : extPath + '/') + 'jsx/';
            this.diagLog('Extension path (raw): ' + rawExtPath);
            this.diagLog('Extension path (norm): ' + extPath);
            this.diagLog('JSX dir: ' + jsxDir);
        } catch (e) {
            this.diagLog('Path report error: ' + e.message);
        }
    }

    async reportJSXFunctions() {
        const funcs = ['parseInput', 'buildSlatesInTimeline', 'testJSX', 'testBuildSingleSlate'];
        for (const f of funcs) {
            await new Promise((resolve) => this.cs.evalScript(`typeof ${f}`, (r) => { this.diagLog(`${f}: ${r}`); resolve(); }));
        }
    }

    reportHostInfo() {
        try {
            const env = this.cs.getHostEnvironment && this.cs.getHostEnvironment();
            this.diagLog('Host env: ' + JSON.stringify(env));
        } catch (e) { this.diagLog('Host info error: ' + e.message); }
        try {
            // Prefer CSInterface wrapper; fallback to cep.versions or __adobe_cep__
            let api = this.cs.getAPIVersion ? this.cs.getAPIVersion() : null;
            if (!api && window.cep && window.cep.versions) {
                api = String(window.cep.versions.CEP || 'n/a');
            }
            if (!api && window.__adobe_cep__ && window.__adobe_cep__.getAPIVersion) {
                api = window.__adobe_cep__.getAPIVersion();
            }
            this.diagLog('CEP API version: ' + (api || 'n/a'));
        } catch (e) { this.diagLog('CEP API error: ' + e.message); }
    }

    getCEPLogPath() {
        // Compose CEPHtmlEngine log path robustly across hosts
        const env = this.cs.getHostEnvironment ? this.cs.getHostEnvironment() : null;
        const appVer = env && env.appVersion ? env.appVersion : '0.0.0';
        // Derive home dir from extension path if Node is unavailable
        const rawExt = this.cs.getSystemPath(this.cs.SystemPath.EXTENSION) || '';
        const normExt = String(rawExt).replace(/^file:\/\//,'');
        const segs = normExt.split('/');
        const home = segs.length > 2 ? ('/' + segs[1] + '/' + segs[2]) : '~';
        // Prefer CSInterface wrapper for API version
        let api = '12.0.0';
        try { api = (this.cs.getAPIVersion && this.cs.getAPIVersion()) || api; } catch(_) {}
        const apiMajor = String(api).split('.')[0] || '12';
        // Example: ~/Library/Logs/CSXS/CEPHtmlEngine12-PPRO-25.3.0-com.slatebuilder.panel.log
        const path = `${home}/Library/Logs/CSXS/CEPHtmlEngine${apiMajor}-PPRO-${appVer}-com.slatebuilder.panel.log`;
        return path;
    }

    showCEPLogPath() {
        const p = this.getCEPLogPath();
        this.diagLog('CEP log path: ' + p);
        this.showMessage('CEP log path shown in diagnostics', 'info');
    }

    openCEPLog() {
        const p = this.getCEPLogPath();
        try {
            const url = 'file://' + p.replace(/ /g, '%20');
            // Prefer cep.util if available (CEP 8+)
            if (window.cep && window.cep.util && typeof window.cep.util.openURLInDefaultBrowser === 'function') {
                window.cep.util.openURLInDefaultBrowser(url);
                this.diagLog('Opening via cep.util: ' + url);
            } else if (window.__adobe_cep__ && typeof window.__adobe_cep__.openURLInDefaultBrowser === 'function') {
                window.__adobe_cep__.openURLInDefaultBrowser(url);
                this.diagLog('Opening via __adobe_cep__: ' + url);
            } else {
                this.diagLog('openURLInDefaultBrowser not available');
            }
        } catch (e) { this.diagLog('Open log error: ' + e.message); }
    }

    copyDiagnostics() {
        const el = document.getElementById('diagLog');
        if (!el) return;
        const text = el.textContent || '';
        const done = () => { this.showMessage('Diagnostics copied to clipboard', 'success'); };
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(done).catch(()=>this.fallbackCopy(text, done));
            } else {
                this.fallbackCopy(text, done);
            }
        } catch (_) { this.fallbackCopy(text, done); }
    }

    fallbackCopy(text, cb) {
        try {
            const ta = document.createElement('textarea');
            ta.value = text; ta.style.position='fixed'; ta.style.opacity='0';
            document.body.appendChild(ta); ta.select(); document.execCommand('copy');
            document.body.removeChild(ta); cb();
        } catch (e) { this.diagLog('Clipboard copy failed: ' + e.message); }
    }

    copyDiagnosticsToClipboard(content) {
        const text = typeof content === 'string' ? content : String(content || '');
        if (!text) {
            this.diagLog('Diagnostics copy requested but log is empty.');
            return;
        }
        const notify = () => this.showMessage('Diagnostics log copied to clipboard', 'info');
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(notify).catch(() => this.fallbackCopy(text, notify));
            } else {
                this.fallbackCopy(text, notify);
            }
        } catch (_) {
            this.fallbackCopy(text, notify);
        }
    }

    readCEPLog() {
        const path = this.getCEPLogPath();
        this.diagLog('Reading CEP log: ' + path);
        const print = (data) => {
            if (!data) { this.diagLog('No data read from log'); return; }
            const lines = String(data).split(/\r?\n/);
            const tail = lines.slice(Math.max(0, lines.length - 100));
            this.diagLog('--- CEP LOG (last 100 lines) ---');
            tail.forEach(l => this.diagLog(l));
            this.diagLog('--- END LOG ---');
        };
        try {
            if (window.cep && window.cep.fs && window.cep.fs.readFile) {
                const res = window.cep.fs.readFile(path);
                if (res.err === 0) return print(res.data);
                this.diagLog('CEP fs error: ' + res.err);
            }
        } catch (e) { this.diagLog('CEP fs read error: ' + e.message); }
        try {
            const fs = window.require && window.require('fs');
            if (fs) {
                fs.readFile(path, { encoding: 'utf8' }, (err, data) => {
                    if (err) this.diagLog('Node fs error: ' + err.message); else print(data);
                });
            }
        } catch (e2) { this.diagLog('Node fs read error: ' + e2.message); }
    }

    getMogrtAbsolutePath() {
        try {
            const rawExtPath = this.cs.getSystemPath(this.cs.SystemPath.EXTENSION) || '';
            const extPath = String(rawExtPath).replace(/^file:\/\//, '');
            // Default location where build script copies BLANK_SLATE.mogrt
            return (extPath.endsWith('/') ? extPath : extPath + '/') + 'mogrt/BLANK_SLATE.mogrt';
        } catch (_) { return ''; }
    }

    async runDiagnosticsSelfTest() {
        console.log('Running diagnostics self-test...');
        this.showMessage('Running diagnostics...', 'info');
        
        this.clearDiag();
        this.diagLog('Starting self-test...');
        this.diagLog('CEP present: ' + (!!window.__adobe_cep__));
        this.diagLog('CSInterface typeof: ' + typeof CSInterface);
        try { this.diagLog('API version: ' + (this.cs.getAPIVersion ? this.cs.getAPIVersion() : 'n/a')); } catch (e) { this.diagLog('API version error: ' + e.message); }

        this.reportPaths();

        // Check file presence using CEP fs if available
        try {
            const rawExt = this.cs.getSystemPath(this.cs.SystemPath.EXTENSION);
            const ext = decodeURI((rawExt || '').replace(/^file:\/\//, ''));
            const files = ['utils.jsx','test.jsx','parseInput.jsx','buildSlates.jsx'];
            const base = (ext.endsWith('/')?ext:ext+'/') + 'jsx/';
            if (window.cep && window.cep.fs && window.cep.fs.stat) {
                files.forEach(fn => {
                    const s = window.cep.fs.stat(base + fn);
                    this.diagLog(`fs.stat ${fn}: ${s.err === 0 ? 'exists' : 'missing ('+s.err+')'}`);
                });
            } else {
                this.diagLog('CEP fs API not available to stat files');
            }
        } catch (e) { this.diagLog('File stat error: ' + e.message); }

        // Simple engine test (use CSInterface wrapper so we pass engine name if supported)
        await new Promise((resolve)=> {
            try {
                this.cs.evalScript('try{(1+1).toString()}catch(e){"ERR:"+e}', (r)=>{ this.diagLog('ExtendScript (1+1) => ' + r); resolve(); });
            } catch (e) { this.diagLog('ExtendScript eval error: ' + e.message); resolve(); }
        });

        // Function availability
        await this.reportJSXFunctions();

        // If everything is EvalScript error, provide clear remediation steps
        const el = document.getElementById('diagLog');
        const txt = (el && el.textContent) || '';
        const allEvalErr = /EvalScript error\./g.test(txt) && !/function/g.test(txt);
        if (allEvalErr) {
            this.diagLog('Detected global ExtendScript failure. Showing remediation steps.');
            this.showBlockingAdvice();
        }

        this.diagLog('Self-test complete.');
    }

    showBlockingAdvice() {
        const steps = [
            'Premiere > Preferences > General > Enable Legacy CEP Extensions, then restart',
            'Try installing to system folder: /Library/Application Support/Adobe/CEP/extensions',
            'macOS (Apple Silicon): try launching Premiere using Rosetta (Get Info > Open using Rosetta), then test',
            'PlayerDebugMode already set; if still blocked, check Gatekeeper/Security preferences',
        ];
        this.showMessage('⚠️ Premiere is blocking ExtendScript. ' + steps.join(' | '), 'error');
        steps.forEach(s => this.diagLog('ADVICE: ' + s));
    }

    async runEngineProbes() {
        this.diagLog('Starting engine probes...');
        const probes = [
            {label: 'CS eval 2-arg', fn: (cb) => { try { window.__adobe_cep__.evalScript('2', (r)=>cb(null,r)); } catch(e){ cb(e); } }},
            {label: 'CS eval 3-arg (engine)', fn: (cb) => { try { window.__adobe_cep__.evalScript('2', (r)=>cb(null,r), 'slatebuilder'); } catch(e){ cb(e); } }},
            {label: 'Wrapper eval', fn: (cb) => { try { this.cs.evalScript('2', (r)=>cb(null,r)); } catch(e){ cb(e); } }},
            {label: '$.engineName', fn: (cb) => { this.cs.evalScript('try{$.engineName}catch(e){"ERR:"+e}', (r)=>cb(null,r)); }},
            {label: 'typeof app', fn: (cb) => { this.cs.evalScript('try{typeof app}catch(e){"ERR:"+e}', (r)=>cb(null,r)); }},
            {label: 'writeln ok', fn: (cb) => { this.cs.evalScript('try{$.writeln("ok");"ok"}catch(e){"ERR:"+e}', (r)=>cb(null,r)); }},
        ];
        for (const p of probes) {
            await new Promise((resolve)=>{
                p.fn((err,res)=>{ this.diagLog(`${p.label}: ${err?('ERR:'+err.message):res}`); resolve(); });
            });
        }
        this.diagLog('Engine probes complete.');
    }

    // Direct JavaScript parsing functions (from working UXP version)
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
        
        // Check if first line is a header (contains DATE, DESCRIPTION, etc.)
        const firstLine = parsedLines[0];
        const hasHeader = firstLine.some(cell => 
            cell.toUpperCase().includes('DATE') || 
            cell.toUpperCase().includes('DESCRIPTION') || 
            cell.toUpperCase().includes('MATCHUP')
        );

        let dataLines, headerIndexes;
        
        if (hasHeader) {
            // Parse with header
            const header = firstLine.map(h => h.toUpperCase());
            headerIndexes = {
                DATE: header.indexOf('DATE'),
                DESC: Math.max(header.indexOf('DESCRIPTION'), header.indexOf('MATCHUP')),
                EVS: header.indexOf('EVS'), 
                MUSIC: header.indexOf('MUSIC')
            };
            dataLines = parsedLines.slice(1);
        } else {
            // No header - assume: DATE, MATCHUP, DESCRIPTION, EVS, MUSIC
            headerIndexes = { DATE: 0, DESC: 2, EVS: 3, MUSIC: 4 };
            dataLines = parsedLines;
        }

        // Convert to title objects with proper field mapping
        const titles = [];
        dataLines.forEach((row, index) => {
            const desc = headerIndexes.DESC >= 0 ? (row[headerIndexes.DESC] || '') : (row[0] || '');
            const date = headerIndexes.DATE >= 0 ? (row[headerIndexes.DATE] || '') : '';
            const evs = headerIndexes.EVS >= 0 ? (row[headerIndexes.EVS] || '') : '';
            const music = headerIndexes.MUSIC >= 0 ? (row[headerIndexes.MUSIC] || '') : '';
            
            // Skip placeholder rows
            if (this.isPlaceholderRow(desc, date, evs)) {
                return; // Skip this row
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
            project: '',  // Will be filled from globals
            evs: '',      // Will be filled from globals  
            music: '',    // Will be filled from globals
            titles: titles,
            hasDetailedData: true  // Flag that this has per-item data
        };
    }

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
    }

    parseTxtData(content) {
        const cleanContent = this.stripBOM(content);
        const lines = cleanContent
            .split(/\r?\n/)
            .map(line => line.trim())
            .filter(line => line.length > 0);

        if (lines.length === 0) {
            throw new Error('Input cannot be empty');
        }

        // Handle single line input
        if (lines.length === 1) {
            return {
                project: 'Project Name',
                evs: 'EVS Name', 
                music: 'Music Cut',
                titles: [{ title: lines[0], date: '', evs: '', music: '' }],
                hasDetailedData: false
            };
        }

        // Handle multiple lines - first 3 are defaults, rest are titles
        let project = '', evs = '', music = '';
        let titleStart = 0;

        if (lines.length >= 3) {
            project = lines[0] || '';
            evs = lines[1] || '';  
            music = lines[2] || '';
            titleStart = 3;
        } else {
            titleStart = 0;  // All lines are titles
        }

        const titleLines = lines.slice(titleStart).filter(line => line.length > 0);
        const titles = titleLines.map(title => ({
            title: title,
            date: '',
            evs: evs,
            music: music
        }));

        return {
            project: project,
            evs: evs,
            music: music,
            titles: titles,
            hasDetailedData: false
        };
    }

    validateParsedInput(input) {
        const errors = [];

        // Only require that we have some content to work with
        if (!input.titles || input.titles.length === 0) {
            errors.push('At least one slate title is required');
        }

        // Check individual titles
        input.titles.forEach((item, index) => {
            if (!item.title || item.title.trim().length === 0) {
                errors.push(`Slate ${index + 1} is missing a title`);
            }
        });

        return errors;
    }

    stripBOM(content) {
        if (content.charCodeAt(0) === 0xfeff) {
            return content.substring(1);
        }
        return content;
    }
    
    // Check if row is a placeholder that should be skipped
    isPlaceholderRow(description, date, evs) {
        // Skip rows with placeholder dates like "x/xx/xxxx" 
        if (date && (date.includes('x/xx/xxxx') || date.includes('xx/xx/xx'))) {
            return true;
        }
        
        // Skip rows with placeholder descriptions
        if (description && (
            description.toUpperCase() === 'DESCRIPTION' ||
            description.toUpperCase() === 'PLACEHOLDER' ||
            description.trim() === ''
        )) {
            return true;
        }
        
        // Skip rows with placeholder EVS names
        if (evs && (
            evs.toUpperCase() === 'EVS_NAME' ||
            evs.toUpperCase() === 'EVS NAME'
        )) {
            return true;
        }
        
        return false;
    }
    
    buildSlates() {
        console.log('Build slates called, parsedData:', this.parsedData);
        if (!this.parsedData) {
            this.showMessage('No parsed data available. Parse data first.', 'error');
            return;
        }
        console.log('parsedData items count:', this.parsedData.items ? this.parsedData.items.length : 'no items');
        
        this.showMessage('Building slates in timeline...', 'info');
        document.getElementById('buildBtn').disabled = true;
        
        const templateSettings = this.collectTemplateSettings();
        const layout = templateSettings.layout || {};
        const timing = templateSettings.timing || {};

        const toNumber = (value, fallback) => {
            const num = Number(value);
            return Number.isFinite(num) ? num : fallback;
        };

        const slateDurationSeconds = Math.max(1, toNumber(timing.slateDurationSeconds, 5));
        const blackDurationSeconds = Math.max(0, toNumber(timing.blackDurationSeconds, 5));
        const intervalMinutes = Math.max(1, Math.round(toNumber(timing.intervalMinutes, 1)));
        const firstSlateTimecode = (timing.firstSlateTimecode || '00;59;50;00').trim() || '00;59;50;00';

        const customLogo = (templateSettings.logo && templateSettings.logo.storedPath && this.pathExists(templateSettings.logo.storedPath))
            ? templateSettings.logo
            : null;

        // Prefer full JSX builder; do not fallback automatically to avoid confusion
        this.cs.evalScript('typeof buildSlatesInTimeline', (typeResult) => {
            console.log('buildSlatesInTimeline type check result:', typeResult);
            if (typeResult === 'function') {
                console.log('Using full JSX buildSlatesInTimeline function');
                const payload = {
                    parsedData: this.parsedData,
                    slateDuration: slateDurationSeconds,
                    blackDuration: blackDurationSeconds,
                    mogrtPath: this.getMogrtAbsolutePath(),
                    logo: {
                        path: customLogo && customLogo.isCustom ? customLogo.storedPath : null,
                        displayName: customLogo ? customLogo.displayName : null,
                        position: {
                            x: layout.logoX,
                            y: layout.logoY,
                        },
                        scale: layout.logoScale,
                    },
                    timeline: {
                        startTimecode: firstSlateTimecode,
                        intervalMinutes,
                        slateDurationSeconds,
                        blackDurationSeconds,
                        videoTrackOffset: 0,
                        audioTrackOffset: 0,
                    },
                    colors: templateSettings.colors,
                    typography: templateSettings.typography
                };
                const json = JSON.stringify(payload).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
                const script = `buildSlatesInTimeline("${json}")`;
                this.cs.evalScript(script, (res) => {
                    console.log('buildSlatesInTimeline raw result:', res);
                    try {
                        const response = JSON.parse(res);
                        console.log('buildSlatesInTimeline parsed response:', response);
                        if (response && response.log) {
                            this.showDiagnosticsLog(response.log, { context: 'Build' });
                        }
                        if (response && response.success) {
                            this.showMessage(`✅ Successfully created ${response.count} slates in timeline!`, 'success');
                        } else {
                            console.error('Build failed with response:', response);
                            this.showMessage(`❌ Build failed: ${response && response.error ? response.error : res}`, 'error');
                        }
                    } catch (e) {
                        console.error('JSON parse error for buildSlatesInTimeline result:', e, 'Raw result:', res);
                        this.showMessage(`❌ Build failed: ${res}`, 'error');
                        this.showDiagnosticsLog(res, { context: 'Build' });
                    }
                    document.getElementById('buildBtn').disabled = false;
                });
            } else {
                console.log('buildSlatesInTimeline not available; not using fallback.');
                this.showMessage('❌ JSX builder not loaded. Click Diagnostics → Inject JSX Fallback, then try again.', 'error');
                document.getElementById('buildBtn').disabled = false;
            }
        });
    }
    
    testExtendScriptBasic() {
        console.log('Testing basic ExtendScript communication...');
        this.showMessage('Testing basic ExtendScript...', 'info');
        
        let testMessages = [];
        
        // Test 1: Simple math
        this.cs.evalScript('1 + 1', (result) => {
            console.log('Math test result:', result);
            testMessages.push(`Math (1+1): ${result} ${result === '2' ? '✅' : '❌'}`);
            
            // Test 2: Check app object
            this.cs.evalScript('typeof app', (result2) => {
                console.log('App object test result:', result2);
                testMessages.push(`App object: ${result2} ${result2 === 'object' ? '✅' : '❌'}`);
                
                // Test 3: Check project
                this.cs.evalScript('app.project ? "has project" : "no project"', (result3) => {
                    console.log('Project test result:', result3);
                    testMessages.push(`Project: ${result3} ${result3 === 'has project' ? '✅' : 'ℹ️'}`);
                    
                    // Test 4: Check sequence
                    this.cs.evalScript('app.project && app.project.activeSequence ? "has sequence" : "no sequence"', (result4) => {
                        console.log('Sequence test result:', result4);
                        testMessages.push(`Sequence: ${result4} ${result4 === 'has sequence' ? '✅' : 'ℹ️'}`);
                        
                        // Test 5: Simple function availability
                        this.cs.evalScript('typeof buildSlatesInTimeline', (result5) => {
                            console.log('Function test result:', result5);
                            testMessages.push(`buildSlatesInTimeline: ${result5} ${result5 === 'function' ? '✅' : '❌'}`);
                            
                            // Show all results
                            const allResults = testMessages.join(' | ');
                            this.showMessage(`ExtendScript Tests: ${allResults}`, 'info');
                            
                            // If all basic tests pass, try a simple build test
                            if (result === '2' && result2 === 'object' && result5 === 'function') {
                                this.showMessage('Basic tests passed! Trying simple build test...', 'success');
                                
                                setTimeout(() => {
                                    this.cs.evalScript('JSON.stringify({test: "simple", time: new Date().getTime()})', (jsonResult) => {
                                        console.log('JSON test result:', jsonResult);
                                        this.showMessage(`JSON test: ${jsonResult}`, 'success');
                                    });
                                }, 1000);
                            }
                        });
                    });
                });
            });
        });
    }
    
    testBuildSingleSlate() {
        console.log('Testing single slate build...');
        this.showMessage('Testing single slate build...', 'info');
        
        // First check all available functions
        this.cs.evalScript('typeof testBuildSingleSlate', (typeResult) => {
            console.log('testBuildSingleSlate type check result:', typeResult);
            this.showMessage(`testBuildSingleSlate type: ${typeResult}`, 'info');
            
            if (typeResult !== 'function') {
                // Try to inject it again
                console.log('Function not found, trying to inject it...');
                this.showMessage('Function not found, injecting...', 'info');
                
                const testBuildCode = `
function testBuildSingleSlate() {
    try {
        $.writeln("=== TEST BUILD SINGLE SLATE ===");
        
        if (!app.project) {
            return JSON.stringify({ok: false, error: "No project open"});
        }
        if (!app.project.activeSequence) {
            return JSON.stringify({ok: false, error: "No active sequence"});
        }
        
        $.writeln("Project and sequence OK");
        
        var testData = {
            parsedData: {
                type: 'smart',
                project: 'TEST PROJECT',
                evs: 'TEST EVS',
                music: 'TEST MUSIC',
                items: [{
                    title: 'Test Slate Title',
                    evs: 'TEST EVS',
                    music: 'TEST MUSIC',
                    date: '9/15/2025',
                    project: 'TEST PROJECT'
                }]
            },
            slateDuration: 5,
            blackDuration: 5,
            mogrtPath: null
        };
        
        $.writeln("Test data prepared");
        
        var result = buildSlatesInTimeline(JSON.stringify(testData));
        $.writeln("Build result: " + result);
        
        return result;
        
    } catch(e) {
        $.writeln("Error in testBuildSingleSlate: " + e.toString());
        return JSON.stringify({ok: false, error: String(e)});
    }
}
                `;
                
                this.cs.evalScript(testBuildCode, (injectResult) => {
                    console.log('Injection result:', injectResult);
                    
                    // Now try to call it
                    this.cs.evalScript('testBuildSingleSlate()', (result) => {
                        console.log('testBuildSingleSlate result:', result);
                        try {
                            const response = JSON.parse(result);
                            if (response && response.success) {
                                this.showMessage(`✅ Test build successful: ${response.count} slates created`, 'success');
                            } else {
                                this.showMessage(`❌ Test build failed: ${response.error || result}`, 'error');
                            }
                        } catch (e) {
                            console.error('JSON parse error for test build result:', e, 'Raw result:', result);
                            this.showMessage(`❌ Test build failed: ${result}`, 'error');
                        }
                    });
                });
                
            } else {
                console.log('Calling testBuildSingleSlate...');
                this.cs.evalScript('testBuildSingleSlate()', (result) => {
                    console.log('testBuildSingleSlate result:', result);
                    try {
                        const response = JSON.parse(result);
                        if (response && response.success) {
                            this.showMessage(`✅ Test build successful: ${response.count} slates created`, 'success');
                        } else {
                            this.showMessage(`❌ Test build failed: ${response.error || result}`, 'error');
                        }
                    } catch (e) {
                        console.error('JSON parse error for test build result:', e, 'Raw result:', result);
                        this.showMessage(`❌ Test build failed: ${result}`, 'error');
                    }
                });
            }
        });
    }
    
    async buildSlatesDirectly() {
        return new Promise((resolve, reject) => {
            if (!this.parsedData || !this.parsedData.items.length) {
                reject(new Error('No parsed data available'));
                return;
            }
            
            // Define a tiny helper in ExtendScript to avoid long eval strings
            const ensureHelperScript = `
                (function(){
                    try {
                        if (typeof $.global.sb_fallbackBuildMarkers !== 'function') {
                            $.global.sb_fallbackBuildMarkers = function(itemCount) {
                                try {
                                    if (!app.project || !app.project.activeSequence) {
                                        return JSON.stringify({success:false,error:'No active sequence'});
                                    }
                                    // Note: app.beginUndoGroup is not supported in Premiere Pro ExtendScript
                                    var sequence = app.project.activeSequence;
                                    var builtCount = 0;
                                    var ticksPerSecond = 254016000000;
                                    var slateDuration = 5 * ticksPerSecond;
                                    var blackDuration = 5 * ticksPerSecond;
                                    var currentTimeTicks = 0;
                                    for (var i = 0; i < itemCount; i++) {
                                        try {
                                            var marker = sequence.markers.createMarker(currentTimeTicks);
                                            if (marker) {
                                                marker.name = 'SLATE_' + (i + 1);
                                                marker.comments = 'Slate Builder Generated';
                                                marker.setColorByIndex(2);
                                            }
                                            currentTimeTicks += slateDuration + blackDuration;
                                            builtCount++;
                                        } catch (e1) {}
                                    }
                                    // Note: app.endUndoGroup is not supported in Premiere Pro ExtendScript
                                    return JSON.stringify({success:true,slatesBuilt:builtCount});
                                } catch (e3) {
                                    // Note: app.endUndoGroup is not supported in Premiere Pro ExtendScript
                                    return JSON.stringify({success:false,error:e3.toString()});
                                }
                            };
                        }
                        return 'OK';
                    } catch (e) { return 'ERROR:' + e.toString(); }
                })();
            `;
            this.cs.evalScript(ensureHelperScript, (helperResult) => {
                if (helperResult === 'EvalScript error.' || (helperResult && helperResult.indexOf('ERROR:') === 0)) {
                    const detail = (helperResult && helperResult !== 'EvalScript error.') ? (' Details: ' + helperResult) : '';
                    reject(new Error('ExtendScript setup failed' + detail));
                    return;
                }

                const itemCount = this.parsedData.items.length;
                this.cs.evalScript(`$.global.sb_fallbackBuildMarkers(${itemCount})`, (result) => {
                    console.log('Build script result:', result);
                    
                    try {
                        const response = JSON.parse(result);
                        if (response.success) {
                            resolve({ slatesBuilt: response.slatesBuilt });
                        } else {
                            reject(new Error(response.error));
                        }
                    } catch (e) {
                        reject(new Error(result === 'EvalScript error.' ? 'ExtendScript execution failed - check that Premiere Pro is running with a project open' : `Script execution failed: ${result}`));
                    }
                });
            });
        });
    }
    
    loadLogo() {
        const acceptExtensions = ['png', 'jpg', 'jpeg', 'svg', 'ai', 'psd'];

        if (window.cep && window.cep.fs && window.cep.fs.showOpenDialog) {
            const result = window.cep.fs.showOpenDialog(false, true, 'Select Slate Logo', '', acceptExtensions);
            if (result.err === 0 && result.data && result.data.length) {
                this.handleLogoSelection(result.data[0]);
            } else if (result.err !== 0) {
                this.showMessage(`Logo selection failed (error ${result.err})`, 'error');
            }
            return;
        }

        // Fallback: hidden file input (path information may be unavailable in some environments)
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = acceptExtensions.map(ext => `.${ext}`).join(',');
        input.style.display = 'none';
        document.body.appendChild(input);

        input.onchange = (event) => {
            const file = event.target.files && event.target.files[0];
            if (!file) {
                document.body.removeChild(input);
                return;
            }

            const inferredPath = file.path || file.name;
            if (!inferredPath) {
                this.showMessage('Selected logo path could not be determined by the browser sandbox. Please use the CEP dialog.', 'error');
                document.body.removeChild(input);
                return;
            }

            this.handleLogoSelection(inferredPath);
            document.body.removeChild(input);
        };

        input.click();
    }

    showDiagnosticsLog(log, options = {}) {
        if (!log) {
            return;
        }
        const normalisedLog = Array.isArray(log) ? log.join('\n') : String(log);
        this.latestDiagnosticsLog = normalisedLog;
        const section = document.getElementById('diagnosticsSection');
        if (section && section.style.display === 'none') {
            section.style.display = 'block';
        }
        if (section) {
            section.classList.add('diagnostics-highlight');
            setTimeout(() => section.classList.remove('diagnostics-highlight'), 2000);
        }
        const prefix = options && options.context ? `[${options.context}] ` : '';
        const lines = Array.isArray(log) ? log : String(log).split(/\r?\n/);
        lines.forEach((line) => {
            const trimmed = (line || '').trim();
            if (trimmed.length > 0) {
                this.diagLog(prefix + trimmed);
            }
        });
        this.scrollToDiagnostics();
        if (options && options.context === 'Build' && options.autoScroll !== false) {
            this.showMessage('Build log captured below in Diagnostics. Use "View Log" to open a dedicated window.', 'info');
        }
    }

    openDiagnosticsWindow() {
        if (!this.latestDiagnosticsLog) {
            return;
        }
        try {
            const win = window.open('', 'slatebuilderDiagnostics');
            if (win && win.document) {
                win.document.write('<!DOCTYPE html><html><head><title>Slate Builder Log</title>' +
                    '<meta charset="utf-8"><style>body{background:#111;color:#eee;font-family:monospace;padding:16px;white-space:pre-wrap;}button{margin-bottom:12px;padding:6px 12px;background:#0078d4;color:#fff;border:none;border-radius:4px;cursor:pointer;}textarea{width:100%;height:75vh;background:#000;border:1px solid #444;color:#0f0;padding:12px;font-family:monospace;font-size:12px;}</style></head><body>' +
                    '<button onclick="navigator.clipboard.writeText(document.getElementById(\'log\').value)">Copy to Clipboard</button>' +
                    '<textarea id="log"></textarea>' +
                    '</body></html>');
                win.document.close();
                const textarea = win.document.getElementById('log');
                if (textarea) {
                    textarea.value = this.latestDiagnosticsLog;
                    textarea.scrollTop = textarea.scrollHeight;
                }
                return;
            }
        } catch (error) {
            console.warn('Failed to open diagnostics window:', error);
        }

        // Fallback: copy directly
        this.copyDiagnosticsToClipboard(this.latestDiagnosticsLog);
        this.showMessage('Log copied to clipboard. You can paste it into Notes.', 'info');
    }

    handleLogoSelection(absolutePath) {
        if (!absolutePath) {
            this.showMessage('No logo selected', 'error');
            return;
        }

        const fs = this.getNodeModule('fs');
        const path = this.getNodeModule('path');
        if (!fs || !path) {
            this.showMessage('Node filesystem access is unavailable; cannot store logo.', 'error');
            return;
        }

        const sourcePath = this.normalizeExtensionPath(absolutePath);
        if (!fs.existsSync(sourcePath)) {
            this.showMessage('Selected logo file no longer exists on disk.', 'error');
            return;
        }

        const extensionRoot = this.getExtensionRoot();
        if (!extensionRoot) {
            this.showMessage('Could not resolve extension folder to store logo.', 'error');
            return;
        }

        const assetsDir = this.joinPath(extensionRoot, 'assets');
        if (!this.ensureDirectory(assetsDir)) {
            this.showMessage('Failed to prepare logo assets directory.', 'error');
            return;
        }

        const ext = path.extname(sourcePath) || '';
        const safeExt = ext || '.png';
        const destPath = this.joinPath(assetsDir, `user-logo${safeExt}`);

        try {
            fs.copyFileSync(sourcePath, destPath);
        } catch (copyError) {
            console.error('Logo copy failed:', copyError);
            this.showMessage('Failed to copy logo into extension assets folder.', 'error');
            return;
        }

        this.logoFile = {
            storedPath: destPath,
            originalPath: sourcePath,
            displayName: path.basename(sourcePath),
            timestamp: Date.now(),
            isCustom: true,
        };

        this.persistLogoMetadata();
        this.refreshLogoPreview(this.logoFile);
        this.updatePreview();
        this.showMessage(`✅ Logo ready: ${this.logoFile.displayName}`, 'success');
    }

    persistLogoMetadata() {
        try {
            if (this.logoFile) {
                localStorage.setItem('slateBuilderLogo', JSON.stringify(this.logoFile));
            } else {
                localStorage.removeItem('slateBuilderLogo');
            }
        } catch (error) {
            console.warn('Failed to persist logo metadata:', error);
        }
    }

    isDisplayableImage(pathname) {
        if (!pathname) return false;
        const lower = pathname.toLowerCase();
        return lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.svg');
    }

    pathToFileUri(pathname) {
        if (!pathname) return '';
        const urlModule = this.getNodeModule('url');
        if (urlModule && urlModule.pathToFileURL) {
            try {
                return urlModule.pathToFileURL(pathname).href;
            } catch (error) {
                console.warn('pathToFileURL failed, falling back to manual encoding:', error);
            }
        }
        let normalized = this.normalizeExtensionPath(pathname).replace(/\\/g, '/');
        if (/^[a-zA-Z]:/.test(normalized)) {
            normalized = '/' + normalized;
        }
        return 'file://' + encodeURI(normalized);
    }

    truncateName(name) {
        if (!name) return 'LOGO';
        return name.length > 18 ? `${name.substring(0, 15)}…` : name;
    }

    refreshLogoPreview(info) {
        const previewBadge = document.querySelector('.logo-preview');
        if (previewBadge) {
            previewBadge.textContent = info ? this.truncateName(info.displayName) : 'LOGO';
        }

        const previewLogo = document.getElementById('previewLogo');
        if (!previewLogo) return;

        if (!this.defaultLogoDataURI) {
            this.defaultLogoDataURI = previewLogo.src;
        }

        if (info && info.storedPath && this.isDisplayableImage(info.storedPath) && this.pathExists(info.storedPath)) {
            previewLogo.src = this.pathToFileUri(info.storedPath);
        } else {
            previewLogo.src = this.defaultLogoDataURI;
        }
    }

    extractEmbeddedLogo() {
        if (this.embeddedLogoInfo) {
            return this.embeddedLogoInfo;
        }

        const fs = this.getNodeModule('fs');
        const path = this.getNodeModule('path');
        const os = this.getNodeModule('os');
        const childProcess = this.getNodeModule('child_process');

        const mogrtPath = this.getMogrtAbsolutePath();
        if (!fs || !path || !os || !childProcess || !mogrtPath || !fs.existsSync(mogrtPath)) {
            return null;
        }

        try {
            const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'slatebuilder-'));
            const projectTarget = path.join(tempDir, 'project.aegraphic');
            childProcess.execFileSync('unzip', ['-o', mogrtPath, 'project.aegraphic', '-d', tempDir]);

            const listOutput = childProcess.execFileSync('unzip', ['-Z1', projectTarget], { encoding: 'utf8' });
            const entries = (listOutput || '').split(/\r?\n/);
            let footageEntry = null;
            for (let i = 0; i < entries.length; i++) {
                const entry = entries[i];
                if (entry && entry.indexOf('(Footage)/') === 0) {
                    footageEntry = entry;
                    break;
                }
            }

            if (!footageEntry) {
                return null;
            }

            childProcess.execFileSync('unzip', ['-o', projectTarget, footageEntry, '-d', tempDir]);
            const assetPath = path.join(tempDir, footageEntry);

            if (fs.existsSync(assetPath)) {
                this.embeddedLogoInfo = {
                    storedPath: assetPath,
                    originalPath: assetPath,
                    displayName: path.basename(assetPath),
                    isEmbedded: true,
                };
                return this.embeddedLogoInfo;
            }
        } catch (error) {
            console.warn('Failed to extract embedded logo from mogrt:', error);
        }

        return null;
    }
    
    collectTemplateSettings() {
        const readNumber = (id, fallback, options = {}) => {
            const el = document.getElementById(id);
            if (!el) return fallback;
            const parsed = parseFloat(el.value);
            if (!Number.isFinite(parsed)) {
                return fallback;
            }
            if (typeof options.min === 'number' && parsed < options.min) {
                return options.min;
            }
            if (typeof options.max === 'number' && parsed > options.max) {
                return options.max;
            }
            return parsed;
        };

        const readColor = (id, fallback) => {
            const el = document.getElementById(id);
            return el ? el.value : fallback;
        };

        const readString = (id, fallback) => {
            const el = document.getElementById(id);
            if (!el) return fallback;
            const value = (el.value || '').trim();
            return value || fallback;
        };

        const typography = {
            title: { size: readNumber('titleSize', 120), posY: readNumber('titlePosY', 55) },
            evs: { size: readNumber('evsSize', 80), posY: readNumber('evsPosY', 65) },
            music: { size: readNumber('musicSize', 36), posY: readNumber('musicPosY', 75) },
            date: { size: readNumber('dateSize', 28), posY: readNumber('datePosY', 40) },
        };

        const timing = {
            firstSlateTimecode: readString('firstSlateTime', '00;59;50;00'),
            intervalMinutes: readNumber('slateInterval', 1, { min: 1, max: 120 }),
            slateDurationSeconds: readNumber('slateDurationSeconds', 5, { min: 1, max: 360 }),
            blackDurationSeconds: readNumber('blackDurationSeconds', 5, { min: 0, max: 360 })
        };

        return {
            version: 3,
            savedAt: Date.now(),
            layout: {
                logoX: readNumber('positionX', 960),
                logoY: readNumber('positionY', 540),
                logoScale: readNumber('scale', 100),
            },
            colors: {
                titleColor: readColor('titleColor', '#ffdd00'),
                musicColor: readColor('musicColor', '#ffdd00'),
                dateColor: readColor('dateColor', '#ffffff'),
            },
            typography,
            timing,
            logo: this.logoFile || null,
        };
    }

    saveTemplate() {
        this.showMessage('Saving current template settings...', 'info');

        try {
            const settings = this.collectTemplateSettings();
            localStorage.setItem('slateBuilderSettings', JSON.stringify(settings));
            this.persistLogoMetadata();
            this.showMessage('✅ Template settings saved locally', 'success');
        } catch (error) {
            console.error('Failed to persist template settings:', error);
            this.showMessage('Could not save settings locally', 'error');
        }
    }
    
    loadExistingLogo() {
        try {
            const saved = localStorage.getItem('slateBuilderLogo');
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed && parsed.storedPath && this.pathExists(parsed.storedPath)) {
                    this.logoFile = parsed;
                    this.refreshLogoPreview(this.logoFile);
                    return;
                }
            }
        } catch (error) {
            console.warn('Failed to load saved logo metadata:', error);
        }

        const embedded = this.extractEmbeddedLogo();
        if (embedded) {
            this.logoFile = embedded;
            this.refreshLogoPreview(embedded);
            this.showMessage(`Loaded embedded logo "${embedded.displayName}" from mogrt`, 'info');
        } else {
            this.refreshLogoPreview(null);
        }
    }
    
    loadSavedSettings(options = {}) {
        const silent = options && options.silent;
        try {
            const saved = localStorage.getItem('slateBuilderSettings');
            if (!saved) {
                return;
            }

            const settings = JSON.parse(saved);
            if (!settings) {
                return;
            }

            const version = settings.version || 1;
            const layout = version >= 2 ? (settings.layout || {}) : settings;
            const colors = version >= 2 ? (settings.colors || {}) : settings;
            const typography = version >= 2 ? (settings.typography || {}) : {};
            const timing = version >= 3 ? (settings.timing || {}) : {};

            const posX = typeof layout.logoX === 'number' ? layout.logoX : parseInt(layout.logoX || '960', 10) || 960;
            const posY = typeof layout.logoY === 'number' ? layout.logoY : parseInt(layout.logoY || '540', 10) || 540;
            const scale = typeof layout.logoScale === 'number' ? layout.logoScale : parseInt(layout.logoScale || '100', 10) || 100;

            const posXSlider = document.getElementById('positionX');
            if (posXSlider) posXSlider.value = posX;
            const posXValue = document.getElementById('posXValue');
            if (posXValue) posXValue.textContent = posX;

            const posYSlider = document.getElementById('positionY');
            if (posYSlider) posYSlider.value = posY;
            const posYValue = document.getElementById('posYValue');
            if (posYValue) posYValue.textContent = posY;

            const scaleSlider = document.getElementById('scale');
            if (scaleSlider) scaleSlider.value = scale;
            const scaleValue = document.getElementById('scaleValue');
            if (scaleValue) scaleValue.textContent = `${scale}%`;

            const titleColor = colors.titleColor || '#ffdd00';
            const musicColor = colors.musicColor || '#ffdd00';
            const dateColor = colors.dateColor || '#ffffff';

            const titleColorPicker = document.getElementById('titleColor');
            if (titleColorPicker) titleColorPicker.value = titleColor;
            const musicColorPicker = document.getElementById('musicColor');
            if (musicColorPicker) musicColorPicker.value = musicColor;
            const dateColorPicker = document.getElementById('dateColor');
            if (dateColorPicker) dateColorPicker.value = dateColor;

            // Typography controls (version 2+ only)
            const typographyMappings = [
                { slider: 'titleSize', valueKey: ['title', 'size'], label: 'titleSizeValue', suffix: 'px' },
                { slider: 'titlePosY', valueKey: ['title', 'posY'], label: 'titlePosYValue', suffix: '%'},
                { slider: 'evsSize', valueKey: ['evs', 'size'], label: 'evsSizeValue', suffix: 'px' },
                { slider: 'evsPosY', valueKey: ['evs', 'posY'], label: 'evsPosYValue', suffix: '%'},
                { slider: 'musicSize', valueKey: ['music', 'size'], label: 'musicSizeValue', suffix: 'px' },
                { slider: 'musicPosY', valueKey: ['music', 'posY'], label: 'musicPosYValue', suffix: '%'},
                { slider: 'dateSize', valueKey: ['date', 'size'], label: 'dateSizeValue', suffix: 'px' },
                { slider: 'datePosY', valueKey: ['date', 'posY'], label: 'datePosYValue', suffix: '%'}
            ];

            typographyMappings.forEach((mapping) => {
                const sliderEl = document.getElementById(mapping.slider);
                if (!sliderEl) return;
                const source = typography[mapping.valueKey[0]] || {};
                const rawValue = source[mapping.valueKey[1]];
                if (typeof rawValue === 'number' || (typeof rawValue === 'string' && rawValue !== '')) {
                    sliderEl.value = rawValue;
                    const labelEl = document.getElementById(mapping.label);
                    if (labelEl) {
                        labelEl.textContent = `${rawValue}${mapping.suffix}`;
                    }
                }
            });

            const firstSlateInput = document.getElementById('firstSlateTime');
            if (firstSlateInput) {
                firstSlateInput.value = timing.firstSlateTimecode || '00;59;50;00';
            }

            const intervalInput = document.getElementById('slateInterval');
            if (intervalInput) {
                const interval = Number(timing.intervalMinutes);
                intervalInput.value = Number.isFinite(interval) && interval >= 1 ? Math.round(interval) : 1;
            }

            const slateDurationInput = document.getElementById('slateDurationSeconds');
            if (slateDurationInput) {
                const slateSeconds = Number(timing.slateDurationSeconds);
                slateDurationInput.value = Number.isFinite(slateSeconds) && slateSeconds >= 1 ? slateSeconds : 5;
            }

            const blackDurationInput = document.getElementById('blackDurationSeconds');
            if (blackDurationInput) {
                const blackSeconds = Number(timing.blackDurationSeconds);
                blackDurationInput.value = Number.isFinite(blackSeconds) && blackSeconds >= 0 ? blackSeconds : 5;
            }

            if (version >= 2 && settings.logo && settings.logo.storedPath && this.pathExists(settings.logo.storedPath)) {
                this.logoFile = settings.logo;
                this.refreshLogoPreview(this.logoFile);
                this.persistLogoMetadata();
            }

            if (!silent) {
                this.showMessage('Settings loaded', 'info');
            }

            this.updatePreview();
        } catch (error) {
            if (!silent) {
                this.showMessage('Failed to load saved settings', 'error');
            }
            console.warn('loadSavedSettings error:', error);
        }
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
            // Show navigation controls
            const previewNav = document.getElementById('previewNav');
            const slateCounter = document.getElementById('slateCounter');
            const prevBtn = document.getElementById('prevBtn');
            const nextBtn = document.getElementById('nextBtn');
            
            if (previewNav) previewNav.style.display = 'block';
            
            // Update counter
            const totalSlates = this.parsedData.items.length;
            if (slateCounter) slateCounter.textContent = `${this.currentSlateIndex + 1} / ${totalSlates}`;
            
            // Enable/disable buttons
            if (prevBtn) prevBtn.disabled = this.currentSlateIndex === 0;
            if (nextBtn) nextBtn.disabled = this.currentSlateIndex >= totalSlates - 1;
            
            // Show current slate
            const currentItem = this.parsedData.items[this.currentSlateIndex];
            if (previewTitle) previewTitle.textContent = currentItem.title || 'PROJECT NAME';
            if (previewEvs) previewEvs.textContent = currentItem.evs || ''; // Show blank if no EVS
            if (previewMusic) {
                // Only show "MUSIC: " prefix if there's actually music data
                if (currentItem.music && currentItem.music.trim()) {
                    previewMusic.textContent = `MUSIC: ${currentItem.music}`;
                } else {
                    previewMusic.textContent = ''; // Show blank if no music
                }
            }
            if (previewDate) previewDate.textContent = currentItem.date || ''; // Show blank if no date
            if (previewTrt) previewTrt.textContent = ''; // Always blank - no default TRT
        } else {
            // Hide navigation if no data
            const previewNav = document.getElementById('previewNav');
            if (previewNav) previewNav.style.display = 'none';
        }
    }
    
    // Navigation methods for preview
    nextSlate() {
        if (this.parsedData && this.parsedData.items && this.currentSlateIndex < this.parsedData.items.length - 1) {
            this.currentSlateIndex++;
            this.updatePreview();
        }
    }
    
    prevSlate() {
        if (this.parsedData && this.parsedData.items && this.currentSlateIndex > 0) {
            this.currentSlateIndex--;
            this.updatePreview();
        }
    }
    
    // Reset slate index when new data is parsed
    resetSlateIndex() {
        this.currentSlateIndex = 0;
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
    
    addExtendScriptTest() {
        // Add a test button temporarily for debugging
        const testButton = document.createElement('button');
        testButton.textContent = 'Test ExtendScript';
        testButton.style.backgroundColor = '#ff6b6b';
        testButton.style.margin = '5px';
        testButton.onclick = () => this.testExtendScript();
        
        // Add it after the main buttons
        const controls = document.querySelector('.controls');
        if (controls) {
            controls.appendChild(testButton);
        }
    }
    
    testExtendScript() {
        console.log('Testing ExtendScript access...');
        this.showMessage('Testing ExtendScript...', 'info');
        
        try {
            // Wait for CEP to be fully ready
            if (!window.__adobe_cep__) {
                console.log('window.__adobe_cep__ not available yet, waiting...');
                setTimeout(() => this.testExtendScript(), 1000);
                return;
            }
            
            // Check if CSInterface is available
            if (!this.cs) {
                this.showMessage('❌ CSInterface not initialized', 'error');
                return;
            }
            
            // First, manually load JSX files with correct escaping
            const cs = this.cs;
            const jsxDir = cs.getSystemPath(cs.SystemPath.EXTENSION) + "/jsx/";
            const escapePath = (path) => path.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
            
            console.log('Manual JSX loading test...');
            console.log('JSX directory:', jsxDir);
            
            const safePath = escapePath(jsxDir + "buildSlates.jsx");
            console.log('Safe path:', safePath);
            
            cs.evalScript(`$.evalFile("${safePath}")`, (loadResult) => {
                console.log('Manual buildSlates.jsx load:', loadResult);
                
                // Now test if function exists
                cs.evalScript('typeof buildSlatesInTimeline', (typeResult) => {
                    console.log('buildSlatesInTimeline type after manual load:', typeResult);
                    if (typeResult === 'function') {
                        this.showMessage('✅ JSX manually loaded - function available!', 'success');
                    } else {
                        this.showMessage('❌ Function still missing after manual load', 'error');
                    }
                });
            });
        } catch (error) {
            console.error('testExtendScript error:', error);
            this.showMessage('❌ Test error: ' + error.message, 'error');
        }
        
        // Check CEP availability at different levels
        console.log('window.__adobe_cep__ exists:', !!window.__adobe_cep__);
        console.log('CSInterface constructor exists:', typeof CSInterface);
        console.log('this.cs exists:', !!this.cs);
        console.log('this.cs.evalScript type:', typeof (this.cs && this.cs.evalScript));
        
        // Test direct CEP API access (robust query)
        try {
            const apiVersion = (this.cs.getAPIVersion && this.cs.getAPIVersion()) || (window.__adobe_cep__ && window.__adobe_cep__.getAPIVersion && window.__adobe_cep__.getAPIVersion()) || 'n/a';
            console.log('CEP API Version:', apiVersion);
            this.showMessage('CEP API Version: ' + apiVersion, 'info');
        } catch (_) {
            console.log('CEP getAPIVersion not available');
        }
        
        // First check if CSInterface is available
        if (!this.cs || typeof this.cs.evalScript !== 'function') {
            this.showMessage('❌ CSInterface not available', 'error');
            console.log('CEP Debug Info:');
            console.log('- window.__adobe_cep__:', !!window.__adobe_cep__);
            console.log('- CSInterface type:', typeof CSInterface);
            return;
        }
        
        console.log('CSInterface available, testing...');
        
        // Check if we can access CEP properties
        try {
            const hostEnvironment = this.cs.getHostEnvironment();
            console.log('Host environment:', hostEnvironment);
            this.showMessage('Host: ' + (hostEnvironment ? hostEnvironment.appName : 'Unknown'), 'info');
        } catch (e) {
            console.log('Host environment error:', e);
            this.showMessage('Host env error: ' + e.message, 'error');
        }
        
        // Test 1: Proper ExtendScript engine test (no JSX needed)
        console.log('Testing ExtendScript engine sanity...');
        this.cs.evalScript('try{ (1+1).toString(); }catch(e){ "ERR:"+e }', (result) => {
            console.log('ES sanity check result:', result);
            if (result === '2') {
                this.showMessage('✅ ExtendScript engine working', 'success');
                this.testAppAccess();
            } else {
                this.showMessage('❌ ExtendScript engine failed: ' + result, 'error');
                this.checkCEPSetup();
            }
        });
    }
    
    testAppAccess() {
        // Test 2: App DOM probe
        console.log('Testing Premiere Pro app access...');
        this.cs.evalScript('try{ app.project ? "PPro OK" : "No project"; }catch(e){ "ERR:"+e }', (result) => {
            console.log('App access result:', result);
            if (result === 'PPro OK' || result === 'No project') {
                this.showMessage('✅ Premiere Pro app access working: ' + result, 'success');
                this.testJSXLoading();
            } else {
                this.showMessage('❌ App access failed: ' + result, 'error');
                this.checkCEPSetup();
            }
        });
    }
    
    testJSXLoading() {
        // Test 3: Load JSX files properly
        console.log('Testing JSX file loading...');
        const cs = this.cs;
        const jsxDir = cs.getSystemPath(cs.SystemPath.EXTENSION) + "/jsx/";
        const testJsx = jsxDir + "test.jsx";
        const esc = s => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
        
        console.log('JSX path:', testJsx);
        
        cs.evalScript(`$.evalFile("${esc(testJsx)}")`, (result) => {
            console.log('JSX load result:', result);
            if (result === 'undefined' || result === '') {
                // JSX loaded successfully (no return value is normal)
                this.showMessage('✅ JSX files loaded', 'success');
                this.testJSXFunction();
            } else {
                this.showMessage('❌ JSX load failed: ' + result, 'error');
            }
        });
    }
    
    testJSXFunction() {
        // Test 4: Call JSX function
        console.log('Testing JSX function call...');
        this.cs.evalScript('try{ testJSX(); }catch(e){ "ERR:"+e }', (result) => {
            console.log('JSX function result:', result);
            if (result && result.includes('"ok":true')) {
                this.showMessage('✅ JSX functions working!', 'success');
            } else {
                this.showMessage('❌ JSX function failed: ' + result, 'error');
            }
        });
    }
    
    tryAlternativeTest() {
        console.log('Trying alternative ExtendScript test...');
        
        // Try without parameters first
        this.cs.evalScript('$.writeln("Test from CEP"); "success"', (result) => {
            console.log('Alternative test result:', result);
            if (result && result !== "EvalScript error.") {
                this.showMessage('✅ Alternative ExtendScript working: ' + result, 'success');
            } else {
                this.showMessage('❌ All ExtendScript tests failed', 'error');
                this.suggestSolutions();
            }
        });
    }
    
    suggestSolutions() {
        const suggestions = [
            '1. Check if Premiere Pro supports CEP extensions',
            '2. Try enabling legacy CEP support',
            '3. Verify Premiere Pro version (needs 24.0+)',
            '4. Check system security settings'
        ];
        
        this.showMessage('💡 Try: ' + suggestions.join(' | '), 'info');
    }
    
    checkExtendScriptPermissions() {
        console.log('Checking ExtendScript permissions...');
        
        // Try direct CEP access first
        if (window.__adobe_cep__) {
            console.log('Direct CEP API test:');
            
            // List all available CEP methods
            const cepMethods = Object.getOwnPropertyNames(window.__adobe_cep__);
            console.log('Available CEP methods:', cepMethods);
            
            // Test direct evalScript
            try {
                window.__adobe_cep__.evalScript('1 + 1', (result) => {
                    console.log('Direct CEP evalScript result:', result);
                    if (result === '2') {
                        this.showMessage('✅ Direct CEP evalScript works!', 'success');
                    } else {
                        this.showMessage('❌ Direct CEP evalScript failed: ' + result, 'error');
                    }
                });
            } catch (e) {
                console.log('Direct CEP evalScript error:', e);
                this.showMessage('❌ Direct CEP evalScript threw error: ' + e.message, 'error');
            }
            
            // Check API version
            try {
                const version = window.__adobe_cep__.getAPIVersion ? window.__adobe_cep__.getAPIVersion() : 'Method not available';
                console.log('Direct CEP API Version:', version);
                this.showMessage('🔍 Direct CEP API Version: ' + version, 'info');
            } catch (e) {
                console.log('CEP getAPIVersion error:', e);
            }
        } else {
            this.showMessage('❌ window.__adobe_cep__ not available', 'error');
        }
        
        // Common causes of "EvalScript error."
        const permissionChecks = [
            'Check: Window > Extensions > Manage Extensions',
            'Check: Preferences > General > Enable CEP Extensions',
            'Check: System Preferences > Security & Privacy',
            'Try: Restart Premiere Pro as Administrator',
            'Check: macOS Gatekeeper blocking extension'
        ];
        
        this.showMessage('🔒 ExtendScript diagnosis complete. ' + permissionChecks.join(' | '), 'info');
    }
    
    checkCEPSetup() {
        console.log('Checking CEP setup...');
        
        const setupChecks = [
            '1. Check: com.adobe.CSXS.12 PlayerDebugMode=1',
            '2. Verify: <Host Name="PPRO" Version="[25.0,99.9]"/>',  
            '3. Check: <RequiredRuntime Name="CSXS" Version="12.0"/>',
            '4. Use latest CSInterface.js/Vulcan.js',
            '5. Check CEP logs for actual error'
        ];
        
        this.showMessage('🔧 CEP Setup Issues: ' + setupChecks.join(' | '), 'error');
        
        // Check CEP logs
        this.showMessage('📋 Check CEP logs at: ~/Library/Logs/CSXS/CEPHtmlEngine12-PPRO-25.3.0-com.slatebuilder.panel.log', 'info');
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
