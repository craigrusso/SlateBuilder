function parseInput(text, kind, globals) {
    try {
        $.writeln("=== parseInput JSX START ===");
        $.writeln("parseInput JSX called with arguments.length: " + arguments.length);
        
        // Handle case where parameters might not be passed correctly
        text = (arguments.length > 0) ? String(arguments[0] || "") : "";
        kind = (arguments.length > 1) ? String(arguments[1] || "") : "";
        globals = (arguments.length > 2) ? arguments[2] : {};
        
        $.writeln("parseInput JSX text: '" + text + "'");
        $.writeln("parseInput JSX text type: " + typeof text);
        $.writeln("parseInput JSX kind: '" + kind + "'"); 
        $.writeln("parseInput JSX globals type: " + typeof globals);
        
        // Validate input length
        if (text.length === 0) {
            throw "Input text cannot be empty";
        }
        
        var g = (typeof globals === 'string') ? JSON.parse(globals) : (globals || {});
        var project = String(g.project || "").trim();
        var evs = String(g.evs || "").trim(); 
        var music = String(g.music || "").trim();

        if ((kind || "").toLowerCase() === "csv") {
            $.writeln("parseInput: About to call csvRows");
            var rows;
            try {
                rows = csvRows(text);
                $.writeln("parseInput: csvRows returned " + rows.length + " rows");
            } catch (csvError) {
                $.writeln("parseInput: csvRows error: " + String(csvError));
                throw "CSV parsing failed: " + String(csvError);
            }
            if (!rows.length) throw "Empty CSV";
            
            var hdr = rows[0].map(function(h) { return h.toUpperCase(); });
            var idx = {
                DATE: hdr.indexOf("DATE"), 
                DESC: hdr.indexOf("DESCRIPTION"), 
                EVS: hdr.indexOf("EVS"), 
                MUSIC: hdr.indexOf("MUSIC"), 
                MATCHUP: hdr.indexOf("MATCHUP")
            };
            
            var data = rows.slice(1); // Skip header row
            var items = [];
            var skippedCount = 0;
            
            for (var i = 0; i < data.length; i++) {
                var r = data[i];
                var desc = idx.DESC >= 0 ? (r[idx.DESC] || "") : (r[0] || "");
                var matchup = idx.MATCHUP >= 0 ? (r[idx.MATCHUP] || "") : "";
                var dateCell = idx.DATE >= 0 ? (r[idx.DATE] || "") : "";
                var evsCell = idx.EVS >= 0 ? (r[idx.EVS] || "") : "";
                var musCell = idx.MUSIC >= 0 ? (r[idx.MUSIC] || "") : "";

                if (isPlaceholderRow(desc, matchup, dateCell, evsCell)) {
                    skippedCount++;
                    continue;
                }

                var useDate = (isValidMDY(dateCell)) ? dateCell : null;
                items.push({ 
                    project: project, 
                    title: desc, 
                    evs: evsCell || evs, 
                    music: musCell || music, 
                    date: useDate 
                });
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
            
        } else {
            var lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
            lines = lines.map(function(l) { 
                return l && typeof l === 'string' ? l.trim() : ''; 
            }).filter(function(l) { return l.length > 0; });
            
            if (lines.length === 1) {
                // Single line - treat as title with default values
                project = project || "Project Name";
                evs = evs || "EVS Name"; 
                music = music || "Music Cut";
                var items = [{
                    project: project, 
                    title: lines[0], 
                    evs: evs, 
                    music: music, 
                    date: null
                }];
            } else if (lines.length >= 3) {
                // Multi-line format: Project, EVS, Music, then titles
                project = lines[0]; 
                evs = lines[1]; 
                music = lines[2];
                var items = lines.slice(3).map(function(t) { 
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
                data: {
                    project: project, 
                    evs: evs, 
                    music: music, 
                    items: items
                }
            });
        }
    } catch(e) { 
        return JSON.stringify({ok: false, error: String(e)}); 
    }
}

function isPlaceholderRow(desc, matchup, date, evs) {
    var descLower = String(desc || "").trim().toLowerCase();
    var matchupLower = String(matchup || "").trim().toLowerCase();
    var evsLower = String(evs || "").trim().toLowerCase();
    var dateLower = String(date || "").trim().toLowerCase();
    
    if (descLower === "description" || 
        descLower === "" ||
        matchupLower === "team-team" || 
        evsLower === "evs_name" ||
        dateLower === "x/xx/xxxx" || 
        dateLower === "xx/xx/xxxx") {
        return true;
    }
    
    return false;
}

function isValidMDY(s) {
    var trimmed = String(s || "").trim();
    if (!trimmed) return false;
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
    if (!m) return false;
    var mm = parseInt(m[1], 10);
    var dd = parseInt(m[2], 10);
    var yy = parseInt(m[3], 10);
    return mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31 && yy >= 1900;
}

function csvRows(t) {
    var lines = t.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
    var rows = [];
    for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        if (line && typeof line === 'string' && line.trim()) {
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