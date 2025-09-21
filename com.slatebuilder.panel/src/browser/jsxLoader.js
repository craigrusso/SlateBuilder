/**
 * JSX Loader Service - Browser-compatible JSX loading utilities
 * Under 300 lines, handles JSX file loading and communication
 */

const jsxLoader = {
    async testJSXFunctions(cs) {
        try {
            // Test if JSX functions are available
            const parseInputAvailable = await new Promise((resolve) => 
                cs.evalScript('typeof parseInput', (r) => resolve(r === 'function'))
            );
            
            const buildSlatesAvailable = await new Promise((resolve) => 
                cs.evalScript('typeof buildSlatesInTimeline', (r) => resolve(r === 'function'))
            );
            
            if (parseInputAvailable && buildSlatesAvailable) {
                console.log('✅ JSX functions available');
                return true;
            } else {
                console.warn('⚠️ JSX functions not available, attempting to load...');
                console.log(`parseInput: ${parseInputAvailable}, buildSlatesInTimeline: ${buildSlatesAvailable}`);
                return await this.loadJSXFiles(cs);
            }
        } catch (error) {
            console.error('JSX function test failed:', error);
            return await this.loadJSXFiles(cs);
        }
    },
    
    async loadJSXFiles(cs) {
        try {
            // Get extension path and load JSX files
            const extPath = cs.getSystemPath('extension');
            const jsxFiles = ['parseInput.jsx', 'utils.jsx', 'buildSlates.jsx'];
            
            for (const file of jsxFiles) {
                const filePath = extPath + '/jsx/' + file;
                await new Promise((resolve, reject) => {
                    cs.evalScript(`$.evalFile("${filePath}")`, (result) => {
                        if (result === "EvalScript error.") {
                            console.warn(`Failed to load ${file}`);
                        }
                        resolve();
                    });
                });
            }
            
            // Test again after loading
            const parseInputAvailable = await new Promise((resolve) => 
                cs.evalScript('typeof parseInput', (r) => resolve(r === 'function'))
            );
            
            const buildSlatesAvailable = await new Promise((resolve) => 
                cs.evalScript('typeof buildSlatesInTimeline', (r) => resolve(r === 'function'))
            );
            
            if (parseInputAvailable && buildSlatesAvailable) {
                console.log('✅ JSX functions loaded successfully');
                ui.showMessage('✅ JSX functions loaded', 'success');
                return true;
            } else {
                console.warn('❌ JSX functions still not available');
                console.log(`parseInput: ${parseInputAvailable}, buildSlatesInTimeline: ${buildSlatesAvailable}`);
                ui.showMessage('⚠️ Some features may not work - JSX loading failed', 'warning');
                return false;
            }
        } catch (error) {
            console.error('Failed to load JSX files:', error);
            ui.showMessage('⚠️ Some features may not work - JSX loading failed', 'warning');
            return false;
        }
    },
    
    async buildSlatesViaJSX(jsxBridge, parsedData) {
        try {
            ui.setBuildButtonEnabled('buildBtn', false);
            ui.showMessage('Building slates...', 'info');
            
            // Double-check that buildSlatesInTimeline function exists
            const functionExists = await new Promise((resolve) => 
                jsxBridge.cs.evalScript('typeof buildSlatesInTimeline', (r) => resolve(r === 'function'))
            );
            
            if (!functionExists) {
                ui.showMessage('❌ buildSlatesInTimeline function not found in JSX', 'error');
                ui.setBuildButtonEnabled('buildBtn', true);
                return false;
            }
            
            // Use JSXBridge to safely call buildSlatesInTimeline
            const payload = {
                parsedData: parsedData,
                slateDuration: 5,
                blackDuration: 5,
                startTimecode: '01:00:00:00'
            };
            
            console.log('Sending payload to JSX:', payload);
            
            // First, test basic JSX communication
            const testResult = await new Promise((resolve) => 
                jsxBridge.cs.evalScript('app.project ? "PROJECT_LOADED" : "NO_PROJECT"', (r) => resolve(r))
            );
            console.log('Project test result:', testResult);
            
            return new Promise((resolve) => {
                jsxBridge.safeCall('buildSlatesInTimeline', [JSON.stringify(payload)], (result) => {
                    console.log('buildSlatesInTimeline result:', result);
                    
                    try {
                        const response = JSON.parse(result);
                        if (response && response.success) {
                            ui.showMessage(`✅ Successfully created slates in timeline!`, 'success');
                            resolve(true);
                        } else {
                            console.error('Build failed with response:', response);
                            ui.showMessage(`❌ Build failed: ${response?.error || result}`, 'error');
                            resolve(false);
                        }
                    } catch (e) {
                        console.error('Failed to parse JSX result:', e, 'Raw result:', result);
                        ui.showMessage(`❌ Build failed: ${result}`, 'error');
                        resolve(false);
                    }
                    ui.setBuildButtonEnabled('buildBtn', true);
                });
            });
            
        } catch (error) {
            console.error('Build error:', error);
            ui.showMessage(`❌ Build failed: ${error.message}`, 'error');
            ui.setBuildButtonEnabled('buildBtn', true);
            return false;
        }
    }
};