/**
 * UI Service - Browser-compatible UI utilities
 * Under 300 lines, focused responsibility
 */

const ui = {
    showMessage(message, type = 'info') {
        console.log(`[${type.toUpperCase()}] ${message}`);
        
        let messageContainer = document.getElementById('messageContainer');
        if (!messageContainer) {
            messageContainer = document.createElement('div');
            messageContainer.id = 'messageContainer';
            messageContainer.style.cssText = `
                position: fixed;
                top: 10px;
                right: 10px;
                z-index: 10000;
                max-width: 300px;
            `;
            document.body.appendChild(messageContainer);
        }
        
        const messageEl = document.createElement('div');
        messageEl.className = `message message-${type}`;
        messageEl.textContent = message;
        messageEl.style.cssText = `
            background: ${this.getMessageColor(type)};
            color: white;
            padding: 10px 15px;
            margin-bottom: 5px;
            border-radius: 4px;
            animation: slideIn 0.3s ease-in-out;
        `;
        
        messageContainer.appendChild(messageEl);
        
        const delay = type === 'error' ? 5000 : 3000;
        setTimeout(() => {
            if (messageEl.parentNode) {
                messageEl.style.animation = 'slideOut 0.3s ease-in-out';
                setTimeout(() => messageEl.remove(), 300);
            }
        }, delay);
    },

    getMessageColor(type) {
        const colors = {
            info: '#007acc',
            success: '#28a745',
            error: '#dc3545',
            warning: '#ffc107'
        };
        return colors[type] || colors.info;
    },

    setBuildButtonEnabled(buttonId, enabled) {
        const button = document.getElementById(buttonId);
        if (button) {
            button.disabled = !enabled;
            button.style.opacity = enabled ? '1' : '0.6';
            button.style.cursor = enabled ? 'pointer' : 'not-allowed';
        }
    },

    getElementValue(elementId, defaultValue = '') {
        const element = document.getElementById(elementId);
        return element ? element.value : defaultValue;
    },

    initializeUI() {
        const style = document.createElement('style');
        style.textContent = `
            @keyframes slideIn {
                from { opacity: 0; transform: translateX(100%); }
                to { opacity: 1; transform: translateX(0); }
            }
            @keyframes slideOut {
                from { opacity: 1; transform: translateX(0); }
                to { opacity: 0; transform: translateX(100%); }
            }
            .message {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
                font-size: 13px;
                line-height: 1.4;
                box-shadow: 0 2px 8px rgba(0,0,0,0.15);
            }
        `;
        document.head.appendChild(style);
    }
};