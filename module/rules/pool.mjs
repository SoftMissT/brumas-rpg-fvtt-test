/**
 * Building the dice pool of a Conflict Test (brpg.pdf p.7-8, p.17-18, p.22).
 * Every adjustment changes the NUMBER of dice; nothing is added after the roll (p.4).
 * Pure functions: no Foundry globals.
 */
import { assertInteger, assertIntegerArray } from './validate-input.mjs';
import { SUCCESS_THRESHOLD, DIE_FACES } from './result.mjs';
/**
 * Dice sources, in the order their terms appear in the roll formula.
 * talent, knowledge, advantage and bonus are the four dice kinds of p.21; narrator is the
 * "good idea" extra dice of p.6-7 (no colour defined for it, digest §11.17).
 */
export const DICE_SOURCES = Object.freeze([
    'talent',
    'knowledge',
    'advantage',
    'narrator',
    'bonus',
]);
/**
 * Build the dice pool, one entry per source that contributes dice.
 * @param {object} args
 * @param {number} args.talentLevel                Talent level 1..5: number of D12 (p.8).
 * @param {number[]} [args.knowledgeLevels=[]]     Level of each applicable Knowledge, 1..5: +1 die per level (p.18).
 * @param {number[]} [args.advantageDice=[]]       Dice of each applicable Advantage, 1..3 each (p.8).
 * @param {number} [args.narratorDice=0]           Extra dice granted by the Narrator for a good idea (p.6-7).
 * @param {number} [args.bonusDice=0]              Dice bought with Bonus Points, see bonusDiceFromPoints (p.8).
 * @returns {{sources: Array<{source: string, dice: number}>, total: number}}
 */
export function buildPool({
    talentLevel,
    knowledgeLevels = [],
    advantageDice = [],
    narratorDice = 0,
    bonusDice = 0,
} = {}) {
    assertInteger(talentLevel, 'talentLevel', {
        min: 1,
        max: 5,
    });
    assertIntegerArray(knowledgeLevels, 'knowledgeLevels', {
        min: 1,
        max: 5,
    });
    assertIntegerArray(advantageDice, 'advantageDice', {
        min: 1,
        max: 3,
    });
    assertInteger(narratorDice, 'narratorDice', {
        min: 0,
    });
    assertInteger(bonusDice, 'bonusDice', {
        min: 0,
    });
    const sum = (values) => values.reduce((total, value) => total + value, 0);
    const counts = {
        talent: talentLevel,
        knowledge: sum(knowledgeLevels),
        advantage: sum(advantageDice),
        narrator: narratorDice,
        bonus: bonusDice,
    };
    const sources = DICE_SOURCES.filter((source) => counts[source] > 0).map((source) => ({
        source,
        dice: counts[source],
    }));
    return {
        sources,
        total: sum(sources.map((entry) => entry.dice)),
    };
}
/**
 * Dice obtained by spending Bonus Points (p.8, p.16).
 * ISOLATED on purpose: the PDF reading is an open doubt (digest §11.5). Literal reading implemented here:
 * spending 1 Bonus Point turns the value of the attribute tagged on the chosen Skill into extra dice.
 * Spending more than 1 point in the same roll is not defined by the PDF, so it is rejected.
 * @param {object} args
 * @param {number} args.points           Bonus Points spent on this roll: 0 or 1.
 * @param {number} args.attributeValue   Value of the attribute chosen from the Skill tag (>= 0).
 * @returns {number}
 */
export function bonusDiceFromPoints({ points, attributeValue } = {}) {
    assertInteger(points, 'points', {
        min: 0,
        max: 1,
    });
    assertInteger(attributeValue, 'attributeValue', {
        min: 0,
    });
    return points === 0 ? 0 : attributeValue;
}
/**
 * Pick the attribute used for Bonus Points from a Skill tag (p.16).
 * A single-attribute tag needs no choice; an "A or B" tag requires the player's choice.
 * @param {string[]} tags                 Attribute keys of the Skill tag, e.g. ["cor", "md"].
 * @param {string|null} [chosen=null]     The player's choice.
 * @returns {string}
 */
export function pickTagAttribute(tags, chosen = null) {
    if (!Array.isArray(tags) || tags.length === 0)
        throw new TypeError('tags must be a non-empty array');
    if (chosen === null || chosen === undefined || chosen === '') {
        if (tags.length === 1) return tags[0];
        throw new RangeError(`an attribute must be chosen among ${tags.join(', ')}`);
    }
    if (!tags.includes(chosen))
        throw new RangeError(`attribute ${chosen} is not in the Skill tag (${tags.join(', ')})`);
    return chosen;
}
/**
 * Foundry dice formula for a pool: one native success-counting term per source,
 * e.g. "3d12cs>=8[talent] + 2d12cs>=8[knowledge]". The flavor label keeps each source
 * identifiable for the future dice colours of p.21.
 * @param {{sources: Array<{source: string, dice: number}>}} pool
 * @returns {string}
 */
export function poolFormula(pool) {
    if (!Array.isArray(pool?.sources) || pool.sources.length === 0)
        throw new TypeError('pool must have at least one source');
    return pool.sources
        .map(({ source, dice }) => {
            if (!DICE_SOURCES.includes(source))
                throw new RangeError(`unknown dice source: ${source}`);
            assertInteger(dice, `dice for ${source}`, {
                min: 1,
            });
            return `${dice}d${DIE_FACES}cs>=${SUCCESS_THRESHOLD}[${source}]`;
        })
        .join(' + ');
}
