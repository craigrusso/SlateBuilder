console.log('Slate Builder CEP Loading...');

class SlateBuilderCEP {
    constructor() {
        this.parsedData = null;
        this.mogrtDefaults = null;
        this.cs = new CSInterface();
        this.jsxBridge = new JSXBridge(this.cs);
        this.testRunner = new TestRunner(this.jsxBridge);
        this.jsxReady = false;
        this.currentSlateIndex = 0; // Current preview slate index
        
        // Initialize extension
        this.initializeExtension();
    }
    
    async initializeExtension() {
        try {
            console.log('Starting CEP extension initialization...');
            
            // Load JSX files first and wait for completion
            await this.loadJSXFiles();
            this.jsxReady = true;
            console.log('JSX files loaded successfully');
            
            // Setup tests for development
            this.setupTests();
            this.initializeUI();
            this.loadMOGRTDefaults();
            this.loadExistingLogo();
            this.loadSavedSettings();
            
            // Initial preview update after a short delay to let settings load
            setTimeout(() => this.updatePreview(), 300);
            console.log('SlateBuilderCEP initialized successfully');
            
        } catch (error) {
            console.error('Failed to initialize SlateBuilderCEP:', error);
            this.showMessage('Extension initialization failed: ' + error.message, 'error');
        }
    }
    
    async loadJSXFiles() {
        console.log('Loading JSX files...');
        
        // Try multiple path resolution methods
        let extensionPath;
        try {
            extensionPath = this.cs.getSystemPath(this.cs.SystemPath.EXTENSION);
            console.log('Extension path from getSystemPath:', extensionPath);
        } catch (e) {
            console.error('getSystemPath failed:', e);
            // Fallback to relative paths
            extensionPath = '.';
        }
        
        // Also try the manifest approach - CEP might be auto-loading these
        console.log('Testing if functions already exist from manifest...');
        const manifestFunctionsExist = await new Promise((resolve) => {
            this.cs.evalScript('typeof parseInput', (result) => {
                console.log('parseInput type from manifest:', result);
                resolve(result === 'function');
            });
        });
        
        if (manifestFunctionsExist) {
            console.log('✅ Functions already loaded via manifest');
            return;
        }
        
        // List of JSX files to load in order (dependencies first)
        const jsxFiles = [
            'jsx/utils.jsx',
            'jsx/parseInput.jsx', 
            'jsx/buildSlates.jsx',
            'jsx/ppro.jsx',
            'jsx/test.jsx'
        ];
        
        // Try multiple loading approaches
        for (let i = 0; i < jsxFiles.length; i++) {
            const file = jsxFiles[i];
            let loaded = false;
            
            // Method 1: Absolute path
            const absolutePath = extensionPath + '/' + file;
            await new Promise((resolve) => {
                console.log(`Trying absolute path: ${absolutePath}`);
                this.cs.evalScript(`$.evalFile('${absolutePath}')`, (result) => {
                    if (result !== "EvalScript error." && result !== "undefined" && result !== "") {
                        console.log(`✅ Loaded ${file} with absolute path`);
                        loaded = true;
                    } else {
                        console.log(`❌ Absolute path failed for ${file}`);
                    }
                    resolve();
                });
            });
            
            // Method 2: Try relative path if absolute failed
            if (!loaded) {
                await new Promise((resolve) => {
                    console.log(`Trying relative path: ./${file}`);
                    this.cs.evalScript(`$.evalFile('./${file}')`, (result) => {
                        if (result !== "EvalScript error." && result !== "undefined" && result !== "") {
                            console.log(`✅ Loaded ${file} with relative path`);
                            loaded = true;
                        } else {
                            console.log(`❌ Relative path failed for ${file}`);
                        }
                        resolve();
                    });
                });
            }
            
            // Method 3: Try direct file read and eval
            if (!loaded) {
                await new Promise((resolve) => {
                    console.log(`Trying direct evaluation for ${file}`);
                    // This is a fallback - we'll inject the file contents directly
                    this.cs.evalScript(`
                        try {
                            var fileObj = new File('${absolutePath}');
                            if (fileObj.exists) {
                                fileObj.open('r');
                                var content = fileObj.read();
                                fileObj.close();
                                eval(content);
                                'SUCCESS';
                            } else {
                                'FILE_NOT_FOUND';
                            }
                        } catch (e) {
                            'ERROR: ' + e.toString();
                        }
                    `, (result) => {
                        console.log(`Direct eval result for ${file}:`, result);
                        if (result === 'SUCCESS') {
                            console.log(`✅ Loaded ${file} with direct eval`);
                            loaded = true;
                        }
                        resolve();
                    });
                });
            }
            
            if (!loaded) {
                console.error(`❌ All methods failed for ${file}`);
            }
            
            // Small delay between file loads
            await new Promise(resolve => setTimeout(resolve, 200));
        }
        
        // Test if key functions are available after loading attempts
        await this.testJSXFunctions();
        
        // NUCLEAR OPTION: If still no functions, inject them directly
        const stillMissing = await new Promise((resolve) => {
            this.cs.evalScript('typeof parseInput', (result) => {
                resolve(result !== 'function');
            });
        });
        
        if (stillMissing) {
            console.log('🚨 NUCLEAR OPTION: Injecting parseInput function directly');
            await this.injectCriticalFunctions();
        }
    }
    
    async injectCriticalFunctions() {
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
        
        this.showMessage('Building slates in Premiere Pro timeline...', 'info');
        document.getElementById('buildBtn').disabled = true;
        
        // Build each slate directly via CSInterface 
        this.buildSlatesDirectly()
            .then((result) => {
                this.showMessage(`✅ Successfully created ${result.slatesBuilt} slates in timeline!`, 'success');
                document.getElementById('buildBtn').disabled = false;
            })
            .catch((error) => {
                console.error('Build error:', error);
                this.showMessage(`❌ Build failed: ${error.message}`, 'error');
                document.getElementById('buildBtn').disabled = false;
            });
    }
    
    async buildSlatesDirectly() {
        return new Promise((resolve, reject) => {
            if (!this.parsedData || !this.parsedData.items.length) {
                reject(new Error('No parsed data available'));
                return;
            }
            
            // Test basic ExtendScript first
            const testScript = `
try {
    if (!app.project.activeSequence) {
        "ERROR: No active sequence";
    } else {
        "SUCCESS: Active sequence found";
    }
} catch(e) {
    "ERROR: " + e.toString();
}
            `;
            
            console.log('Testing basic ExtendScript access...');
            this.cs.evalScript(testScript, (testResult) => {
                console.log('Test result:', testResult);
                
                if (testResult.includes('ERROR')) {
                    reject(new Error(testResult));
                    return;
                }
                
                // Now try to build markers - simplified approach
                const itemCount = this.parsedData.items.length;
                const buildScript = `
try {
    app.beginUndoGroup("Build Slate Markers");
    
    var sequence = app.project.activeSequence;
    if (!sequence) {
        throw new Error("No active sequence found");
    }
    
    var builtCount = 0;
    var currentTimeTicks = 0;
    var ticksPerSecond = 254016000000;
    var slateDuration = 5 * ticksPerSecond;
    var blackDuration = 5 * ticksPerSecond;
    
    // Create markers for ${itemCount} slates
    for (var i = 0; i < ${itemCount}; i++) {
        var markerName = "SLATE_" + (i + 1);
        var markerComment = "Slate Builder Generated";
        
        try {
            if (sequence.markers) {
                var marker = sequence.markers.createMarker(currentTimeTicks);
                if (marker) {
                    marker.name = markerName;
                    marker.comments = markerComment;
                    marker.setColorByIndex(2); // Green
                }
            }
            currentTimeTicks += slateDuration + blackDuration;
            builtCount++;
        } catch (markerError) {
            // Continue with other markers
        }
    }
    
    app.endUndoGroup();
    JSON.stringify({success: true, slatesBuilt: builtCount});
    
} catch (error) {
    try { app.endUndoGroup(); } catch(e) {}
    JSON.stringify({success: false, error: error.toString()});
}
                `;
                
                this.cs.evalScript(buildScript, (result) => {
                    console.log('Build script result:', result);
                    
                    try {
                        const response = JSON.parse(result);
                        if (response.success) {
                            resolve({ slatesBuilt: response.slatesBuilt });
                        } else {
                            reject(new Error(response.error));
                        }
                    } catch (e) {
                        // Try to extract meaningful error from result
                        if (result === 'EvalScript error.') {
                            reject(new Error('ExtendScript execution failed - check that Premiere Pro is running with a project open'));
                        } else {
                            reject(new Error(`Script execution failed: ${result}`));
                        }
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
        // Simplified - would need more complex logic to extract from MOGRT
        console.log('Logo loading feature disabled - requires MOGRT template integration');
        this.showMessage('Logo loading from MOGRT not implemented yet', 'info');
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