/**
 * Resource-bar helpers for the sheet HUD (PV, PB, PC). Pure: no Foundry globals.
 */
/** Clamp a resource value into a 0..100 fill percentage (one decimal). Negative values fill 0. */
export function resourceBar(value, max) {
    const numericValue = Number.isFinite(Number(value)) ? Number(value) : 0;
    const numericMax = Number.isFinite(Number(max)) && Number(max) > 0 ? Number(max) : 1;
    const ratio = Math.max(0, Math.min(1, numericValue / numericMax));
    const percent = Math.round(ratio * 1000) / 10;
    let state;
    if (numericValue <= 0) state = 'empty';
    else if (ratio <= 0.25) state = 'low';
    else if (ratio <= 0.5) state = 'mid';
    else if (ratio < 1) state = 'high';
    else state = 'full';
    return {
        percent,
        state,
    };
}
