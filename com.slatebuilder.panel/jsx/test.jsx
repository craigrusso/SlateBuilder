testJSX = function() {
    $.writeln("testJSX called successfully!");
    return JSON.stringify({ok: true, message: "testJSX working", timestamp: new Date().toString()});
};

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

// parseInput function removed - using main parseInput.jsx instead

function testProjectStatus() {
    try {
        var result = {
            ok: true,
            hasProject: !!app.project,
            projectName: app.project ? app.project.name : "No project",
            hasActiveSequence: !!(app.project && app.project.activeSequence),
            sequenceName: (app.project && app.project.activeSequence) ? app.project.activeSequence.name : "No sequence"
        };
        
        return JSON.stringify(result);
    } catch(e) {
        return JSON.stringify({ok: false, error: String(e)});
    }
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