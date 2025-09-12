function parseSlateInput(inputData, inputType) {
    try {
        inputType = inputType || 'txt';
        
        if (inputType.toLowerCase() === 'csv') {
            return parseCSVInput(inputData);
        } else {
            return parseTXTInput(inputData);
        }
    } catch (error) {
        return JSON.stringify({
            success: false,
            error: "Parse error: " + error.toString()
        });
    }
}

function isValidMDY(s) {
    if (!s) return false;
    var trimmed = String(s).trim();
    var match = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!match) return false;
    
    var mm = parseInt(match[1], 10);
    var dd = parseInt(match[2], 10);
    var yyyy = parseInt(match[3], 10);
    
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31 || yyyy < 1900) return false;
    return true;
}

function isPlaceholderDate(s) {
    if (!s) return true;
    var v = String(s).trim().toLowerCase();
    return (
        v === "" ||
        v === "x" || v === "xx" || v === "xxx" ||
        v === "x/xx/xxxx" || v === "xx/xx/xxxx" ||
        /^-+$/.test(v)
    );
}

function isPlaceholderDesc(s) {
    var v = (s || "").trim();
    return !v || v.toLowerCase() === "description";
}

function csvToRows(csvText) {
    var lines = csvText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
    var rows = [];
    
    for (var i = 0; i < lines.length; i++) {
        var cells = lines[i].split(",");
        var trimmedCells = [];
        for (var j = 0; j < cells.length; j++) {
            trimmedCells.push(cells[j].trim());
        }
        rows.push(trimmedCells);
    }
    
    return rows;
}

function parseCSVInput(csvText) {
    var rows = csvToRows(csvText);
    var validRows = [];
    
    for (var i = 0; i < rows.length; i++) {
        var hasContent = false;
        for (var j = 0; j < rows[i].length; j++) {
            if (rows[i][j].length > 0) {
                hasContent = true;
                break;
            }
        }
        if (hasContent) {
            validRows.push(rows[i]);
        }
    }
    
    if (validRows.length === 0) {
        throw new Error("Empty CSV");
    }
    
    var hdr = validRows[0];
    var headerIndices = {};
    
    for (var i = 0; i < hdr.length; i++) {
        var headerName = hdr[i].toUpperCase();
        if (headerName === "DATE") headerIndices.DATE = i;
        if (headerName === "DESCRIPTION") headerIndices.DESC = i;
        if (headerName === "EVS") headerIndices.EVS = i;
        if (headerName === "MUSIC") headerIndices.MUSIC = i;
    }
    
    var hasHeader = Object.keys(headerIndices).length > 0;
    var dataRows = hasHeader ? validRows.slice(1) : validRows;
    
    var items = [];
    var globalProject = "";
    var globalEVS = "";
    var globalMusic = "";
    
    for (var i = 0; i < dataRows.length; i++) {
        var r = dataRows[i];
        var desc = (headerIndices.DESC >= 0 ? r[headerIndices.DESC] : r[0] || "").trim();
        
        if (isPlaceholderDesc(desc)) continue;
        
        var dateCell = headerIndices.DATE >= 0 ? (r[headerIndices.DATE] || "") : "";
        var evsCell = headerIndices.EVS >= 0 ? (r[headerIndices.EVS] || "") : "";
        var musicCell = headerIndices.MUSIC >= 0 ? (r[headerIndices.MUSIC] || "") : "";
        
        var dateVal = null;
        if (!isPlaceholderDate(dateCell) && isValidMDY(dateCell)) {
            dateVal = dateCell;
        }
        
        items.push({
            title: desc,
            evs: evsCell || globalEVS,
            music: musicCell || globalMusic,
            date: dateVal
        });
    }
    
    return JSON.stringify({
        success: true,
        data: {
            projectName: globalProject,
            evsName: globalEVS,
            musicCut: globalMusic,
            items: items
        }
    });
}

function parseTXTInput(inputData) {
    var lines = inputData.split('\n');
    var cleanLines = [];
    
    for (var i = 0; i < lines.length; i++) {
        var line = lines[i].replace(/\r/g, '').trim();
        if (line.length > 0) {
            cleanLines.push(line);
        }
    }
    
    if (cleanLines.length < 4) {
        throw new Error("Minimum 4 lines required: Project Name, EVS Name, Music Cut, and at least one slate title");
    }
    
    var projectName = cleanLines[0];
    var evsName = cleanLines[1];
    var musicCut = cleanLines[2];
    var items = [];
    
    for (var i = 3; i < cleanLines.length; i++) {
        items.push({
            title: cleanLines[i],
            evs: evsName,
            music: musicCut,
            date: null
        });
    }
    
    return JSON.stringify({
        success: true,
        data: {
            projectName: projectName,
            evsName: evsName,
            musicCut: musicCut,
            items: items
        }
    });
}