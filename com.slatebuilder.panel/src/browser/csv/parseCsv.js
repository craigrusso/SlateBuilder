// Pure CSV parsing function - handles both CSV and TXT formats
function stripBOM(content) {
    if (content.charCodeAt(0) === 0xfeff) {
        return content.substring(1);
    }
    return content;
}

function parseCSVLine(line) {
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

function isPlaceholderRow(description, date, evs) {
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

function parseCSVData(content) {
    const cleanContent = stripBOM(content);
    const lines = cleanContent
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(line => line.length > 0);

    if (lines.length < 1) {
        throw new Error('CSV cannot be empty');
    }

    const parsedLines = lines.map(line => parseCSVLine(line));
    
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
        if (isPlaceholderRow(desc, date, evs)) {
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

function parseTxtData(content) {
    const cleanContent = stripBOM(content);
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

// Main entry point for parsing
function parseCsv(content) {
    const isCSV = content.includes(',') || content.includes(';');
    
    if (isCSV) {
        return parseCSVData(content);
    } else {
        return parseTxtData(content);
    }
}

// Export for use in panel.js
window.CsvParser = {
    parseCsv: parseCsv,
    parseCSVData: parseCSVData,
    parseTxtData: parseTxtData,
    parseCSVLine: parseCSVLine,
    stripBOM: stripBOM,
    isPlaceholderRow: isPlaceholderRow
};