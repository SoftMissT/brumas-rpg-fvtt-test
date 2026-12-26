/**
 * Conflict Test pipeline ("Rolando Dados" / "Teste de Conflito"): Vitality -> Talent -> Skill -> Knowledge ->
 * Advantages/Disadvantages -> Bonus Points -> Final Difficulty -> roll.
 * Dice come only from Talent, Knowledge, Advantages, Narrator extra dice and Bonus Points; Disadvantages and the
 * Vitality penalty never remove dice, they raise the Final Difficulty. Pure functions: no Foundry globals.
 */
import { buildPool } from './pool.mjs';
import { difficultyTier } from './result.mjs';
import { effectiveDifficulty } from './vitality.mjs';

/**
 * Final Difficulty and its parts, used by the dialog live preview and by the roll itself.
 * @param {object} args
 * @param {number} args.baseDifficulty            Initial difficulty (successes required), >= 1.
 * @param {number} [args.vitalityDnModifier=0]    +1 Ferido, +2 Atordoado (not cumulative).
 * @param {number} [args.disadvantageDn=0]        Sum of +DN from the Disadvantages in play.
 * @param {number} [args.reduction=0]             Good idea / preparation: 0..3.
 * @returns {{base: number, disadvantage: number, vitality: number, reduction: number, finalDifficulty: number, tier: string|null}}
 */
export function conflictDifficulty({
    baseDifficulty,
    vitalityDnModifier = 0,
    disadvantageDn = 0,
    reduction = 0,
} = {}) {
    const finalDifficulty = effectiveDifficulty({
        baseDifficulty,
        vitalityDnModifier,
        disadvantageDn,
        reduction,
    });
    return {
        base: baseDifficulty,
        disadvantage: disadvantageDn,
        vitality: vitalityDnModifier,
        reduction,
        finalDifficulty,
        tier: difficultyTier(finalDifficulty),
    };
}

/**
 * Plan a Conflict Test: the dice pool and the Final Difficulty.
 * @param {object} args
 * @param {number} args.talentLevel
 * @param {number[]} [args.knowledgeLevels=[]]
 * @param {number[]} [args.advantageDice=[]]      1..3 dice per applicable Advantage.
 * @param {number} [args.narratorDice=0]
 * @param {number} [args.bonusDice=0]
 * @param {number} args.baseDifficulty
 * @param {number} [args.vitalityDnModifier=0]
 * @param {number} [args.disadvantageDn=0]
 * @param {number} [args.reduction=0]
 * @returns {{pool: {sources: Array<{source: string, dice: number}>, total: number}, difficulty: object, finalDifficulty: number, tier: string|null}}
 */
export function planConflict({
    talentLevel,
    knowledgeLevels = [],
    advantageDice = [],
    narratorDice = 0,
    bonusDice = 0,
    baseDifficulty,
    vitalityDnModifier = 0,
    disadvantageDn = 0,
    reduction = 0,
} = {}) {
    const difficulty = conflictDifficulty({
        baseDifficulty,
        vitalityDnModifier,
        disadvantageDn,
        reduction,
    });
    const pool = buildPool({
        talentLevel,
        knowledgeLevels,
        advantageDice,
        narratorDice,
        bonusDice,
    });
    return { pool, difficulty, finalDifficulty: difficulty.finalDifficulty, tier: difficulty.tier };
}

/** Dice sources always listed on the chat card summary, in the official order (p.21). */
export const CARD_SUMMARY_SOURCES = Object.freeze(['talent', 'knowledge', 'advantage', 'bonus']);

/**
 * Pool summary for the chat card ("Talento: 3d12 | Conhecimento: 2d12 | Vantagens: 3d12 | Bônus: 0d12"):
 * the four official kinds always (0 when absent); Narrator extra dice only when present.
 * @param {{sources: Array<{source: string, dice: number}>}} pool
 * @returns {Array<{source: string, dice: number}>}
 */
export function poolSummary(pool) {
    const counts = new Map((pool?.sources ?? []).map(({ source, dice }) => [source, dice]));
    const rows = CARD_SUMMARY_SOURCES.map((source) => ({ source, dice: counts.get(source) ?? 0 }));
    if (counts.get('narrator') > 0) rows.push({ source: 'narrator', dice: counts.get('narrator') });
    return rows;
}
