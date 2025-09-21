#!/usr/bin/env node

/**
 * Build Browser Bundle - Concatenate modular JS files for CEP compatibility
 * Creates a single panel.js file from multiple modules under 300 lines each
 */

const fs = require('fs');
const path = require('path');

const SOURCE_DIR = 'com.slatebuilder.panel/src/browser';
const OUTPUT_FILE = 'com.slatebuilder.panel/panel-bundled.js';

// Order matters for dependencies
const MODULE_ORDER = [
    'csvService.js',
    'uiService.js', 
    'previewService.js',
    'jsxLoader.js',
    'slateBuilder.js',
    'init.js'
];

function buildBundle() {
    console.log('🔨 Building browser bundle from modular files...');
    
    let bundleContent = `/**
 * Slate Builder CEP Panel - Browser Bundle
 * Generated from modular source files (each under 300 lines)
 * 
 * Source modules:
${MODULE_ORDER.map(file => ` * - ${file}`).join('\n')}
 */

console.log('Slate Builder CEP Loading...');

`;

    let totalLines = 0;
    
    for (const moduleFile of MODULE_ORDER) {
        const modulePath = path.join(SOURCE_DIR, moduleFile);
        
        if (!fs.existsSync(modulePath)) {
            console.error(`❌ Module not found: ${modulePath}`);
            process.exit(1);
        }
        
        const moduleContent = fs.readFileSync(modulePath, 'utf8');
        const lineCount = moduleContent.split('\n').length;
        totalLines += lineCount;
        
        console.log(`📋 Adding ${moduleFile} (${lineCount} lines)`);
        
        bundleContent += `
// === ${moduleFile.toUpperCase().replace('.JS', '')} ===
${moduleContent}

`;
    }
    
    // Write the bundle
    fs.writeFileSync(OUTPUT_FILE, bundleContent);
    
    console.log(`✅ Bundle created: ${OUTPUT_FILE}`);
    console.log(`📊 Total lines: ${totalLines}`);
    console.log(`📊 Individual modules: ${MODULE_ORDER.length}`);
    console.log(`📊 Average lines per module: ${Math.round(totalLines / MODULE_ORDER.length)}`);
    
    // Verify each module is under 300 lines
    let violations = [];
    for (const moduleFile of MODULE_ORDER) {
        const modulePath = path.join(SOURCE_DIR, moduleFile);
        const moduleContent = fs.readFileSync(modulePath, 'utf8');
        const lineCount = moduleContent.split('\n').length;
        
        if (lineCount > 300) {
            violations.push(`${moduleFile}: ${lineCount} lines`);
        }
    }
    
    if (violations.length > 0) {
        console.error('❌ Line limit violations:');
        violations.forEach(v => console.error(`  ${v}`));
        process.exit(1);
    } else {
        console.log('✅ All modules under 300-line limit');
    }
}

if (require.main === module) {
    buildBundle();
}

module.exports = { buildBundle };