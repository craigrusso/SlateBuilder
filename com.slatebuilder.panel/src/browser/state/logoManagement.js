// Logo management utilities - handle loading, storing, and preview of logos
import { DOM_IDS, getElement } from '../dom/ids.js';

export function loadLogo(context) {
    const acceptExtensions = ['png', 'jpg', 'jpeg', 'svg', 'ai', 'psd'];
    const acceptExtensionsUpper = acceptExtensions.map(ext => ext.toUpperCase());

    if (window.cep && window.cep.fs && window.cep.fs.showOpenDialog) {
        const filters = [{
            description: 'Image Files',
            extensions: acceptExtensions.concat(acceptExtensionsUpper).join(',')
        }];
        const result = window.cep.fs.showOpenDialog(false, false, 'Select Slate Logo', '', filters);
        if (result.err === 0 && result.data && result.data.length) {
            handleLogoSelection(result.data[0], context);
        } else if (result.err !== 0) {
            context.showMessage(`Logo selection failed (error ${result.err})`, 'error');
        }
        return;
    }

    // Fallback: hidden file input (path information may be unavailable in some environments)
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = acceptExtensions.map(ext => `.${ext}`).join(',');
    input.style.display = 'none';
    document.body.appendChild(input);

    input.onchange = (event) => {
        const file = event.target.files && event.target.files[0];
        if (!file) {
            document.body.removeChild(input);
            return;
        }

        const inferredPath = file.path || file.name;
        if (!inferredPath) {
            context.showMessage('Selected logo path could not be determined by the browser sandbox. Please use the CEP dialog.', 'error');
            document.body.removeChild(input);
            return;
        }

        handleLogoSelection(inferredPath, context);
        document.body.removeChild(input);
    };

    input.click();
}

export function handleLogoSelection(absolutePath, context) {
    if (!absolutePath) {
        context.showMessage('No logo selected', 'error');
        return;
    }

    const fs = context.getNodeModule('fs');
    const path = context.getNodeModule('path');
    if (!fs || !path) {
        context.showMessage('Node filesystem access is unavailable; cannot store logo.', 'error');
        return;
    }

    const sourcePath = context.normalizeExtensionPath(absolutePath);
    if (!fs.existsSync(sourcePath)) {
        context.showMessage('Selected logo file no longer exists on disk.', 'error');
        return;
    }

    const extensionRoot = context.getExtensionRoot();
    if (!extensionRoot) {
        context.showMessage('Could not resolve extension folder to store logo.', 'error');
        return;
    }

    const assetsDir = context.joinPath(extensionRoot, 'assets');
    if (!context.ensureDirectory(assetsDir)) {
        context.showMessage('Failed to prepare logo assets directory.', 'error');
        return;
    }

    const ext = path.extname(sourcePath) || '';
    const safeExt = ext || '.png';
    const destPath = context.joinPath(assetsDir, `user-logo${safeExt}`);

    try {
        fs.copyFileSync(sourcePath, destPath);
    } catch (copyError) {
        console.error('Logo copy failed:', copyError);
        context.showMessage('Failed to copy logo into extension assets folder.', 'error');
        return;
    }

    context.logoFile = {
        storedPath: destPath,
        originalPath: sourcePath,
        displayName: path.basename(sourcePath),
        timestamp: Date.now(),
        isCustom: true,
    };

    persistLogoMetadata(context);
    refreshLogoPreview(context.logoFile, context);
    // updatePreview(context); // This would cause circular import, handle in caller
    context.showMessage(`✅ Logo ready: ${context.logoFile.displayName}`, 'success');
}

export function persistLogoMetadata(context) {
    try {
        if (context.logoFile) {
            localStorage.setItem('slateBuilderLogo', JSON.stringify(context.logoFile));
        } else {
            localStorage.removeItem('slateBuilderLogo');
        }
    } catch (error) {
        console.warn('Failed to persist logo metadata:', error);
    }
}

export function refreshLogoPreview(info, context) {
    const previewBadge = document.querySelector('.logo-preview');
    if (previewBadge) {
        previewBadge.textContent = info ? truncateName(info.displayName) : 'LOGO';
    }

    const previewLogo = getElement(DOM_IDS.previewLogo);
    if (!previewLogo) return;

    if (!context.defaultLogoDataURI) {
        context.defaultLogoDataURI = previewLogo.src;
    }

    if (info && info.storedPath && isDisplayableImage(info.storedPath) && context.pathExists(info.storedPath)) {
        previewLogo.src = pathToFileUri(info.storedPath, context);
        previewLogo.classList.add('visible');
    } else {
        previewLogo.src = context.defaultLogoDataURI;
        previewLogo.classList.remove('visible');
    }
}

function truncateName(name) {
    if (!name) return 'LOGO';
    return name.length > 18 ? `${name.substring(0, 15)}…` : name;
}

function isDisplayableImage(pathname) {
    if (!pathname) return false;
    const lower = pathname.toLowerCase();
    return lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.svg');
}

function pathToFileUri(pathname, context) {
    if (!pathname) return '';
    const urlModule = context.getNodeModule('url');
    if (urlModule && urlModule.pathToFileURL) {
        try {
            return urlModule.pathToFileURL(pathname).href;
        } catch (error) {
            console.warn('pathToFileURL failed, falling back to manual encoding:', error);
        }
    }
    let normalized = context.normalizeExtensionPath(pathname).replace(/\\/g, '/');
    if (/^[a-zA-Z]:/.test(normalized)) {
        normalized = '/' + normalized;
    }
    return 'file://' + encodeURI(normalized);
}

export function loadExistingLogo(context) {
    try {
        const saved = localStorage.getItem('slateBuilderLogo');
        if (!saved) {
            const embedded = extractEmbeddedLogo(context);
            if (embedded) {
                context.logoFile = embedded;
                refreshLogoPreview(embedded, context);
            } else {
                refreshLogoPreview(null, context);
            }
            return;
        }

        const parsed = JSON.parse(saved);
        if (parsed && parsed.storedPath && context.pathExists(parsed.storedPath)) {
            context.logoFile = parsed;
            refreshLogoPreview(parsed, context);
        } else {
            context.logoFile = null;
            refreshLogoPreview(null, context);
        }
    } catch (error) {
        console.warn('loadExistingLogo failed:', error);
        context.logoFile = null;
        refreshLogoPreview(null, context);
    }
}

export function extractEmbeddedLogo(context) {
    if (context.embeddedLogoInfo) {
        return context.embeddedLogoInfo;
    }

    try {
        const extensionRoot = context.getExtensionRoot();
        if (!extensionRoot) {
            return null;
        }

        const assetsDir = context.joinPath(extensionRoot, 'assets');
        const logoPath = context.joinPath(assetsDir, 'default-logo.png');

        if (context.pathExists(logoPath)) {
            context.embeddedLogoInfo = {
                storedPath: logoPath,
                originalPath: logoPath,
                displayName: 'Default Logo',
                timestamp: Date.now(),
                isCustom: false,
            };
            return context.embeddedLogoInfo;
        }
    } catch (error) {
        console.warn('extractEmbeddedLogo failed:', error);
    }

    return null;
}
