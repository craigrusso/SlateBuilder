// Data parsing and validation utilities
import { DOM_IDS, getElement } from '../dom/ids.js';

export function handleParseInput(context) {
    context.showMessage('Parsing input data...', 'info');
    
    const inputText = getElement(DOM_IDS.inputText).value.trim();
    if (!inputText) {
        context.showMessage('Please enter slate data', 'error');
        return;
    }
    
    // Use the CSV parsing module
    try {
        const parsed = window.CsvParser.parseCsv(inputText);
        const normalized = window.CsvNormalizer.normalizeSlates(parsed);
        const validationErrors = window.CsvNormalizer.validateParsedInput(normalized);
        if (validationErrors.length > 0) {
            context.showMessage(`Parse errors: ${validationErrors.join(', ')}`, 'error');
            context.parsedData = null;
            getElement(DOM_IDS.buildBtn).disabled = true;
            return;
        }
        // Convert to CEP format - NO DEFAULT VALUES, use blanks
        const normalizedItems = normalized.titles.map((titleObj) => {
            if (typeof titleObj === 'string') {
                return {
                    title: titleObj,
                    evs: normalized.evs || '',
                    music: normalized.music || '',
                    date: '',
                    project: normalized.project || ''
                };
            }
            return {
                title: titleObj.title,
                evs: titleObj.evs || normalized.evs || '',
                music: titleObj.music || normalized.music || '',
                date: titleObj.date || '',
                project: normalized.project || ''
            };
        });
        context.parsedData = {
            project: normalized.project || '',
            evs: normalized.evs || '',
            music: normalized.music || '',
            type: normalized.hasDetailedData ? 'csv' : 'smart',
            items: normalizedItems,
            titles: normalizedItems, // Maintain compatibility with legacy JSX expectations
            hasDetailedData: normalized.hasDetailedData === true
        };
        const itemCount = context.parsedData.items.length;
        context.showMessage(`Parsed ${itemCount} slates successfully (${normalized.hasDetailedData ? 'CSV' : 'TXT'})`, 'success');
        getElement(DOM_IDS.buildBtn).disabled = false;
        
        // These will be imported from their respective modules in caller
        // resetSlateIndex(context); 
        // updatePreview(context);
    } catch (error) {
        console.error('Parse error:', error);
        context.showMessage(`Parse error: ${error.message}`, 'error');
        context.parsedData = null;
        getElement(DOM_IDS.buildBtn).disabled = true;
    }
}