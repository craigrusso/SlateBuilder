// JSX loading system - handles ExtendScript file loading with fallbacks
export async function loadJSXWithRetry(context) {
    const methods = [
        {
            name: 'Robust Loader',
            fn: () => loadJSXFilesRobust(context),
            successMsg: 'JSX functions loaded (compatibility mode)',
            successType: 'info'
        },
        {
            name: 'File Injection',
            fn: () => injectJSXFromFiles(context),
            successMsg: 'JSX functions loaded successfully',
            successType: 'success'
        },
        {
            name: 'Critical Functions',
            fn: () => injectCriticalFunctions(context),
            successMsg: 'JSX functions loaded (limited mode)',
            successType: 'info'
        }
    ];
    
    for (const method of methods) {
        try {
            await method.fn();
            
            // Verify that functions are actually available
            const isAvailable = await verifyJSXFunctions(context);
            if (isAvailable) {
                context.jsxReady = true;
                context.showMessage(method.successMsg, method.successType);
                context.syncTimelineDefaultsFromSequence();
                return;
            } else {
                throw new Error('Functions not available after load');
            }
        } catch (error) {
            console.warn(`${method.name} failed:`, error);
            // Continue to next method
        }
    }
    
    // All methods failed
    console.error('All JSX loading methods failed');
    context.showMessage('JSX load failed. Extension will run in limited mode.', 'error');
}

async function verifyJSXFunctions(context) {
    try {
        const cs = context.cs;
        const CallJsx = window.CallJsx;
        const hasBuild = await new Promise((resolve) => 
            CallJsx.checkFunctionType(cs, 'buildSlatesInTimeline', (r) => resolve(r === 'function'))
        );
        const hasParse = await new Promise((resolve) => 
            CallJsx.checkFunctionType(cs, 'parseInput', (r) => resolve(r === 'function'))
        );
        
        return hasBuild || hasParse;
    } catch (error) {
        console.warn('JSX verification failed:', error);
        return false;
    }
}

async function loadJSXFiles(context) {
    // Get extension path and normalize (strip file://, decode %20)  
    const cs = context.cs;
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
    
    // Escape function for paths (handles spaces and quotes on macOS)
    const escapePath = (path) => path.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    
    // Test if buildSlatesInTimeline function already exists
    const CallJsx = window.CallJsx;
    const functionsExist = await new Promise((resolve) => {
        CallJsx.checkFunctionType(cs, 'buildSlatesInTimeline', (result) => {
            resolve(result === 'function');
        });
    });
    
    if (functionsExist) {
        return;
    }
    
    // JSX files to load in dependency order - using test version
    const jsxFiles = ['buildSlates.jsx'];
    const loadErrors = [];
    
    // Load each JSX file with proper path escaping
    for (const filename of jsxFiles) {
        const fullPath = jsxDir + filename;
        const safePath = escapePath(fullPath);
        
        await new Promise((resolve) => {
            cs.evalScript(`$.evalFile("${safePath}")`, (result) => {
                if (result === "EvalScript error.") {
                    console.error(`Failed to load ${filename} - check path and syntax`);
                    loadErrors.push(filename);
                    resolve();
                } else {
                    resolve();
                }
            });
        });
    }
    
    // Verify buildSlatesInTimeline is now available
    const loaded = await new Promise((resolve) => {
        CallJsx.checkFunctionType(cs, 'buildSlatesInTimeline', (result) => {
            resolve(result === 'function');
        });
    });
    
    if (!loaded) {
        // Check for parseInput as a useful partial success
        const parseLoaded = await new Promise((resolve) => {
            CallJsx.checkFunctionType(cs, 'parseInput', (result) => resolve(result === 'function'));
        });
        if (loadErrors.length) {
            const first = loadErrors[0];
            const hintPath = jsxDir + first;
            context.showMessage(`JSX load warnings: ${loadErrors.join(', ')}. First missing/failed: ${hintPath}`, 'error');
        }
    }
}

// Robust loader that handles file:// URLs and %20 in paths within ExtendScript itself
async function loadJSXFilesRobust(context) {
    const cs = context.cs;
    const CallJsx = window.CallJsx;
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

    const jsxFiles = ['buildSlates.jsx'];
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
                            p = decodeURI(p.replace(/^file:\\/\\//,''));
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
                if (!result || result === 'EvalScript error.' || result.indexOf('ERROR:') === 0 || result.indexOf('FILE_NOT_FOUND:') === 0) {
                    loadErrors.push(filename);
                }
                resolve();
            });
        });
    }

    const okBuild = await new Promise((resolve) => CallJsx.checkFunctionType(cs, 'buildSlatesInTimeline', (r) => resolve(r === 'function')));
    const okParse = await new Promise((resolve) => CallJsx.checkFunctionType(cs, 'parseInput', (r) => resolve(r === 'function')));

    if (!okBuild && !okParse) {
        const msg = `JSX load warnings: ${loadErrors.join(', ')}. First missing/failed: ${jsxDir + (loadErrors[0] || '')}`;
        context.showMessage(msg, 'error');
        throw new Error('JSX failed to load');
    }
}

// Last‑resort loader: read JSX files in the panel (CEP fs or Node fs) and eval as text in ExtendScript
async function injectJSXFromFiles(context) {
    const cs = context.cs;
    const CallJsx = window.CallJsx;

    // Resolve folder path
    const rawExtPath = cs.getSystemPath(cs.SystemPath.EXTENSION);
    const normalizePath = (p) => {
        try { return decodeURI((p || '').replace(/^file:\/\//, '')); } catch (_) { return p || ''; }
    };
    const extPath = normalizePath(rawExtPath);
    const jsxDir = (extPath.endsWith('/') ? extPath : extPath + '/') + 'jsx/';

    const jsxFiles = ['buildSlates.jsx'];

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
    const okBuild = await new Promise((resolve) => CallJsx.checkFunctionType(cs, 'buildSlatesInTimeline', (r) => resolve(r === 'function')));
    const okParse = await new Promise((resolve) => CallJsx.checkFunctionType(cs, 'parseInput', (r) => resolve(r === 'function')));
    if (!okBuild && !okParse) {
        throw new Error('Injected JSX functions not available');
    }
}

async function injectCriticalFunctions(context) {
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

    // Final test
    const CallJsx = window.CallJsx;
    await new Promise((resolve) => {
        CallJsx.checkFunctionType(context.cs, 'parseInput', (result) => {
            if (result !== 'function') {
                console.error('Direct injection failed too');
            }
            resolve();
        });
    });
}