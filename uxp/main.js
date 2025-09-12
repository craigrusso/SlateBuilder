// Slate Builder UXP Implementation
// Simplified JavaScript version without React

const { entrypoints } = require('uxp');

let parsedData = null;
let slateSpecs = [];

// Simple timecode conversion (simplified for testing)
function timecodeToFrames(tc, fps = 29.97) {
    const parts = tc.split(/[:;]/);
    const h = parseInt(parts[0]) || 0;
    const m = parseInt(parts[1]) || 0; 
    const s = parseInt(parts[2]) || 0;
    const f = parseInt(parts[3]) || 0;
    
    const frameRate = Math.ceil(fps);
    return h * 3600 * frameRate + m * 60 * frameRate + s * frameRate + f;
}

function framesToTimecode(frames, fps = 29.97, dropFrame = true) {
    const frameRate = Math.ceil(fps);
    const totalSeconds = Math.floor(frames / frameRate);
    const remainingFrames = frames % frameRate;
    
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    
    const sep = dropFrame ? ';' : ':';
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}${sep}${remainingFrames.toString().padStart(2, '0')}`;
}

function parseTxtInput(text) {
    const lines = text.split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0);

    if (lines.length < 3) {
        throw new Error('Need at least Project, EVS, and Music lines');
    }

    return {
        project: lines[0] || '',
        evs: lines[1] || '',
        music: lines[2] || '',
        titles: lines.slice(3).filter(title => title.length > 0)
    };
}

function planSlates(titles, fps = 29.97, slateDuration = 5, blackDuration = 5) {
    if (!titles || titles.length === 0) {
        return [];
    }

    const frameRate = Math.ceil(fps);
    const slateFrames = slateDuration * frameRate;
    const blackFrames = blackDuration * frameRate;
    
    return titles.map((title, index) => {
        let slateStart, contentStart;
        
        if (index === 0) {
            slateStart = timecodeToFrames('00:59:50:00', fps);
            contentStart = timecodeToFrames('01:00:00:00', fps);
        } else {
            const baseTime = timecodeToFrames('01:00:00:00', fps);
            contentStart = baseTime + (index * 60 * frameRate);
            slateStart = contentStart - (10 * frameRate); // 10 seconds before (5s slate + 5s black)
        }
        
        return {
            index: index + 1,
            title,
            slateStart,
            slateEnd: slateStart + slateFrames,
            blackStart: slateStart + slateFrames,
            blackEnd: slateStart + slateFrames + blackFrames,
            contentStart,
            timecode: framesToTimecode(slateStart, fps, fps === 29.97)
        };
    });
}

async function createSlateInPremiere(spec, data) {
    try {
        // Get Premiere Pro app reference
        const app = require('premierepro');
        
        if (!app || !app.project) {
            throw new Error('Premiere Pro not available or no project open');
        }

        const activeSequence = app.project.activeSequence;
        if (!activeSequence) {
            throw new Error('No active sequence found. Please create or select a sequence.');
        }

        // This is a simplified version - in a real implementation we would:
        // 1. Create/import a text graphic or mogrt
        // 2. Set the text content for each layer
        // 3. Position it on the timeline
        // 4. Add black video after it
        // 5. Add markers
        
        console.log(`Would create slate "${spec.title}" at ${spec.timecode}`);
        console.log(`Project: ${data.project}, EVS: ${data.evs}, Music: ${data.music}`);
        
        return true;
        
    } catch (error) {
        console.error('Error creating slate:', error);
        throw error;
    }
}

function updatePreview() {
    const previewEl = document.getElementById('preview');
    
    if (!parsedData || !slateSpecs.length) {
        previewEl.innerHTML = '<p style="color: #666;">Parse input to see preview</p>';
        return;
    }

    let html = `
        <div><strong>Project:</strong> ${escapeHtml(parsedData.project)}</div>
        <div><strong>EVS:</strong> ${escapeHtml(parsedData.evs)}</div>
        <div><strong>Music:</strong> ${escapeHtml(parsedData.music)}</div>
        <div style="margin-top: 12px;"><strong>Slates (${slateSpecs.length}):</strong></div>
    `;

    slateSpecs.forEach(spec => {
        html += `
            <div style="background: #3a3a3a; padding: 8px; margin: 4px 0; border-radius: 3px;">
                <strong>#${spec.index}: ${escapeHtml(spec.title)}</strong><br>
                <small>Start: ${spec.timecode} | Content: ${framesToTimecode(spec.contentStart, 29.97, true)}</small>
            </div>
        `;
    });

    previewEl.innerHTML = html;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showMessage(text, type = 'info') {
    // Simple message display
    const previewEl = document.getElementById('preview');
    const className = type === 'error' ? 'error' : type === 'success' ? 'success' : '';
    previewEl.innerHTML = `<div class="${className}">${escapeHtml(text)}</div>`;
    
    if (type !== 'error') {
        setTimeout(() => updatePreview(), 3000);
    }
}

// Initialize the panel
entrypoints.setup({
    panels: {
        'slate-builder-panel': {
            create: (document) => {
                // Event listeners
                document.getElementById('parseBtn').addEventListener('click', () => {
                    try {
                        const inputText = document.getElementById('inputText').value.trim();
                        if (!inputText) {
                            showMessage('Please enter some text to parse', 'error');
                            return;
                        }

                        parsedData = parseTxtInput(inputText);
                        slateSpecs = planSlates(parsedData.titles);
                        updatePreview();
                        
                        document.getElementById('buildBtn').disabled = false;
                        showMessage('Input parsed successfully!', 'success');
                        
                    } catch (error) {
                        showMessage(`Parse error: ${error.message}`, 'error');
                        parsedData = null;
                        slateSpecs = [];
                        document.getElementById('buildBtn').disabled = true;
                    }
                });

                document.getElementById('buildBtn').addEventListener('click', async () => {
                    if (!parsedData || !slateSpecs.length) return;

                    document.getElementById('buildBtn').disabled = true;
                    showMessage('Creating slates...', 'info');

                    try {
                        // Test if Premiere Pro API is available
                        const app = require('premierepro');
                        
                        if (!app) {
                            throw new Error('Premiere Pro API not available');
                        }

                        if (!app.project || !app.project.activeSequence) {
                            throw new Error('No active sequence found. Please create or select a sequence in Premiere Pro.');
                        }

                        // For now, just log what we would do
                        console.log('Would create', slateSpecs.length, 'slates');
                        slateSpecs.forEach((spec, i) => {
                            console.log(`Slate ${i + 1}: "${spec.title}" at ${spec.timecode}`);
                        });

                        showMessage(`Would create ${slateSpecs.length} slates (Premiere API integration needed)`, 'info');

                    } catch (error) {
                        showMessage(`Build error: ${error.message}`, 'error');
                    } finally {
                        document.getElementById('buildBtn').disabled = false;
                    }
                });

                document.getElementById('undoBtn').addEventListener('click', () => {
                    showMessage('Undo functionality would remove generated slates', 'info');
                });

                return document.body;
            }
        }
    }
});