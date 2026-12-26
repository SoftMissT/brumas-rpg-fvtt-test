/**
 * Pure configuration normalizer for the GM-configurable World Custom Resource Bar.
 * Replaces PC as the 3rd HUD resource bar on character sheets so each world/setting
 * can define its own tracked pool (e.g. Energia, Cosmo, Sanidade, Mana, Folego).
 * No Foundry globals.
 */
export const WORLD_RESOURCE_COLORS = Object.freeze([
    'violet',
    'cyan',
    'amber',
    'rose',
    'emerald',
]);

export const DEFAULT_WORLD_RESOURCE = Object.freeze({
    enabled: true,
    name: 'Energia',
    abbr: 'EN',
    color: 'violet',
    defaultMax: 10,
});

/**
 * Sanitize world custom resource settings read from Foundry world settings or GM dialog input.
 * @param {object} [raw]
 * @returns {{ enabled: boolean, name: string, abbr: string, color: string, defaultMax: number }}
 */
export function normalizeWorldResourceConfig(raw = {}) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const enabled =
        typeof src.enabled === 'boolean' ? src.enabled : DEFAULT_WORLD_RESOURCE.enabled;
    const rawName = String(src.name ?? '').trim().slice(0, 32);
    const name = rawName || DEFAULT_WORLD_RESOURCE.name;
    const rawAbbr = String(src.abbr ?? '').trim().toUpperCase().slice(0, 6);
    const abbr = rawAbbr || DEFAULT_WORLD_RESOURCE.abbr;
    const color = WORLD_RESOURCE_COLORS.includes(src.color)
        ? src.color
        : DEFAULT_WORLD_RESOURCE.color;
    const parsedMax = Math.trunc(Number(src.defaultMax));
    const defaultMax =
        Number.isFinite(parsedMax) && parsedMax >= 1
            ? Math.min(999, parsedMax)
            : DEFAULT_WORLD_RESOURCE.defaultMax;
    return { enabled, name, abbr, color, defaultMax };
}

/**
 * Resolve the effective maximum for a character's custom resource bar.
 * @param {{ actorMax?: number, defaultMax?: number }} [args]
 * @returns {number}
 */
export function resolveCustomResourceMax({ actorMax, defaultMax } = {}) {
    const a = Math.trunc(Number(actorMax));
    if (Number.isFinite(a) && a >= 1) return Math.min(999, a);
    const d = Math.trunc(Number(defaultMax));
    if (Number.isFinite(d) && d >= 1) return Math.min(999, d);
    return DEFAULT_WORLD_RESOURCE.defaultMax;
}
