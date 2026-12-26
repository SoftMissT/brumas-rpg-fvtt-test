/**
 * Pure Talent rules (brpg.pdf p.4, p.16-17; "Criando Personagem de Jogador" §5).
 * Talents are Items on the character sheet, one per key. No Foundry globals.
 */
import { assertInteger } from './validate-input.mjs';
export const TALENT_KEYS = Object.freeze(['combat', 'movement', 'survival', 'social', 'occult']);
export const TALENT_LEVEL_MIN = 1;
export const TALENT_LEVEL_MAX = 5;
/** 5 Talents start at 1 and receive 3 additional points at creation (p.16). */
export const CREATION_TALENT_POINTS = 8;
/** At most 2 of the 3 extra points in one Talent (1 base + 2 = 3). */
export const CREATION_TALENT_MAX = 3;
/** @param {string} key */
export function isTalentKey(key) {
    return typeof key === 'string' && TALENT_KEYS.includes(key);
}
/**
 * Default system data of a Talent Item.
 * @param {string} key
 * @returns {{key: string, level: number}}
 */
export function defaultTalent(key) {
    if (!isTalentKey(key)) throw new RangeError(`unknown talent: ${key}`);
    return {
        key,
        level: TALENT_LEVEL_MIN,
    };
}
/**
 * Whether a dropped Talent Item may be added to a character sheet.
 * Each of the 5 Talents exists at most once per character; unknown keys are refused.
 * @param {{key?: string, existingKeys?: string[]}} args
 * @returns {"add"|"duplicate"|"unknown"}
 */
export function talentDropStatus({ key, existingKeys = [] } = {}) {
    if (!isTalentKey(key)) return 'unknown';
    return existingKeys.includes(key) ? 'duplicate' : 'add';
}
/**
 * Soft creation warnings for the Talents (p.16): total 8 (1 each + 3 points) and no Talent above 3.
 * @param {{levels?: Record<string, number>}} args
 * @returns {Array<{code: "aboveCreationMax", talent: string, value: number}|{code: "creationTotal", total: number}>}
 */
export function talentCreationWarnings({ levels = {} } = {}) {
    const warnings = [];
    let total = 0;
    for (const key of TALENT_KEYS) {
        const level = assertInteger(levels[key] ?? TALENT_LEVEL_MIN, `talents.${key}`, {
            min: TALENT_LEVEL_MIN,
            max: TALENT_LEVEL_MAX,
        });
        total += level;
        if (level > CREATION_TALENT_MAX)
            warnings.push({
                code: 'aboveCreationMax',
                talent: key,
                value: level,
            });
    }
    if (total !== CREATION_TALENT_POINTS)
        warnings.push({
            code: 'creationTotal',
            total,
        });
    return warnings;
}
