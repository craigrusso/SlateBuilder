function testJSX() {
    $.writeln("JSX Test function called successfully!");
    return JSON.stringify({ok: true, message: "JSX is working"});
}

function testWithParams(text, kind, globals) {
    // Test function with parameters - just return success without using params
    return JSON.stringify({ok: true, message: "testWithParams called successfully"});
}

function testSimpleGlobal() {
    // Simplest possible global variable test
    return JSON.stringify({ok: true, message: "testSimpleGlobal works"});
}

function testWithGlobals() {
    // Test function using global variables instead of parameters
    try {
        var text = $.global.parseText || "no text";
        var kind = $.global.parseKind || "no kind";
        var globals = $.global.parseGlobals || {};
        
        return JSON.stringify({
            ok: true, 
            message: "testWithGlobals worked",
            data: {
                text: text,
                kind: kind,
                globals: globals
            }
        });
    } catch(e) {
        return JSON.stringify({ok: false, error: String(e)});
    }
}

function testParseInput(text, kind, globals) {
    try {
        return JSON.stringify({
            ok: true, 
            debug: {
                textLength: text.length,
                textPreview: text.substring(0, 100),
                kind: kind,
                globals: globals
            },
            data: {
                project: "TEST", 
                evs: "TEST", 
                music: "TEST", 
                items: [{title: "Test Item", evs: "TEST_EVS", music: "TEST_MUSIC", date: "8/7/2025"}]
            }
        });
    } catch(e) {
        return JSON.stringify({ok: false, error: String(e)});
    }
}

// Add a simple parseInput function for testing
function parseInput(text, kind, globals) {
    try {
        $.writeln("parseInput called with text: " + text);
        $.writeln("parseInput called with kind: " + kind);
        $.writeln("parseInput text type: " + typeof text);
        
        // Ensure text is a string
        if (typeof text !== 'string') {
            text = String(text || '');
        }
        
        // Simple parsing logic for testing
        var lines = text.split('\n').filter(function(line) { 
            return line && typeof line === 'string' && line.trim().length > 0; 
        });
        
        if (lines.length === 0) {
            throw "No input data provided";
        }
        
        var project = "Default Project";
        var evs = "Default EVS";
        var music = "Default Music";
        var items = [];
        
        if (lines.length === 1) {
            // Single line - treat as title
            items.push({
                title: lines[0],
                project: project,
                evs: evs,
                music: music,
                date: null
            });
        } else if (lines.length >= 3) {
            // Multi-line: Project, EVS, Music, then titles
            project = lines[0];
            evs = lines[1];
            music = lines[2];
            
            for (var i = 3; i < lines.length; i++) {
                if (lines[i] && typeof lines[i] === 'string' && lines[i].trim()) {
                    items.push({
                        title: lines[i],
                        project: project,
                        evs: evs,
                        music: music,
                        date: null
                    });
                }
            }
        } else {
            throw "Need at least 1 line (title only) or 3+ lines (Project, EVS, Music, then titles)";
        }
        
        return JSON.stringify({
            ok: true,
            data: {
                project: project,
                evs: evs,
                music: music,
                items: items
            }
        });
        
    } catch(e) {
        $.writeln("parseInput error: " + String(e));
        return JSON.stringify({ok: false, error: String(e)});
    }
}