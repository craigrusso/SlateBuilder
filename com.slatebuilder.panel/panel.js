console.log('Slate Builder CEP Loading...');

class SlateBuilderCEP {
    constructor() {
        this.parsedData = null;
        this.mogrtDefaults = null;
        this.jsxReady = false;
        this.currentSlateIndex = 0; // Current preview slate index
        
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
            this.loadMOGRTDefaults();
            this.loadExistingLogo();
            this.loadSavedSettings();

            // First paint of preview once controls exist
            setTimeout(() => this.updatePreview(), 150);

            // Try direct function injection first (most reliable for Premiere 2025)
            this.injectCriticalFunctions()
                .then(() => {
                    this.jsxReady = true;
                    console.log('✅ Critical functions injected directly');
                    this.showMessage('JSX functions loaded successfully', 'success');
                })
                .catch(async (error) => {
                    console.warn('Direct injection failed, trying file loading:', error);
                    // Fallback to file loading methods
                    try {
                        await this.loadJSXFilesRobust();
                        this.jsxReady = true;
                        console.log('✅ JSX files loaded via robust loader');
                    } catch (e) {
                        console.warn('Robust loader failed, trying file injection:', e);
                        try {
                            await this.injectJSXFromFiles();
                            this.jsxReady = true;
                            console.log('✅ JSX files injected successfully');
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
        
        // Dev-only ExtendScript test disabled in production
        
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
        }
        messageArea.className = type;
        messageArea.style.display = 'block';
        
        if (type === 'success' || type === 'error') {
            setTimeout(() => {
                messageArea.style.display = 'none';
            }, 5000);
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
            this.parsedData = {
                project: parsed.project || '',
                evs: parsed.evs || '',
                music: parsed.music || '',
                type: isCSV ? 'csv' : 'smart',
                items: parsed.titles.map((titleObj, index) => {
                    // Handle both old string format and new object format
                    if (typeof titleObj === 'string') {
                        return {
                            title: titleObj,
                            evs: parsed.evs || '',
                            music: parsed.music || '', 
                            date: '',
                            project: parsed.project || ''
                        };
                    } else {
                        return {
                            title: titleObj.title,
                            evs: titleObj.evs || parsed.evs || '',
                            music: titleObj.music || parsed.music || '',
                            date: titleObj.date || '',
                            project: parsed.project || ''
                        };
                    }
                })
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
        const funcs = ['parseInput', 'buildSlatesInTimeline', 'testJSX'];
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
            const api = window.__adobe_cep__ && window.__adobe_cep__.getAPIVersion ? window.__adobe_cep__.getAPIVersion() : 'n/a';
            this.diagLog('CEP API version: ' + api);
        } catch (e) { this.diagLog('CEP API error: ' + e.message); }
    }

    getCEPLogPath() {
        // Best-effort compose of CEPHtmlEngine log path
        const env = this.cs.getHostEnvironment ? this.cs.getHostEnvironment() : null;
        const appVer = env && env.appVersion ? env.appVersion : '0.0.0';
        // Derive home dir from extension path if Node is unavailable
        const rawExt = this.cs.getSystemPath(this.cs.SystemPath.EXTENSION) || '';
        const normExt = String(rawExt).replace(/^file:\/\//,'');
        const segs = normExt.split('/');
        const home = segs.length > 2 ? ('/' + segs[1] + '/' + segs[2]) : '~';
        const api = (window.__adobe_cep__ && window.__adobe_cep__.getAPIVersion) ? window.__adobe_cep__.getAPIVersion() : '12.0.0';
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
            if (window.__adobe_cep__ && window.__adobe_cep__.openURLInDefaultBrowser) {
                window.__adobe_cep__.openURLInDefaultBrowser(url);
                this.diagLog('Opening: ' + url);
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

    async runDiagnosticsSelfTest() {
        this.clearDiag();
        this.diagLog('Starting self-test...');
        this.diagLog('CEP present: ' + (!!window.__adobe_cep__));
        this.diagLog('CSInterface typeof: ' + typeof CSInterface);
        try { this.diagLog('API version: ' + (window.__adobe_cep__ && window.__adobe_cep__.getAPIVersion ? window.__adobe_cep__.getAPIVersion() : 'n/a')); } catch (e) { this.diagLog('API version error: ' + e.message); }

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
        
        // Prefer full JSX builder if available; otherwise fallback to marker-only build
        this.cs.evalScript('typeof buildSlatesInTimeline', (typeResult) => {
            if (typeResult === 'function') {
                const payload = {
                    parsedData: this.parsedData,
                    slateDuration: opts.slateSec,
                    blackDuration: opts.blackSec
                };
                const json = JSON.stringify(payload).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
                const script = `buildSlatesInTimeline("${json}")`;
                this.cs.evalScript(script, (res) => {
                    try {
                        const response = JSON.parse(res);
                        if (response && response.success) {
                            this.showMessage(`✅ Successfully created ${response.count} slates in timeline!`, 'success');
                        } else {
                            this.showMessage(`❌ Build failed: ${response && response.error ? response.error : res}`, 'error');
                        }
                    } catch (e) {
                        this.showMessage(`❌ Build failed: ${res}`, 'error');
                    }
                    document.getElementById('buildBtn').disabled = false;
                });
            } else {
                this.buildSlatesDirectly()
                    .then((result) => {
                        this.showMessage(`✅ Created ${result.slatesBuilt} slate markers (fallback)`, 'success');
                        document.getElementById('buildBtn').disabled = false;
                    })
                    .catch((error) => {
                        console.error('Build error:', error);
                        this.showMessage(`❌ Build failed: ${error.message}`, 'error');
                        document.getElementById('buildBtn').disabled = false;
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
                        if (typeof sb_fallbackBuildMarkers !== 'function') {
                            sb_fallbackBuildMarkers = function(itemCount) {
                                try {
                                    if (!app.project || !app.project.activeSequence) {
                                        return JSON.stringify({success:false,error:'No active sequence'});
                                    }
                                    app.beginUndoGroup('Build Slate Markers');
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
                                    try { app.endUndoGroup(); } catch(e2) {}
                                    return JSON.stringify({success:true,slatesBuilt:builtCount});
                                } catch (e3) {
                                    try { app.endUndoGroup(); } catch(e4) {}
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
                this.cs.evalScript(`sb_fallbackBuildMarkers(${itemCount})`, (result) => {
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
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.png,.jpg,.jpeg,.svg,.ai,.psd';
        input.style.display = 'none';
        document.body.appendChild(input);
        
        input.onchange = (event) => {
            const file = event.target.files[0];
            if (file) {
                this.showMessage(`Logo selected: ${file.name}`, 'info');
                
                // Store logo info locally for now - actual import would need more complex logic
                this.logoFile = {
                    name: file.name,
                    path: file.path || file.name,
                    size: file.size
                };
                
                // Update preview
                const preview = document.querySelector('.logo-preview');
                if (preview) {
                    preview.textContent = file.name.length > 12 ? 
                        file.name.substring(0, 12) + '...' : file.name;
                }
                
                this.showMessage(`✅ Logo ready: ${file.name}`, 'success');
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
        
        // Store settings locally for now
        try {
            localStorage.setItem('slateBuilderSettings', JSON.stringify(settings));
            this.showMessage('✅ Template settings saved locally', 'success');
        } catch (e) {
            this.showMessage('Could not save settings locally', 'error');
        }
    }
    
    loadExistingLogo() {
        // Logo loading from MOGRT template - placeholder for future enhancement
        console.log('Logo loading feature - using default settings');
        // Removed prominent message to avoid confusion
    }
    
    loadMOGRTDefaults() {
        // Load saved settings from localStorage
        try {
            const saved = localStorage.getItem('slateBuilderSettings');
            if (saved) {
                const settings = JSON.parse(saved);
                document.getElementById('positionX').value = settings.logoX || 960;
                document.getElementById('positionY').value = settings.logoY || 540;
                document.getElementById('scale').value = settings.logoScale || 100;
                document.getElementById('titleColor').value = settings.titleColor || '#ffffff';
                document.getElementById('musicColor').value = settings.musicColor || '#ffffff';
                document.getElementById('dateColor').value = settings.dateColor || '#ffffff';
                this.showMessage('Loaded saved settings', 'info');
            }
        } catch (e) {
            console.log('Could not load saved settings:', e);
        }
    }
    
    loadSavedSettings() {
        // Load from localStorage instead of JSX
        try {
            const saved = localStorage.getItem('slateBuilderSettings');
            if (saved) {
                const settings = JSON.parse(saved);
                
                // Apply settings to UI
                document.getElementById('positionX').value = settings.logoX || 960;
                const posXValue = document.getElementById('posXValue');
                if (posXValue) posXValue.textContent = settings.logoX || 960;
                
                document.getElementById('positionY').value = settings.logoY || 540;
                const posYValue = document.getElementById('posYValue');
                if (posYValue) posYValue.textContent = settings.logoY || 540;
                
                document.getElementById('scale').value = settings.logoScale || 100;
                const scaleValue = document.getElementById('scaleValue');
                if (scaleValue) scaleValue.textContent = (settings.logoScale || 100) + '%';
                
                document.getElementById('titleColor').value = settings.titleColor || '#ffdd00';
                document.getElementById('musicColor').value = settings.musicColor || '#ffdd00';
                document.getElementById('dateColor').value = settings.dateColor || '#ffffff';
                
                this.showMessage('Settings loaded', 'info');
            }
        } catch (e) {
            // Silent fail - use defaults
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
        
        // Test direct CEP API access
        if (window.__adobe_cep__.getAPIVersion) {
            const apiVersion = window.__adobe_cep__.getAPIVersion();
            console.log('Direct CEP API Version:', apiVersion);
            this.showMessage('Direct CEP API: ' + apiVersion, 'info');
        } else {
            console.log('window.__adobe_cep__.getAPIVersion not available');
            this.showMessage('Direct CEP API: getAPIVersion not available', 'error');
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
