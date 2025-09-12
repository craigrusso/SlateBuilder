# Adobe Premiere Pro UXP API Documentation

## Current Status (2025)
- Adobe is transitioning from ExtendScript to UXP (Unified Extensibility Platform)
- ExtendScript will be supported through end of 2025, but no further API updates
- Only Premiere Pro BETA builds currently support UXP plugins
- UXP operates in parallel with other Premiere Pro processes

## Key Resources
- **Primary UXP Documentation**: https://developer.adobe.com/premiere-pro/uxp/
- **API Reference**: https://developer.adobe.com/premiere-pro/uxp/ppro_reference/
- **Getting Started Guide**: https://developer.adobe.com/premiere-pro/uxp/plugins/getting-started/
- **Sample Code Repository**: https://github.com/AdobeDocs/uxp-premiere-pro-samples
- **Comprehensive Scripting Guide**: https://ppro-scripting.docsforadobe.dev/

## UXP Architecture
- JavaScript ES6 (ECMA2015) based extensibility platform
- Method calls are asynchronous and don't block UI thread
- Properties (get/set) are synchronous and don't need to be awaited
- Load, launch and update panels without relaunching Premiere Pro
- Built-in debugger that attaches natively to Premiere Pro

## Core Capabilities for Slate Builder
- Manipulate project elements
- Access and modify sequences, tracks, and project items
- Control export and rendering options
- Access metadata
- Create and position graphics/text elements
- Timeline manipulation and marker placement

## Required Tools
1. Premiere Pro BETA build (via Creative Cloud Desktop)
2. UXP Developer Tool (via Creative Cloud Desktop)

## Development Workflow
1. Develop UXP plugins using web technologies
2. Test in Premiere Pro BETA
3. Use built-in debugger for development
4. Deploy through UXP Developer Tool

## API Structure (Based on Research)
```javascript
// Typical UXP pattern for Premiere Pro
const { premierepro } = require('premierepro');

// Access project
const project = premierepro.project;
const activeSequence = project.activeSequence;

// Manipulate sequences, tracks, clips
// Create graphics and position on timeline
// Add markers and metadata
```

## Next Steps for Full Documentation
- Need to access actual API reference when Adobe's documentation site is working
- Review sample projects from GitHub repository
- Test with Premiere Pro BETA build to understand full capabilities

## Contact
Adobe encourages developers to contact them with questions for successful integration.