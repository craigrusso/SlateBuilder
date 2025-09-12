/**
 * Safe JSX Communication Bridge
 * Handles data passing to ExtendScript without template literal injection vulnerabilities
 */
class JSXBridge {
    constructor(csInterface) {
        this.cs = csInterface;
        this.globalVarCounter = 0;
    }

    /**
     * Safely call JSX function with parameters
     * @param {string} functionName - JSX function name
     * @param {Array} params - Parameters to pass
     * @param {Function} callback - Result callback
     */
    safeCall(functionName, params = [], callback = null) {
        // Create unique global variables for each parameter
        const globalVars = params.map((param, index) => {
            const varName = `jsxBridgeParam_${this.globalVarCounter}_${index}`;
            this.globalVarCounter++;
            return { varName, value: param };
        });

        // Build the script to set global variables and call function
        let script = '';
        
        // Set global variables
        globalVars.forEach(({varName, value}) => {
            script += `$.global.${varName} = ${JSON.stringify(value)};\n`;
        });
        
        // Call function with global variables
        const paramRefs = globalVars.map(({varName}) => `$.global.${varName}`).join(', ');
        script += `${functionName}(${paramRefs});`;
        
        // Debug logging
        console.log(`JSXBridge executing: ${functionName}`);
        console.log(`Script: ${script}`);
        
        // Execute script
        this.cs.evalScript(script, (result) => {
            console.log(`JSXBridge result: ${result}`);
            
            // Clean up global variables
            const cleanupScript = globalVars.map(({varName}) => 
                `delete $.global.${varName};`
            ).join('\n');
            this.cs.evalScript(cleanupScript);
            
            if (callback) {
                callback(result);
            }
        });
    }

    /**
     * Simple function call without parameters
     * @param {string} functionName - JSX function name
     * @param {Function} callback - Result callback
     */
    simpleCall(functionName, callback = null) {
        this.cs.evalScript(`${functionName}()`, callback);
    }
}