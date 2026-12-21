/**
 * Dice So Nice (DsN) integration for Brumas RPG custom d12 dice.
 *
 * Official mapping (docs/Dados Customizados.md):
 *   1     -> critical-failure (skull / Chaos Coin)
 *   2..7  -> failure (blank transparent face)
 *   8..11 -> success (serif "1")
 *   12    -> extraordinary (lightning bolt / Inspiration Coin, glows)
 *
 * Official colors by source:
 *   talent    -> purple (#BA35F2) with dark symbols
 *   knowledge -> black  (#3B3B3B) with light symbols
 *   advantage -> green  (#79F281) with dark symbols
 *   bonus     -> yellow (#FFCC3A) with dark symbols
 *
 * Used only for Conflict Tests and Armor Resistance. Guarded so the system works
 * normally when Dice So Nice is not installed or inactive.
 */
import { SYSTEM_ID } from '../config.mjs';

const ASSET_ROOT = `systems/${SYSTEM_ID}/assets/dice`;

export const DSN_SYSTEM_DARK = 'brumas';
export const DSN_SYSTEM_LIGHT = 'brumas-light';

export const FACE_KEYS = Object.freeze([
    'critical-failure',
    'failure',
    'failure',
    'failure',
    'failure',
    'failure',
    'failure',
    'success',
    'success',
    'success',
    'success',
    'extraordinary',
]);

export const DSN_COLORSETS = Object.freeze({
    talent: Object.freeze({
        id: 'brumas-talent',
        system: DSN_SYSTEM_DARK,
        labelKey: 'BRUMAS.DiceSoNice.talent',
        foreground: '#0D0D0D',
        background: '#BA35F2',
        outline: '#0D0D0D',
        edge: '#7B17A6',
    }),
    knowledge: Object.freeze({
        id: 'brumas-knowledge',
        system: DSN_SYSTEM_LIGHT,
        labelKey: 'BRUMAS.DiceSoNice.knowledge',
        foreground: '#F2F2F2',
        background: '#3B3B3B',
        outline: '#0B0B0B',
        edge: '#0B0B0B',
    }),
    advantage: Object.freeze({
        id: 'brumas-advantage',
        system: DSN_SYSTEM_DARK,
        labelKey: 'BRUMAS.DiceSoNice.advantage',
        foreground: '#0D0D0D',
        background: '#79F281',
        outline: '#044002',
        edge: '#0C590A',
    }),
    bonus: Object.freeze({
        id: 'brumas-bonus',
        system: DSN_SYSTEM_DARK,
        labelKey: 'BRUMAS.DiceSoNice.bonus',
        foreground: '#0D0D0D',
        background: '#FFCC3A',
        outline: '#714E01',
        edge: '#BF7E06',
    }),
});

/**
 * Build the 12 texture paths for a given subdirectory ("labels", "labels-light", "bump", "emissive").
 * @param {string} folder
 * @returns {string[]}
 */
export function buildFacePaths(folder) {
    return FACE_KEYS.map((key) => `${ASSET_ROOT}/${folder}/${key}.png`);
}

/**
 * Resolve the Dice So Nice appearance object for a dice source, or null when no custom color applies.
 * @param {string} source
 * @returns {{colorset: string, system: string}|null}
 */
export function getDiceAppearance(source) {
    const entry = DSN_COLORSETS[source];
    if (!entry) return null;
    return { colorset: entry.id, system: entry.system };
}

/**
 * Decorate Foundry roll terms with Dice So Nice appearance options based on each term's flavor.
 * Safe to call whether or not Dice So Nice is active (Foundry ignores unknown term options).
 * @param {Array<{options?: {flavor?: string, appearance?: object}}>} terms
 */
export function applyDiceAppearance(terms) {
    if (!Array.isArray(terms)) return;
    for (const term of terms) {
        const flavor = term?.options?.flavor;
        if (!flavor) continue;
        const appearance = getDiceAppearance(flavor);
        if (appearance) term.options.appearance = appearance;
    }
}

/**
 * Register Brumas RPG dice systems, d12 presets and colorsets on Dice So Nice.
 * @param {object} dice3d   The Dice3D instance passed by the `diceSoNiceReady` hook.
 * @param {(key: string) => string} [localize]
 */
export function registerDiceSoNice(dice3d, localize = (key) => game?.i18n?.localize?.(key) ?? key) {
    if (!dice3d) return;

    const category = localize('BRUMAS.DiceSoNice.category');
    const bumpMaps = buildFacePaths('bump');
    const emissiveMaps = buildFacePaths('emissive');

    dice3d.addSystem(
        { id: DSN_SYSTEM_DARK, name: localize('BRUMAS.DiceSoNice.systemDark') },
        'default'
    );
    dice3d.addDicePreset({
        type: 'd12',
        labels: buildFacePaths('labels'),
        bumpMaps,
        emissiveMaps,
        emissive: 0xffffff,
        emissiveIntensity: 0.75,
        system: DSN_SYSTEM_DARK,
    });

    dice3d.addSystem(
        { id: DSN_SYSTEM_LIGHT, name: localize('BRUMAS.DiceSoNice.systemLight') },
        'default'
    );
    dice3d.addDicePreset({
        type: 'd12',
        labels: buildFacePaths('labels-light'),
        bumpMaps,
        emissiveMaps,
        emissive: 0xffffff,
        emissiveIntensity: 0.75,
        system: DSN_SYSTEM_LIGHT,
    });

    for (const colorset of Object.values(DSN_COLORSETS)) {
        dice3d.addColorset(
            {
                name: colorset.id,
                description: localize(colorset.labelKey),
                category,
                foreground: colorset.foreground,
                background: colorset.background,
                outline: colorset.outline,
                edge: colorset.edge,
                texture: 'none',
                material: 'plastic',
                font: 'Signika',
            },
            'no'
        );
    }
}
