// Timeline sequence synchronization utilities
import { DOM_IDS, getElement } from '../dom/ids.js';

export function syncTimelineDefaultsFromSequence(context) {
    try {
        if (!context.cs) {
            return;
        }
        const request = `\
            (function(){\n\
                try {\n\
                    if (typeof getActiveSequenceTiming === 'function') {\n\
                        return getActiveSequenceTiming();\n\
                    }\n\
                    return JSON.stringify({success:false,error:'getActiveSequenceTiming unavailable'});\n\
                } catch (e) {\n\
                    return JSON.stringify({success:false,error:String(e)});\n\
                }\n\
            })();`;
        CallJsx.callRaw(context.cs, request, (result) => {
            if (!result || result === 'EvalScript error.') {
                console.warn('Sequence timing request failed:', result);
                return;
            }
            let info;
            try {
                info = JSON.parse(result);
            } catch (parseError) {
                console.warn('Unable to parse sequence timing result:', result, parseError);
                return;
            }
            if (!info || info.success !== true) {
                if (info && info.error) {
                    console.warn('Sequence timing unavailable:', info.error);
                }
                return;
            }
            context.sequenceTimingInfo = info;
            const firstSlateInput = getElement(DOM_IDS.firstSlateTime);
            if (firstSlateInput) {
                const current = (firstSlateInput.value || '').trim();
                const normalizedCurrent = current.replace(/;/g, ':');
                const defaultNormalized = context.defaultFirstSlateTimecode.replace(/;/g, ':');
                if (!normalizedCurrent || normalizedCurrent === defaultNormalized) {
                    const preferred = info.sequenceStartTimecodeDisplay || info.sequenceStartTimecode || context.defaultFirstSlateTimecode;
                    if (preferred) {
                        firstSlateInput.value = preferred;
                    }
                }
            }

            const helpEl = getElement(DOM_IDS.timelinePlacementHelp);
            if (helpEl) {
                const seqLabel = info.sequenceName ? `Sequence "${info.sequenceName}"` : 'Active sequence';
                const startTc = info.sequenceStartTimecodeDisplay || info.sequenceStartTimecode;
                const ticksPerSecondValue = typeof info.ticksPerSecond === 'number' ? info.ticksPerSecond : 254016000000;
                const ticksPerFrameValue = typeof info.ticksPerFrame === 'number' ? info.ticksPerFrame : null;
                const frameRateValue = typeof info.frameRate === 'number' ? info.frameRate : null;
                const ticksPerSecondText = ticksPerSecondValue.toLocaleString();
                const ticksPerFrameText = ticksPerFrameValue ? ticksPerFrameValue.toLocaleString() : '';
                let message = `${seqLabel} starts at ${startTc || context.defaultFirstSlateTimecode}.`;
                message += ` ${ticksPerSecondText} ticks/second`;
                if (ticksPerFrameText) {
                    const fpsText = frameRateValue ? frameRateValue.toFixed(2).replace(/\.00$/, '') : 'unknown';
                    message += ` (${ticksPerFrameText} ticks/frame @ ${fpsText} fps)`;
                }
                message += '. Adjust slate spacing/durations to update offsets.';
                helpEl.textContent = message;
            }
        });
    } catch (error) {
        console.warn('syncTimelineDefaultsFromSequence error:', error);
    }
}