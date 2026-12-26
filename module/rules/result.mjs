/**
 * Reading of the D12 and classification of a Conflict Test.
 * Source: brpg.pdf p.4 and p.21 (reading of each die), p.6 (difficulty scale), p.10-11 (result types).
 * Pure functions: no Foundry globals.
 */
import { assertInteger, assertIntegerArray } from './validate-input.mjs';
/** Faces of the system die (p.4). */
export const DIE_FACES = 12;
/** A die showing this value or more counts as 1 success (p.4). */
export const SUCCESS_THRESHOLD = 8;
/** Result type keys, in classification precedence order (digest §4 and §11.6). */
export const RESULT_TYPES = Object.freeze({
    CRITICAL_FAILURE: 'criticalFailure',
    EXTRAORDINARY: 'extraordinary',
    SUCCESS: 'success',
    PARTIAL: 'partial',
    FAILURE: 'failure',
});
/** Difficulty scale: successes required per challenge type (p.6). */
export const DIFFICULTY_TIERS = Object.freeze([
    Object.freeze({
        key: 'basic',
        min: 1,
        max: 3,
    }),
    Object.freeze({
        key: 'elevated',
        min: 4,
        max: 6,
    }),
    Object.freeze({
        key: 'epic',
        min: 7,
        max: 9,
    }),
    Object.freeze({
        key: 'divine',
        min: 10,
        max: 12,
    }),
]);
/**
 * Validate a list of D12 faces.
 * @param {unknown} dice
 * @returns {number[]}
 */
function assertDice(dice) {
    assertIntegerArray(dice, 'dice', {
        min: 1,
        max: DIE_FACES,
    });
    if (dice.length === 0) throw new RangeError('dice must contain at least one die');
    return dice;
}
/**
 * Count successes: every die at 8 or more is 1 success (p.4).
 * @param {number[]} dice
 * @returns {number}
 */
export function countSuccesses(dice) {
    assertDice(dice);
    return dice.filter((face) => face >= SUCCESS_THRESHOLD).length;
}
/**
 * Classify a Conflict Test.
 * Precedence (digest §11.6): all dice on 1 => Critical Failure; all dice on 12 => Extraordinary;
 * otherwise Success (successes >= difficulty), Partial (at least 1 success) or Failure (no die at 8+).
 * "All dice" includes every die rolled, whatever its source (digest §11.7).
 * @param {object} args
 * @param {number[]} args.dice        Faces rolled, each 1..12. Must not be empty.
 * @param {number} args.difficulty    Successes required, integer >= 1 (p.7: never below 1 while risk remains).
 * @returns {{type: string, successes: number, diceCount: number, ones: number, twelves: number}}
 */
export function classifyResult({ dice, difficulty } = {}) {
    assertDice(dice);
    assertInteger(difficulty, 'difficulty', {
        min: 1,
    });
    const successes = countSuccesses(dice);
    const ones = dice.filter((face) => face === 1).length;
    const twelves = dice.filter((face) => face === DIE_FACES).length;
    const diceCount = dice.length;
    let type;
    if (ones === diceCount) type = RESULT_TYPES.CRITICAL_FAILURE;
    else if (twelves === diceCount) type = RESULT_TYPES.EXTRAORDINARY;
    else if (successes >= difficulty) type = RESULT_TYPES.SUCCESS;
    else if (successes >= 1) type = RESULT_TYPES.PARTIAL;
    else type = RESULT_TYPES.FAILURE;
    return {
        type,
        successes,
        diceCount,
        ones,
        twelves,
    };
}
/**
 * Challenge type for a difficulty (p.6).
 * @param {number} difficulty   Integer >= 1.
 * @returns {string|null}       Tier key, or null above 12 (the PDF defines no tier there, digest §11).
 */
export function difficultyTier(difficulty) {
    assertInteger(difficulty, 'difficulty', {
        min: 1,
    });
    return (
        DIFFICULTY_TIERS.find((tier) => difficulty >= tier.min && difficulty <= tier.max)?.key ??
        null
    );
}
/**
 * Reading of one D12 face (p.4, p.10-12, p.21). Keys match the custom dice textures in assets/dice.
 * @param {number} face   1..12
 * @returns {"critical-failure"|"failure"|"success"|"extraordinary"}
 */
export function faceKind(face) {
    assertInteger(face, 'face', {
        min: 1,
        max: DIE_FACES,
    });
    if (face === 1) return 'critical-failure';
    if (face === DIE_FACES) return 'extraordinary';
    if (face >= SUCCESS_THRESHOLD) return 'success';
    return 'failure';
}
/**
 * Counts shown on the chat card ("Sucessos | Falhas" / "Críticos | Extraordinários").
 * Successes = faces >= 8 (12 included); Failures = faces 2..7; Criticals = faces 1;
 * Extraordinaries = faces 12 (a 12 counts as a Success AND as an Extraordinary).
 * @param {number[]} faces
 * @returns {{successes: number, failures: number, criticals: number, extraordinaries: number}}
 */
export function tallyFaces(faces) {
    assertIntegerArray(faces, 'faces', {
        min: 1,
        max: DIE_FACES,
    });
    const tally = {
        successes: 0,
        failures: 0,
        criticals: 0,
        extraordinaries: 0,
    };
    for (const face of faces) {
        if (face >= SUCCESS_THRESHOLD) tally.successes += 1;
        else if (face === 1) tally.criticals += 1;
        else tally.failures += 1;
        if (face === DIE_FACES) tally.extraordinaries += 1;
    }
    return tally;
}
/**
 * Faces grouped by dice source, read from the flavor of each Foundry die term ("3d12cs>=8[talent]").
 * @param {Array<{options?: {flavor?: string}, results?: Array<{result: number, active?: boolean, discarded?: boolean}>}>} diceTerms
 * @returns {Array<{source: string|null, faces: number[]}>}
 */
export function diceGroupsFromTerms(diceTerms) {
    if (!Array.isArray(diceTerms)) throw new TypeError('diceTerms must be an array');
    return diceTerms
        .map((term) => ({
            source: term?.options?.flavor ?? null,
            faces: facesFromDiceTerms([term]),
        }))
        .filter((group) => group.faces.length > 0);
}
/**
 * Collect the faces of every counted die from Foundry dice terms.
 * Works on plain data shaped like Foundry's DiceTermResult ({result, active, discarded});
 * it does not read `denomination` or any other Foundry API.
 * @param {Array<{results?: Array<{result: number, active?: boolean, discarded?: boolean}>}>} diceTerms
 * @returns {number[]}
 */
export function facesFromDiceTerms(diceTerms) {
    if (!Array.isArray(diceTerms)) throw new TypeError('diceTerms must be an array');
    const faces = [];
    for (const term of diceTerms) {
        for (const result of term?.results ?? []) {
            if (result.active === false || result.discarded === true) continue;
            faces.push(result.result);
        }
    }
    return faces;
}
