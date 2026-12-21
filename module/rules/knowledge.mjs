/**
 * Pure Knowledge rules (brpg.pdf p.18; "Conhecimentos" / "Lista de Conhecimentos").
 * Knowledge levels cost 1 PC each; each level adds +1 die. No Foundry globals.
 */
import { assertInteger } from './validate-input.mjs';

export const KNOWLEDGE_LEVEL_MIN = 1;
export const KNOWLEDGE_LEVEL_MAX = 5;
/** Cost in Knowledge Points (PC) of the next level: 1 PC per level (p.18). */
export const KNOWLEDGE_PC_COST = 1;

/**
 * PC cost to raise a Knowledge from currentLevel to currentLevel + 1, or null at max level.
 * @param {number} currentLevel   Integer 1..5.
 * @returns {number|null}
 */
export function knowledgeUpgradeCost(currentLevel) {
    assertInteger(currentLevel, 'currentLevel', {
        min: KNOWLEDGE_LEVEL_MIN,
        max: KNOWLEDGE_LEVEL_MAX,
    });
    return currentLevel < KNOWLEDGE_LEVEL_MAX ? KNOWLEDGE_PC_COST : null;
}

/**
 * Check whether the character has PC to raise a Knowledge by one level.
 * @param {{currentLevel: number, pc: number}} args
 * @returns {{allowed: boolean, cost: number|null, remainingPc: number}}
 */
export function canUpgradeKnowledge({ currentLevel, pc } = {}) {
    assertInteger(pc, 'pc', { min: 0 });
    const cost = knowledgeUpgradeCost(currentLevel);
    if (cost === null || pc < cost) return { allowed: false, cost, remainingPc: pc };
    return { allowed: true, cost, remainingPc: pc - cost };
}
