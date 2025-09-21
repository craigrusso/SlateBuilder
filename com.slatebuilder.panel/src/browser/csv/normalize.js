// Data validation and normalization functions
function validateParsedInput(input) {
    const errors = [];

    // Only require that we have some content to work with
    if (!input.titles || input.titles.length === 0) {
        errors.push('At least one slate title is required');
    }

    // Check individual titles
    input.titles.forEach((item, index) => {
        if (!item.title || item.title.trim().length === 0) {
            errors.push(`Slate ${index + 1} is missing a title`);
        }
    });

    return errors;
}

function normalizeSlates(parsedData) {
    // Keep the data format intact, just ensure consistency
    if (!parsedData || !parsedData.titles) {
        return parsedData;
    }

    // Normalize titles array - ensure all required fields exist
    const normalizedTitles = parsedData.titles.map(title => ({
        title: title.title || '',
        date: title.date || '',
        evs: title.evs || '',
        music: title.music || ''
    }));

    return {
        ...parsedData,
        titles: normalizedTitles
    };
}

// Export for use in panel.js
window.CsvNormalizer = {
    validateParsedInput: validateParsedInput,
    normalizeSlates: normalizeSlates
};