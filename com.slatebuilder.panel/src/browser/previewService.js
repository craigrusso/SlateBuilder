/**
 * Preview Service - Browser-compatible preview rendering
 * Under 300 lines, focused responsibility
 */

const previewService = {
    updatePreviews(parsedData, currentSlateIndex = 0) {
        if (!parsedData || !parsedData.titles || parsedData.titles.length === 0) {
            this.clearPreviews();
            return currentSlateIndex;
        }
        
        // Reset to first slate
        currentSlateIndex = 0;
        
        // Show navigation if multiple slates
        const previewNav = document.getElementById('previewNav');
        if (previewNav) {
            previewNav.style.display = parsedData.titles.length > 1 ? 'block' : 'none';
        }
        
        // Update counter and buttons
        this.updateSlateCounter(parsedData, currentSlateIndex);
        this.renderCurrentSlate(parsedData, currentSlateIndex);
        
        return currentSlateIndex;
    },
    
    updateSlateCounter(parsedData, currentSlateIndex) {
        const counter = document.getElementById('slateCounter');
        if (counter && parsedData && parsedData.titles) {
            counter.textContent = `${currentSlateIndex + 1} / ${parsedData.titles.length}`;
        }
        
        // Update navigation buttons
        const prevBtn = document.getElementById('prevBtn');
        const nextBtn = document.getElementById('nextBtn');
        
        if (prevBtn) prevBtn.disabled = currentSlateIndex === 0;
        if (nextBtn) nextBtn.disabled = currentSlateIndex >= parsedData.titles.length - 1;
    },
    
    renderCurrentSlate(parsedData, currentSlateIndex) {
        if (!parsedData || !parsedData.titles || parsedData.titles.length === 0) {
            return;
        }
        
        const slate = parsedData.titles[currentSlateIndex];
        if (!slate) return;
        
        // Update preview elements
        const previewDate = document.getElementById('previewDate');
        const previewTitle = document.getElementById('previewTitle');
        const previewEvs = document.getElementById('previewEvs');
        const previewMusic = document.getElementById('previewMusic');
        
        if (previewDate) {
            previewDate.textContent = slate.date || new Date().toLocaleDateString();
        }
        
        if (previewTitle) {
            previewTitle.textContent = slate.title || 'PROJECT NAME';
        }
        
        if (previewEvs) {
            previewEvs.textContent = slate.evs || 'EVS NAME';
        }
        
        if (previewMusic) {
            previewMusic.textContent = slate.music ? `MUSIC: ${slate.music}` : 'MUSIC: MUSIC CUT';
        }
    },
    
    clearPreviews() {
        const previewNav = document.getElementById('previewNav');
        if (previewNav) {
            previewNav.style.display = 'none';
        }
        
        // Reset to default content
        const previewDate = document.getElementById('previewDate');
        const previewTitle = document.getElementById('previewTitle');
        const previewEvs = document.getElementById('previewEvs');
        const previewMusic = document.getElementById('previewMusic');
        
        if (previewDate) previewDate.textContent = '09/18/2025';
        if (previewTitle) previewTitle.textContent = 'PROJECT NAME';
        if (previewEvs) previewEvs.textContent = 'EVS NAME';
        if (previewMusic) previewMusic.textContent = 'MUSIC: MUSIC CUT';
    },
    
    nextSlate(parsedData, currentSlateIndex) {
        if (parsedData && parsedData.titles && currentSlateIndex < parsedData.titles.length - 1) {
            currentSlateIndex++;
            this.updateSlateCounter(parsedData, currentSlateIndex);
            this.renderCurrentSlate(parsedData, currentSlateIndex);
        }
        return currentSlateIndex;
    },
    
    prevSlate(parsedData, currentSlateIndex) {
        if (currentSlateIndex > 0) {
            currentSlateIndex--;
            this.updateSlateCounter(parsedData, currentSlateIndex);
            this.renderCurrentSlate(parsedData, currentSlateIndex);
        }
        return currentSlateIndex;
    }
};