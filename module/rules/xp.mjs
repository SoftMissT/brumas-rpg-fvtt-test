/**
 * Pure XP award & character evolution rules (brpg.pdf p.20).
 * No Foundry globals.
 */
import { assertInteger } from './validate-input.mjs';
export const XP_AWARDS = Object.freeze({
    participated: 20,
    stayedFocused: 40,
    helpedSafely: 50,
    riskedToSave: 60,
    epicAction: 60,
    bestRoleplay: 40,
});
export const TALENT_XP_COSTS = Object.freeze({
    1: 150, // 1 -> 2
    2: 225, // 2 -> 3
    3: 300, // 3 -> 4
    4: 450, // 4 -> 5
});
export const PC_XP_COST = 300;
/**
 * XP cost to raise a Talent from currentLevel to currentLevel + 1, or null if already at max (5).
 * @param {number} currentLevel   Integer 1..5.
 * @returns {number|null}
 */
export function talentUpgradeCost(currentLevel) {
    assertInteger(currentLevel, 'currentLevel', {
        min: 1,
        max: 5,
    });
    return TALENT_XP_COSTS[currentLevel] ?? null;
}
/**
 * Check whether a character has enough XP to raise a Talent by 1 level.
 * @param {{currentLevel: number, xp: number}} args
 * @returns {{allowed: boolean, cost: number|null, remainingXp: number}}
 */
export function canUpgradeTalent({ currentLevel, xp } = {}) {
    assertInteger(xp, 'xp', {
        min: 0,
    });
    const cost = talentUpgradeCost(currentLevel);
    if (cost === null || xp < cost) {
        return {
            allowed: false,
            cost,
            remainingXp: xp,
        };
    }
    return {
        allowed: true,
        cost,
        remainingXp: xp - cost,
    };
}
/**
 * Check whether a character has enough XP to buy 1 Knowledge Point (PC).
 * @param {{xp: number}} args
 * @returns {{allowed: boolean, cost: number, remainingXp: number}}
 */
export function canBuyPc({ xp } = {}) {
    assertInteger(xp, 'xp', {
        min: 0,
    });
    if (xp < PC_XP_COST)
        return {
            allowed: false,
            cost: PC_XP_COST,
            remainingXp: xp,
        };
    return {
        allowed: true,
        cost: PC_XP_COST,
        remainingXp: xp - PC_XP_COST,
    };
}
