// File system and node module utilities
export function getNodeModule(name, context) {
    if (!name) return null;
    if (context.nodeCache && context.nodeCache[name]) {
        return context.nodeCache[name];
    }

    try {
        if (window.require) {
            const mod = window.require(name);
            if (mod) {
                context.nodeCache[name] = mod;
                return mod;
            }
        }
    } catch (error) {
        console.warn(`Node module '${name}' unavailable:`, error);
    }
    return null;
}

export function normalizeExtensionPath(rawPath) {
    if (!rawPath) return '';
    let normalized = String(rawPath);
    if (normalized.indexOf('file://') === 0) {
        normalized = normalized.replace(/^file:\/\//, '');
    }
    try {
        normalized = decodeURI(normalized);
    } catch (e) {
        // Leave as-is if decoding fails
    }
    return normalized;
}

export function getExtensionRoot(context) {
    if (context.cachedExtensionPath) {
        return context.cachedExtensionPath;
    }
    try {
        const rawPath = context.cs.getSystemPath(context.cs.SystemPath.EXTENSION);
        context.cachedExtensionPath = normalizeExtensionPath(rawPath);
        return context.cachedExtensionPath;
    } catch (error) {
        console.warn('Failed to resolve extension root:', error);
        return '';
    }
}

export function ensureDirectory(dirPath, context) {
    if (!dirPath) return false;
    const fs = getNodeModule('fs', context);
    if (!fs) return false;
    try {
        if (!fs.existsSync(dirPath)) {
            fs.mkdirSync(dirPath, { recursive: true });
        }
        return true;
    } catch (error) {
        console.warn('Failed to ensure directory:', dirPath, error);
        return false;
    }
}

export function joinPath(context, ...parts) {
    const path = getNodeModule('path', context);
    if (path) {
        return path.join.apply(path, parts);
    }
    return parts.join('/');
}

export function readFileBinary(pathname, context) {
    const fs = getNodeModule('fs', context);
    if (!fs) return null;
    try {
        return fs.readFileSync(pathname);
    } catch (error) {
        console.warn('Failed to read file:', pathname, error);
        return null;
    }
}

export function writeFileBinary(pathname, buffer, context) {
    const fs = getNodeModule('fs', context);
    if (!fs) return false;
    try {
        fs.writeFileSync(pathname, buffer);
        return true;
    } catch (error) {
        console.warn('Failed to write file:', pathname, error);
        return false;
    }
}

export function pathExists(pathname, context) {
    const fs = getNodeModule('fs', context);
    if (!fs) return false;
    try {
        return fs.existsSync(pathname);
    } catch (_) {
        return false;
    }
}