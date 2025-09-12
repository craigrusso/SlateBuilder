# Claude Development Notes - Slate Builder Extension

## Development Workflow Rules

### CRITICAL: Always work in source, build to dist
- **NEVER** edit files directly in `/dist/` folder
- Always work in the source code (`/uxp/src/` for React/TypeScript or `/uxp/` for simple JS)
- Build/compile to `/dist/` using proper build process
- User loads extension from `/dist/uxp/` folder

### Build Process
- Check `package.json` for build scripts
- Run `npm run build` or similar to create dist
- Test in `/dist/` folder after building

## Project Structure
- `/uxp/` - Main UXP extension source code
- `/uxp/src/` - React/TypeScript source (if using React approach)
- `/uxp-simple/` - Simple JavaScript version (fallback)
- `/dist/uxp/` - Built/compiled extension (what user loads in Premiere)
- `/cep-fallback/` - CEP fallback version

## Extension Requirements
- Parse Data button (clean, no emojis)
- CSV Import functionality
- Clean preview showing slate data like FOX Sports examples
- Professional interface
- Timeline positioning for slates

## User Expectations
- Working Parse Data button that processes input
- CSV import capability
- Preview showing actual slate layouts
- No unnecessary emojis or decorative elements
- Professional broadcast industry styling

## Adobe Premiere Pro API Research
(To be populated with API documentation)

## Common Issues to Avoid
- Don't edit dist directly
- Don't add emojis unless explicitly requested
- Always maintain CSV import functionality
- Keep the interface clean and professional