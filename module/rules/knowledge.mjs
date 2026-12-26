import { assertInteger } from './validate-input.mjs';
export const KNOWLEDGE_LEVEL_MIN = 1;
export const KNOWLEDGE_LEVEL_MAX = 5;
export const KNOWLEDGE_PC_COST = 1;
export function knowledgeUpgradeCost(currentLevel) {
    assertInteger(currentLevel, 'currentLevel', {
        min: KNOWLEDGE_LEVEL_MIN,
        max: KNOWLEDGE_LEVEL_MAX,
    });
    return currentLevel < KNOWLEDGE_LEVEL_MAX ? KNOWLEDGE_PC_COST : null;
}
export function canUpgradeKnowledge({ currentLevel, pc } = {}) {
    assertInteger(pc, 'pc', {
        min: 0,
    });
    const cost = knowledgeUpgradeCost(currentLevel);
    if (cost === null || pc < cost)
        return {
            allowed: false,
            cost,
            remainingPc: pc,
        };
    return {
        allowed: true,
        cost,
        remainingPc: pc - cost,
    };
}
