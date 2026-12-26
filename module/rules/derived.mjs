/**
 * Derived character values (brpg.pdf p.15, p.18).
 * Pure functions: no Foundry globals.
 */
import { assertInteger } from './validate-input.mjs';
/** Points distributed among COR, MD and ESP at creation (p.15). */
export const CREATION_ATTRIBUTE_POINTS = 5;
/** Highest value an attribute may have at creation (p.15). Creation-only: not a schema cap. */
export const CREATION_ATTRIBUTE_MAX = 3;
/**
 * PV (Vitality Points) maximum = 10 + COR x 3 (p.15).
 * @param {number} cor
 * @returns {number}
 */
export function pvMax(cor) {
    assertInteger(cor, 'cor', {
        min: 0,
    });
    return 10 + cor * 3;
}
/**
 * PB (Bonus Points) maximum = 3 + ESP (p.15).
 * @param {number} esp
 * @returns {number}
 */
export function pbMax(esp) {
    assertInteger(esp, 'esp', {
        min: 0,
    });
    return 3 + esp;
}
/**
 * Initial PC (Knowledge Points) = 2, or 3 with MD 3 (p.15, p.18).
 * The PDF only covers MD 0..3; MD above 3 is outside the creation rules (digest §11.14), read here as ">= 3".
 * @param {number} md
 * @returns {number}
 */
export function pcBase(md) {
    assertInteger(md, 'md', {
        min: 0,
    });
    return md >= 3 ? 3 : 2;
}
/**
 * All derived resource values for a set of attributes.
 * @param {{cor: number, md: number, esp: number}} attributes
 * @returns {{pvMax: number, pbMax: number, pcBase: number}}
 */
export function deriveResources({ cor, md, esp } = {}) {
    return {
        pvMax: pvMax(cor),
        pbMax: pbMax(esp),
        pcBase: pcBase(md),
    };
}
/**
 * Dice added by a Knowledge: +1 die per level, levels 1..5 (p.18).
 * @param {number} level
 * @returns {number}
 */
export function knowledgeDice(level) {
    return assertInteger(level, 'level', {
        min: 1,
        max: 5,
    });
}
/**
 * Soft creation warnings for attributes (p.15). These are hints, never validation errors:
 * attributes are not capped in the data schema.
 * @param {{cor: number, md: number, esp: number}} attributes
 * @returns {Array<{code: "aboveCreationMax", attribute: string, value: number}|{code: "creationTotal", total: number}>}
 */
export function attributeCreationWarnings(attributes = {}) {
    const warnings = [];
    let total = 0;
    for (const key of ['cor', 'md', 'esp']) {
        const value = assertInteger(attributes[key], key, {
            min: 0,
        });
        total += value;
        if (value > CREATION_ATTRIBUTE_MAX)
            warnings.push({
                code: 'aboveCreationMax',
                attribute: key,
                value,
            });
    }
    if (total !== CREATION_ATTRIBUTE_POINTS)
        warnings.push({
            code: 'creationTotal',
            total,
        });
    return warnings;
}
