// Preview list rendering - manages navigation and displays current slate
function renderList(parsedData, currentSlateIndex) {
    // Get preview navigation elements
    const previewNav = document.getElementById('previewNav');
    const slateCounter = document.getElementById('slateCounter');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    
    if (!parsedData || !parsedData.items || parsedData.items.length === 0) {
        // Hide navigation if no data
        if (previewNav) previewNav.style.display = 'none';
        return null;
    }
    
    // Show navigation controls
    if (previewNav) previewNav.style.display = 'block';
    
    // Update counter
    const totalSlates = parsedData.items.length;
    if (slateCounter) slateCounter.textContent = `${currentSlateIndex + 1} / ${totalSlates}`;
    
    // Enable/disable buttons
    if (prevBtn) prevBtn.disabled = currentSlateIndex === 0;
    if (nextBtn) nextBtn.disabled = currentSlateIndex >= totalSlates - 1;
    
    // Return current item for card rendering
    return parsedData.items[currentSlateIndex];
}

// Export for use in panel.js
window.PreviewList = {
    renderList: renderList
};