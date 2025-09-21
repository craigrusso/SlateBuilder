/**
 * CSV Service - Browser-compatible CSV parsing
 * Under 300 lines, focused responsibility
 */

const csvService = {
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
    },

    stripBOM(content) {
        return content.replace(/^\uFEFF/, '');
    },

    isPlaceholderRow(desc, date, evs) {
        const placeholderPatterns = [
            /^(example|sample|test|placeholder)/i,
            /^(title|description|matchup)/i,
            /^(\s*-\s*|\s*\.\.\.\s*)$/
        ];
        
        return placeholderPatterns.some(pattern => 
            pattern.test(desc) || pattern.test(date) || pattern.test(evs)
        );
    },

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
        
        const firstLine = parsedLines[0];
        const hasHeader = firstLine.some(cell => 
            cell.toUpperCase().includes('DATE') || 
            cell.toUpperCase().includes('DESCRIPTION') || 
            cell.toUpperCase().includes('MATCHUP')
        );
        
        let dataLines, headerIndexes;
        
        if (hasHeader) {
            const header = firstLine.map(h => h.toUpperCase());
            headerIndexes = {
                DATE: header.indexOf('DATE'),
                DESC: Math.max(header.indexOf('DESCRIPTION'), header.indexOf('MATCHUP')),
                EVS: header.indexOf('EVS'), 
                MUSIC: header.indexOf('MUSIC')
            };
            dataLines = parsedLines.slice(1);
        } else {
            headerIndexes = { DATE: 0, DESC: 2, EVS: 3, MUSIC: 4 };
            dataLines = parsedLines;
        }
        
        const titles = [];
        dataLines.forEach((row, index) => {
            const desc = headerIndexes.DESC >= 0 ? (row[headerIndexes.DESC] || '') : (row[0] || '');
            const date = headerIndexes.DATE >= 0 ? (row[headerIndexes.DATE] || '') : '';
            const evs = headerIndexes.EVS >= 0 ? (row[headerIndexes.EVS] || '') : '';
            const music = headerIndexes.MUSIC >= 0 ? (row[headerIndexes.MUSIC] || '') : '';
            
            if (this.isPlaceholderRow(desc, date, evs)) {
                return;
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
            project: '',
            evs: '',
            music: '',
            titles: titles,
            hasDetailedData: true
        };
    }
};