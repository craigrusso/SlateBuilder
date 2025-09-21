/**
 * Initialization - Browser-compatible initialization and global functions
 * Under 300 lines, handles startup and global scope
 */

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM ready, creating SlateBuilderCEP instance...');
    window.slateBuilder = new SlateBuilderCEP();
});

// Global functions for HTML onclick handlers
window.nextSlate = function() {
    if (window.slateBuilder) {
        window.slateBuilder.nextSlate();
    }
};

window.prevSlate = function() {
    if (window.slateBuilder) {
        window.slateBuilder.prevSlate();
    }
};

// Global error handling
window.addEventListener('error', (event) => {
    console.error('Global error:', event.error);
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
});

console.log('Slate Builder CEP script loaded.');