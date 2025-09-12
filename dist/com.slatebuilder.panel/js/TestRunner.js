/**
 * Test Runner for Slate Builder Extension
 * Validates JSX bridge functionality and core features
 */
class TestRunner {
    constructor(jsxBridge) {
        this.jsxBridge = jsxBridge;
        this.tests = [];
        this.results = [];
    }

    /**
     * Add a test case
     * @param {string} name - Test name
     * @param {Function} testFn - Test function (should return Promise)
     */
    addTest(name, testFn) {
        this.tests.push({ name, testFn });
    }

    /**
     * Run all tests
     * @returns {Promise<Array>} Test results
     */
    async runAllTests() {
        this.results = [];
        
        console.log('🧪 Starting Slate Builder Tests...');
        
        for (const test of this.tests) {
            try {
                console.log(`🔍 Running: ${test.name}`);
                const startTime = Date.now();
                
                await test.testFn();
                
                const duration = Date.now() - startTime;
                const result = { name: test.name, status: 'PASS', duration };
                this.results.push(result);
                console.log(`✅ ${test.name} - PASSED (${duration}ms)`);
                
            } catch (error) {
                const result = { 
                    name: test.name, 
                    status: 'FAIL', 
                    error: error.message 
                };
                this.results.push(result);
                console.error(`❌ ${test.name} - FAILED: ${error.message}`);
            }
        }
        
        this.printSummary();
        return this.results;
    }

    /**
     * Print test summary
     */
    printSummary() {
        const passed = this.results.filter(r => r.status === 'PASS').length;
        const failed = this.results.filter(r => r.status === 'FAIL').length;
        const total = this.results.length;
        
        console.log('\n📊 Test Summary:');
        console.log(`✅ Passed: ${passed}/${total}`);
        console.log(`❌ Failed: ${failed}/${total}`);
        console.log(`🎯 Success Rate: ${Math.round((passed/total) * 100)}%`);
    }


    /**
     * Test parse function with special characters
     */
    testParseWithSpecialChars() {
        return new Promise((resolve, reject) => {
            const testCSV = 'DATE,DESCRIPTION\n9/18/2025,"Test with quotes, commas"\n9/19/2025,Test with\nnewlines';
            const globals = { project: "", evs: "", music: "" };
            
            this.jsxBridge.safeCall('parseInput', [testCSV, 'csv', globals], (result) => {
                try {
                    const response = JSON.parse(result);
                    if (response.ok && response.data && response.data.items) {
                        resolve();
                    } else {
                        reject(new Error('Parse failed with special characters'));
                    }
                } catch (e) {
                    reject(new Error('Parse response parsing failed'));
                }
            });
        });
    }
}

// Export for global use
window.TestRunner = TestRunner;