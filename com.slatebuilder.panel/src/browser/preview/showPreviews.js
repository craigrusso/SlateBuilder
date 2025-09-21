// Preview orchestration - coordinates preview rendering
export function showPreviews(parsedData, currentSlateIndex = 0) {
    // Use existing preview rendering modules
    const currentItem = window.PreviewList.renderList(parsedData, currentSlateIndex);
    window.PreviewCard.renderCard(currentItem);
}

export function updatePreview(context) {
    showPreviews(context.parsedData, context.currentSlateIndex);
}

// Navigation helpers
export function nextSlate(context) {
    if (context.parsedData && context.parsedData.items && context.currentSlateIndex < context.parsedData.items.length - 1) {
        context.currentSlateIndex++;
        updatePreview(context);
    }
}

export function prevSlate(context) {
    if (context.parsedData && context.parsedData.items && context.currentSlateIndex > 0) {
        context.currentSlateIndex--;
        updatePreview(context);
    }
}

export function resetSlateIndex(context) {
    context.currentSlateIndex = 0;
}