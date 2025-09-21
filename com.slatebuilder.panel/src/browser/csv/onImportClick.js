// Import CSV file handler - file picker and auto-parse logic
import { DOM_IDS, getElement } from '../dom/ids.js';

export function handleImportClick(context) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,.txt';
    input.style.display = 'none';
    document.body.appendChild(input);
    
    input.onchange = (event) => {
        const file = event.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const content = e.target.result;
                getElement(DOM_IDS.inputText).value = content;
                
                const lines = content.split('\n').length;
                const isCSV = content.includes(',');
                context.showMessage(`Loaded ${file.name}: ${lines} lines (${isCSV ? 'CSV' : 'TXT'} format)`, 'success');
                
                // Auto-parse the imported data
                setTimeout(() => {
                    context.parseInput();
                    context.showMessage(`✅ Data parsed automatically from ${file.name}`, 'success');
                }, 100);
            };
            reader.readAsText(file);
        }
        document.body.removeChild(input);
    };
    
    input.click();
}