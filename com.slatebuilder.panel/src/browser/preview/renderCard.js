// Preview card rendering - renders individual slate preview
function renderCard(currentItem) {
    // Get preview elements
    const previewTitle = document.getElementById('previewTitle');
    const previewDate = document.getElementById('previewDate');
    const previewEvs = document.getElementById('previewEvs');
    const previewMusic = document.getElementById('previewMusic');
    const previewTrt = document.getElementById('previewTrt');
    
    if (!currentItem) {
        // Clear preview if no item
        if (previewTitle) previewTitle.textContent = 'PROJECT NAME';
        if (previewDate) previewDate.textContent = '09/18/2025';
        if (previewEvs) previewEvs.textContent = 'EVS NAME';
        if (previewMusic) previewMusic.textContent = 'MUSIC: MUSIC CUT';
        if (previewTrt) previewTrt.textContent = 'TRT: 1:30';
        return;
    }
    
    // Update preview elements with current slate data
    if (previewTitle) previewTitle.textContent = currentItem.title || 'PROJECT NAME';
    if (previewEvs) previewEvs.textContent = currentItem.evs || ''; // Show blank if no EVS
    if (previewMusic) {
        // Only show "MUSIC: " prefix if there's actually music data
        if (currentItem.music && currentItem.music.trim()) {
            previewMusic.textContent = `MUSIC: ${currentItem.music}`;
        } else {
            previewMusic.textContent = ''; // Show blank if no music
        }
    }
    if (previewDate) previewDate.textContent = currentItem.date || ''; // Show blank if no date
    if (previewTrt) previewTrt.textContent = ''; // Always blank - no default TRT
}

// Export for use in panel.js
window.PreviewCard = {
    renderCard: renderCard
};