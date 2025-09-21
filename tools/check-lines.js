#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// Files to check with their limits
const FILES_TO_CHECK = [
    { path: 'com.slatebuilder.panel/panel.js', limit: 300 },
    { path: 'com.slatebuilder.panel/jsx/buildSlates.jsx', limit: 300 }
];

function countNonBlankNonCommentLines(filePath) {
    if (!fs.existsSync(filePath)) {
        console.error(`❌ File not found: ${filePath}`);
        process.exit(1);
    }
    
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');
    
    let count = 0;
    for (const line of lines) {
        const trimmed = line.trim();
        // Skip empty lines and single-line comments starting with //
        if (trimmed && !trimmed.startsWith('//')) {
            count++;
        }
    }
    
    return count;
}

function checkFile(fileSpec) {
    const fullPath = path.resolve(fileSpec.path);
    const lineCount = countNonBlankNonCommentLines(fullPath);
    const status = lineCount < fileSpec.limit ? '✅' : '❌';
    
    console.log(`${status} ${fileSpec.path}: ${lineCount}/${fileSpec.limit} lines`);
    
    return lineCount < fileSpec.limit;
}

function main() {
    console.log('🔍 Checking file size limits...\n');
    
    let allPassed = true;
    
    for (const fileSpec of FILES_TO_CHECK) {
        const passed = checkFile(fileSpec);
        if (!passed) {
            allPassed = false;
        }
    }
    
    console.log('');
    
    if (allPassed) {
        console.log('✅ All files are within size limits');
        process.exit(0);
    } else {
        console.log('❌ Some files exceed size limits - please refactor');
        process.exit(1);
    }
}

main();