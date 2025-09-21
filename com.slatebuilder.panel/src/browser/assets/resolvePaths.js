// Asset path resolution functions
function resolveMogrtPath(cs) {
    try {
        const rawExtPath = cs.getSystemPath(cs.SystemPath.EXTENSION) || '';
        const extPath = String(rawExtPath).replace(/^file:\/\//, '');
        // Default location where build script copies BLANK_SLATE.mogrt
        return (extPath.endsWith('/') ? extPath : extPath + '/') + 'mogrt/BLANK_SLATE.mogrt';
    } catch (_) { 
        return ''; 
    }
}

function resolveBlackPath() {
    // BLACK.png is referenced in JSX and imported into Premiere project
    return 'BLACK.png';
}

function resolveTonePath() {
    // tone.wav is referenced in JSX and imported into Premiere project  
    return 'tone.wav';
}

function resolveAllPaths(cs) {
    return {
        mogrt: resolveMogrtPath(cs),
        black: resolveBlackPath(),
        tone: resolveTonePath()
    };
}

// Export for use in panel.js
window.AssetResolver = {
    resolveMogrtPath: resolveMogrtPath,
    resolveBlackPath: resolveBlackPath,
    resolveTonePath: resolveTonePath,
    resolveAllPaths: resolveAllPaths
};