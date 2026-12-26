/**
 * Pure rules for Weapons, Armor, Shields, Tools, Consumables, and Powers.
 * Source: Portal BrumasRPG ("Uso de Itens, Poderes e Equipamentos").
 * No Foundry globals.
 */
import { RESULT_TYPES, countSuccesses, DIE_FACES } from './result.mjs';
import { assertInteger, assertIntegerArray } from './validate-input.mjs';
export const EQUIPMENT_CATEGORIES = Object.freeze([
    'item',
    'consumable',
    'weapon',
    'armor',
    'shield',
    'tool',
]);
export const POWER_KINDS = Object.freeze(['magic', 'special']);
/**
 * Minimum successes required for a Partial Success in attacks, reactions, and treatments:
 * floor(difficulty / 2), never below 1 ("Uso de Itens, Poderes e Equipamentos" & "Criando NPCs" §9).
 * @param {number} difficulty   Integer >= 1.
 * @returns {number}
 */
export function partialSuccessMinimum(difficulty) {
    assertInteger(difficulty, 'difficulty', {
        min: 1,
    });
    return Math.max(1, Math.floor(difficulty / 2));
}
/**
 * Classify an offensive Weapon/Power attack roll and compute Raw Damage.
 * - Critical Failure (all 1s): 0 damage
 * - Extraordinary (all 12s): fullDamage + successes
 * - Success (successes >= difficulty): fullDamage + successes
 * - Partial (difficulty >= 2 && successes >= floor(difficulty/2)): partialDamage (no successes added)
 * - Failure (below partial minimum): 0 damage
 * @param {{dice: number[], difficulty: number, fullDamage: number, partialDamage: number}} args
 * @returns {{type: string, successes: number, diceCount: number, partialMin: number, rawDamage: number}}
 */
export function resolveAttackRoll({ dice, difficulty, fullDamage = 0, partialDamage = 0 } = {}) {
    assertIntegerArray(dice, 'dice', {
        min: 1,
        max: DIE_FACES,
    });
    if (dice.length === 0) throw new RangeError('dice must contain at least one die');
    assertInteger(difficulty, 'difficulty', {
        min: 1,
    });
    assertInteger(fullDamage, 'fullDamage', {
        min: 0,
    });
    assertInteger(partialDamage, 'partialDamage', {
        min: 0,
    });
    const successes = countSuccesses(dice);
    const ones = dice.filter((f) => f === 1).length;
    const twelves = dice.filter((f) => f === DIE_FACES).length;
    const diceCount = dice.length;
    const partialMin = partialSuccessMinimum(difficulty);
    let type;
    let rawDamage = 0;
    if (ones === diceCount) {
        type = RESULT_TYPES.CRITICAL_FAILURE;
        rawDamage = 0;
    } else if (twelves === diceCount) {
        type = RESULT_TYPES.EXTRAORDINARY;
        rawDamage = fullDamage + successes;
    } else if (successes >= difficulty) {
        type = RESULT_TYPES.SUCCESS;
        rawDamage = fullDamage + successes;
    } else if (difficulty >= 2 && successes >= partialMin) {
        type = RESULT_TYPES.PARTIAL;
        rawDamage = partialDamage;
    } else {
        type = RESULT_TYPES.FAILURE;
        rawDamage = 0;
    }
    return {
        type,
        successes,
        diceCount,
        partialMin,
        rawDamage,
    };
}
/**
 * Effective Armor Absorption: 0 when durability is 0 (broken), otherwise its registered absorption.
 * @param {{absorption: number, durability: number}} args
 * @returns {number}
 */
export function effectiveArmorAbsorption({ absorption, durability } = {}) {
    assertInteger(absorption, 'absorption', {
        min: 0,
    });
    assertInteger(durability, 'durability', {
        min: 0,
    });
    return durability > 0 ? absorption : 0;
}
/**
 * Reduce Armor durability by wear (default 1), clamped at 0.
 * @param {{durability: number, wear?: number}} args
 * @returns {{durability: number, broken: boolean}}
 */
export function wearArmor({ durability, wear = 1 } = {}) {
    assertInteger(durability, 'durability', {
        min: 0,
    });
    assertInteger(wear, 'wear', {
        min: 0,
    });
    const next = Math.max(0, durability - wear);
    return {
        durability: next,
        broken: next === 0,
    };
}
/**
 * Check whether a character meets a Knowledge level requirement for a Power or Tool.
 * @param {{requiredLevel: number, characterLevel: number}} args
 * @returns {"met"|"partial"|"missing"}
 */
export function knowledgeRequirementStatus({ requiredLevel = 0, characterLevel = 0 } = {}) {
    assertInteger(requiredLevel, 'requiredLevel', {
        min: 0,
        max: 5,
    });
    assertInteger(characterLevel, 'characterLevel', {
        min: 0,
        max: 5,
    });
    if (requiredLevel === 0 || characterLevel >= requiredLevel) return 'met';
    if (characterLevel > 0) return 'partial';
    return 'missing';
}
/**
 * Armor wear rule ("Ofício ou Classe": Armaduras / Redução de Dano):
 * raw damage >= 50% of Absorption (A) costs 1 point of Durability (D).
 * @param {{absorption: number, rawDamage: number}} args
 * @returns {boolean}
 */
export function armorWearTrigger({ absorption, rawDamage } = {}) {
    assertInteger(absorption, 'absorption', {
        min: 0,
    });
    assertInteger(rawDamage, 'rawDamage', {
        min: 0,
    });
    return absorption > 0 && rawDamage * 2 >= absorption;
}
/**
 * Normalize a catalog damage text into a Foundry-evaluable dice formula (first option only):
 *   "2d6+1 ou 1d8+1" -> "2d6+1"; "1d6 + bônus de COR" -> "1d6+<cor>";
 *   "2d4 (+2 para curta distância)" -> "2d4"; "2d4 (área pequena)" -> "2d4".
 * Returns "" when the text has no dice notation (callers fall back to the numeric fullDamage).
 * @param {string} text
 * @param {{cor?: number}} [attributes]
 * @returns {string}
 */
export function damageFormulaFor(text, { cor = 0 } = {}) {
    assertInteger(cor, 'cor', {
        min: 0,
    });
    const match = String(text ?? '').match(/^\s*(\d+)d(\d+)(?:\s*([+-])\s*(\d+))?/);
    if (!match) return '';
    const [count, faces] = [Number(match[1]), Number(match[2])];
    if (count < 1 || faces < 1) return '';
    let bonus = match[4] ? Number(match[4]) * (match[3] === '-' ? -1 : 1) : 0;
    if (/b[oô]nus\s+de\s+(cor|for)/i.test(text)) bonus += cor;
    const constant = bonus === 0 ? '' : bonus > 0 ? `+${bonus}` : `${bonus}`;
    return `${count}d${faces}${constant}`;
}
/**
 * Balance of Peculiarity Points: Advantages must be offset by Disadvantages of equal total.
 * @param {{advantageCosts?: number[], disadvantageCosts?: number[]}} args
 * @returns {{advantageTotal: number, disadvantageTotal: number, difference: number}}
 */
export function peculiarityBalance({ advantageCosts = [], disadvantageCosts = [] } = {}) {
    const sum = (costs, label) =>
        costs.reduce(
            (total, cost) =>
                total +
                assertInteger(cost, label, {
                    min: 0,
                }),
            0
        );
    const advantageTotal = sum(advantageCosts, 'advantageCost');
    const disadvantageTotal = sum(disadvantageCosts, 'disadvantageCost');
    return {
        advantageTotal,
        disadvantageTotal,
        difference: advantageTotal - disadvantageTotal,
    };
}
