// DOM element IDs used in panel.html
// Centralized to avoid hardcoded strings throughout codebase

export const DOM_IDS = {
    // Main controls
    inputText: 'inputText',
    importBtn: 'importBtn', 
    buildBtn: 'buildBtn',
    messageArea: 'messageArea',
    
    // Preview elements
    previewNav: 'previewNav',
    prevBtn: 'prevBtn',
    nextBtn: 'nextBtn',
    slateCounter: 'slateCounter',
    slatePreview: 'slatePreview',
    previewLogo: 'previewLogo',
    previewDate: 'previewDate',
    previewTitle: 'previewTitle',
    previewEvs: 'previewEvs',
    previewMusic: 'previewMusic',
    previewTrt: 'previewTrt',
    previewInfo: 'previewInfo',
    
    // Timeline controls
    firstSlateTime: 'firstSlateTime',
    slateInterval: 'slateInterval',
    slateDurationSeconds: 'slateDurationSeconds',
    blackDurationSeconds: 'blackDurationSeconds',
    timelinePlacementHelp: 'timelinePlacementHelp'
};

// Helper to get element by ID with error handling
export function getElement(id) {
    const element = document.getElementById(id);
    if (!element) {
        console.warn(`Element not found: ${id}`);
    }
    return element;
}

// Helper to get element by ID and throw if not found
export function getRequiredElement(id) {
    const element = document.getElementById(id);
    if (!element) {
        throw new Error(`Required element not found: ${id}`);
    }
    return element;
}