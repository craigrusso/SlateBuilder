// Template settings management - collect and save UI state
import { DOM_IDS, getElement } from '../dom/ids.js';

export function collectTemplateSettings(context) {
    const readNumber = (id, fallback, options = {}) => {
        const el = getElement(id);
        if (!el) return fallback;
        const parsed = parseFloat(el.value);
        if (!Number.isFinite(parsed)) {
            return fallback;
        }
        if (typeof options.min === 'number' && parsed < options.min) {
            return options.min;
        }
        if (typeof options.max === 'number' && parsed > options.max) {
            return options.max;
        }
        return parsed;
    };

    const readColor = (id, fallback) => {
        const el = getElement(id);
        return el ? el.value : fallback;
    };

    const readString = (id, fallback) => {
        const el = getElement(id);
        if (!el) return fallback;
        const value = (el.value || '').trim();
        return value || fallback;
    };

    const typography = {
        title: { size: readNumber('titleSize', 120), posY: readNumber('titlePosY', 55) },
        evs: { size: readNumber('evsSize', 80), posY: readNumber('evsPosY', 65) },
        music: { size: readNumber('musicSize', 36), posY: readNumber('musicPosY', 75) },
        date: { size: readNumber('dateSize', 28), posY: readNumber('datePosY', 40) },
    };

    const timing = {
        firstSlateTimecode: readString(DOM_IDS.firstSlateTime, context.defaultFirstSlateTimecode),
        intervalMinutes: readNumber(DOM_IDS.slateInterval, 1, { min: 1, max: 120 }),
        slateDurationSeconds: readNumber(DOM_IDS.slateDurationSeconds, 5, { min: 1, max: 360 }),
        blackDurationSeconds: readNumber(DOM_IDS.blackDurationSeconds, 5, { min: 0, max: 360 })
    };

    return {
        version: 3,
        savedAt: Date.now(),
        layout: {
            logoX: readNumber('positionX', 960),
            logoY: readNumber('positionY', 540),
            logoScale: readNumber('scale', 100),
        },
        colors: {
            titleColor: readColor('titleColor', '#ffdd00'),
            musicColor: readColor('musicColor', '#ffdd00'),
            dateColor: readColor('dateColor', '#ffffff'),
        },
        typography,
        timing,
        logo: context.logoFile || null,
    };
}

export function saveTemplate(context) {
    context.showMessage('Saving current template settings...', 'info');

    try {
        const settings = collectTemplateSettings(context);
        localStorage.setItem('slateBuilderSettings', JSON.stringify(settings));
        // persistLogoMetadata(context); // This would cause circular import, handle in caller
        context.showMessage('✅ Template settings saved locally', 'success');
    } catch (error) {
        console.error('Failed to persist template settings:', error);
        context.showMessage('Could not save settings locally', 'error');
    }
}

export function loadSavedSettings(context, options = {}) {
    const silent = options && options.silent;
    try {
        const saved = localStorage.getItem('slateBuilderSettings');
        if (!saved) {
            return;
        }

        const settings = JSON.parse(saved);
        if (!settings) {
            return;
        }

        const version = settings.version || 1;
        const layout = version >= 2 ? (settings.layout || {}) : settings;
        const colors = version >= 2 ? (settings.colors || {}) : settings;
        const typography = version >= 2 ? (settings.typography || {}) : {};
        const timing = version >= 3 ? (settings.timing || {}) : {};

        const posX = typeof layout.logoX === 'number' ? layout.logoX : parseInt(layout.logoX || '960', 10) || 960;
        const posY = typeof layout.logoY === 'number' ? layout.logoY : parseInt(layout.logoY || '540', 10) || 540;
        const scale = typeof layout.logoScale === 'number' ? layout.logoScale : parseInt(layout.logoScale || '100', 10) || 100;

        // Apply settings to UI elements (no change in public interface)
        applySettingsToUI(context, { layout: { logoX: posX, logoY: posY, logoScale: scale }, colors, typography, timing });

        if (!silent) {
            context.showMessage('Settings loaded', 'info');
        }

        // updatePreview(context); // This would cause circular import, handle in caller
    } catch (error) {
        if (!silent) {
            context.showMessage('Failed to load saved settings', 'error');
        }
        console.warn('loadSavedSettings error:', error);
    }
}

function applySettingsToUI(context, settings) {
    const { layout, colors, typography, timing } = settings;
    
    // Apply layout settings
    if (layout) {
        const mappings = [
            { value: layout.logoX, slider: 'positionX', label: 'posXValue' },
            { value: layout.logoY, slider: 'positionY', label: 'posYValue' },
            { value: layout.logoScale, slider: 'scale', label: 'scaleValue' }
        ];

        mappings.forEach(mapping => {
            if (typeof mapping.value === 'number') {
                const sliderEl = document.getElementById(mapping.slider);
                if (sliderEl) {
                    sliderEl.value = mapping.value;
                    const labelEl = document.getElementById(mapping.label);
                    if (labelEl) {
                        labelEl.textContent = mapping.value + (mapping.slider === 'scale' ? '%' : '');
                    }
                }
            }
        });
    }

    // Apply timing settings if present
    if (timing) {
        const firstSlateInput = getElement(DOM_IDS.firstSlateTime);
        if (firstSlateInput) {
            firstSlateInput.value = timing.firstSlateTimecode || context.defaultFirstSlateTimecode;
        }

        const intervalInput = getElement(DOM_IDS.slateInterval);
        if (intervalInput) {
            const interval = Number(timing.intervalMinutes);
            intervalInput.value = Number.isFinite(interval) && interval >= 1 ? Math.round(interval) : 1;
        }

        const slateDurationInput = getElement(DOM_IDS.slateDurationSeconds);
        if (slateDurationInput) {
            const slateSeconds = Number(timing.slateDurationSeconds);
            slateDurationInput.value = Number.isFinite(slateSeconds) && slateSeconds >= 1 ? slateSeconds : 5;
        }

        const blackDurationInput = getElement(DOM_IDS.blackDurationSeconds);
        if (blackDurationInput) {
            const blackSeconds = Number(timing.blackDurationSeconds);
            blackDurationInput.value = Number.isFinite(blackSeconds) && blackSeconds >= 0 ? blackSeconds : 5;
        }
    }
}