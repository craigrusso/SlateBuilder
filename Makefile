# Premiere Slate Builder - Build System

.PHONY: install build build-cep test lint clean validate package help install-cep-dist

# Default target
help:
	@echo "Premiere Slate Builder - Available commands:"
	@echo ""
	@echo "  install     Install dependencies"
	@echo "  build       Build UXP and CEP versions"
	@echo "  test        Run unit tests"
	@echo "  lint        Check code style"
	@echo "  validate    Run all checks (lint + line count + tests)"
	@echo "  clean       Clean build outputs"
	@echo "  package     Create extension packages"
	@echo "  dev         Development mode with file watching"
	@echo ""

# Install dependencies
install:
	npm install
	@echo "✓ Dependencies installed"

# Build (default project build)
build:
	@echo "Building Slate Builder..."
	npm run build || echo "(No UXP build configured; skipping)"
	@echo "✓ Build complete"

# Build CEP only into dist/
build-cep:
	@echo "Building CEP extension into dist/ ..."
	bash ./build_cep.sh
	@echo "✓ CEP build complete"

# Run tests
test:
	@echo "Running unit tests..."
	npm test
	@echo "✓ Tests completed"

# Lint code
lint:
	@echo "Linting code..."
	npm run lint
	@echo "✓ Code linted"

# Run line count check
line-count:
	@echo "Checking line counts..."
	npm run line-count
	@echo "✓ Line count check passed"

# Full validation
validate: lint line-count test
	@echo "✓ All validation checks passed"

# Clean build outputs
clean:
	@echo "Cleaning build outputs..."
	rm -rf dist/
	rm -rf node_modules/.cache/
	@echo "✓ Clean complete"

# Development mode
dev:
	@echo "Starting development mode..."
	npm run build -- --watch

# Package extensions
package: build-cep
	@echo "Packaging extensions..."
	mkdir -p packages/
	
	# Package CEP extension from dist  
	cd dist/com.slatebuilder.panel && zip -r ../../packages/slate-builder-cep.zip . -x "*.DS_Store"
	
	@echo "✓ Extensions packaged in packages/"

# Install extension (UXP)
install-uxp: build
	@echo "Installing UXP extension..."
	# Copy to UXP extensions folder (macOS)
	cp -r dist/uxp/ ~/Library/Application\ Support/Adobe/CEP/extensions/slate-builder-uxp/
	@echo "✓ UXP extension installed"

# Install extension (CEP) from dist  
install-cep-dist: build-cep
	@echo "Installing CEP extension..."
	# Copy to CEP extensions folder (macOS)
	mkdir -p ~/Library/Application\ Support/Adobe/CEP/extensions/
	rm -rf ~/Library/Application\ Support/Adobe/CEP/extensions/com.slatebuilder.panel
	cp -r dist/com.slatebuilder.panel ~/Library/Application\ Support/Adobe/CEP/extensions/com.slatebuilder.panel
	@echo "✓ CEP extension installed"

# Quick development setup
setup: install build validate
	@echo "✓ Development setup complete"

# Performance check
perf:
	@echo "Running performance checks..."
	@find . -name "*.ts" -o -name "*.tsx" -o -name "*.js" -o -name "*.jsx" | grep -E "(uxp/|cep-fallback/)" | wc -l | xargs echo "Total source files:"
	@find . -name "*.ts" -o -name "*.tsx" -o -name "*.js" -o -name "*.jsx" | grep -E "(uxp/|cep-fallback/)" | xargs wc -l | tail -1 | xargs echo "Total lines of code:"
	@du -sh dist/ 2>/dev/null || echo "No build output (run 'make build' first)"
