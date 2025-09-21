// Basic test script without imports
console.log('Test script loading...');

function debugLog(message) {
    try {
        var debugElement = document.getElementById('debugLog');
        if (debugElement) {
            var timestamp = new Date().toLocaleTimeString();
            debugElement.innerHTML += '<br/>[' + timestamp + '] ' + message;
            debugElement.scrollTop = debugElement.scrollHeight;
        }
        console.log('[DEBUG] ' + message);
    } catch (e) {
        console.error('Debug log error:', e);
    }
}

debugLog('Test script started');

// Test immediately
setTimeout(function() {
    debugLog('Timeout test executing...');
    
    // Test CSInterface
    debugLog('Checking for CSInterface...');
    if (typeof CSInterface !== 'undefined') {
        debugLog('CSInterface class found');
        try {
            var cs = new CSInterface();
            debugLog('CSInterface created successfully');
            
            // Test basic ExtendScript
            if (cs.evalScript) {
                debugLog('evalScript method exists, testing...');
                cs.evalScript('1 + 1', function(result) {
                    debugLog('ExtendScript result: ' + result + ' (type: ' + typeof result + ')');
                });
            } else {
                debugLog('evalScript method NOT available');
            }
        } catch (e) {
            debugLog('CSInterface creation failed: ' + e.toString());
        }
    } else {
        debugLog('CSInterface class NOT found');
    }
}, 1000);

// Wait for DOM to be ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
        debugLog('DOM ready event fired');
    });
} else {
    debugLog('DOM already ready');
}

debugLog('Test script loaded');