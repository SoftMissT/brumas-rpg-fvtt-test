/**
 * Pure Vitality Condition, Difficulty Modifier, and Treatment rules for Player Characters (PJ).
 * Source: Portal BrumasRPG ("Uso de Itens, Poderes e Equipamentos" & "Direito a Ação Extra").
 * No Foundry globals.
 */
import { assertInteger } from './validate-input.mjs';
export const PJ_VITALITY_CONDITIONS = Object.freeze({
    healthy: Object.freeze({
        key: 'healthy',
        dnModifier: 0,
        incapacitated: false,
        dead: false,
    }),
    bruised: Object.freeze({
        key: 'bruised',
        dnModifier: 0,
        incapacitated: false,
        dead: false,
    }),
    injured: Object.freeze({
        key: 'injured',
        dnModifier: 1,
        incapacitated: false,
        dead: false,
    }),
    stunned: Object.freeze({
        key: 'stunned',
        dnModifier: 2,
        incapacitated: false,
        dead: false,
    }),
    unconscious: Object.freeze({
        key: 'unconscious',
        dnModifier: 0,
        incapacitated: true,
        dead: false,
    }),
    severe: Object.freeze({
        key: 'severe',
        dnModifier: 0,
        incapacitated: true,
        dead: false,
    }),
    critical: Object.freeze({
        key: 'critical',
        dnModifier: 0,
        incapacitated: true,
        dead: false,
    }),
    dead: Object.freeze({
        key: 'dead',
        dnModifier: 0,
        incapacitated: true,
        dead: true,
    }),
});
const STANDARD_THRESHOLDS = Object.freeze({
    0: [8, 5],
    1: [9, 5],
    2: [11, 5],
    3: [12, 5],
});
/**
 * Determine a PJ's current Vitality Condition from current PV, max PV, and COR.
 * @param {{pv: number, pvMax: number, cor?: number}} args
 * @returns {{key: string, dnModifier: number, incapacitated: boolean, dead: boolean}}
 */
export function pjVitalityCondition({ pv, pvMax, cor = 0 } = {}) {
    assertInteger(pv, 'pv');
    assertInteger(pvMax, 'pvMax', {
        min: 1,
    });
    if (pv <= -10) return PJ_VITALITY_CONDITIONS.dead;
    if (pv <= -7) return PJ_VITALITY_CONDITIONS.critical;
    if (pv <= -4) return PJ_VITALITY_CONDITIONS.severe;
    if (pv <= -1) return PJ_VITALITY_CONDITIONS.unconscious;
    if (pv === 0) return PJ_VITALITY_CONDITIONS.stunned;
    if (Object.hasOwn(STANDARD_THRESHOLDS, cor)) {
        const [healthyMin, bruisedMin] = STANDARD_THRESHOLDS[cor];
        if (pv >= healthyMin) return PJ_VITALITY_CONDITIONS.healthy;
        if (pv >= bruisedMin) return PJ_VITALITY_CONDITIONS.bruised;
        return PJ_VITALITY_CONDITIONS.injured;
    }
    const ratio = pv / pvMax;
    if (ratio > 0.65) return PJ_VITALITY_CONDITIONS.healthy;
    if (ratio > 0.25) return PJ_VITALITY_CONDITIONS.bruised;
    return PJ_VITALITY_CONDITIONS.injured;
}
/**
 * Compute Final Difficulty (DN) ("Rolando Dados" / "Teste de Conflito"):
 * Initial difficulty + Disadvantages (+DN, Narrator's call) + PJ vitality penalty (+0/+1/+2, not cumulative)
 * - reduction (good idea / preparation: -1/-2/-3) - tool/shield/preparation reducers (each 0..3).
 * Disadvantages never remove dice: they only raise the DN. Never drops below 1 while conflict exists.
 * @param {{baseDifficulty: number, vitalityDnModifier?: number, disadvantageDn?: number, reduction?: number, toolReducer?: number, shieldReducer?: number, preparationReducer?: number}} args
 * @returns {number}
 */
export function effectiveDifficulty({
    baseDifficulty,
    vitalityDnModifier = 0,
    disadvantageDn = 0,
    reduction = 0,
    toolReducer = 0,
    shieldReducer = 0,
    preparationReducer = 0,
} = {}) {
    assertInteger(baseDifficulty, 'baseDifficulty', {
        min: 1,
    });
    assertInteger(vitalityDnModifier, 'vitalityDnModifier', {
        min: 0,
        max: 2,
    });
    assertInteger(disadvantageDn, 'disadvantageDn', {
        min: 0,
    });
    assertInteger(reduction, 'reduction', {
        min: 0,
        max: 3,
    });
    assertInteger(toolReducer, 'toolReducer', {
        min: 0,
        max: 3,
    });
    assertInteger(shieldReducer, 'shieldReducer', {
        min: 0,
        max: 3,
    });
    assertInteger(preparationReducer, 'preparationReducer', {
        min: 0,
        max: 3,
    });
    return Math.max(
        1,
        baseDifficulty +
            disadvantageDn +
            vitalityDnModifier -
            reduction -
            toolReducer -
            shieldReducer -
            preparationReducer
    );
}
/**
 * Official treatment requirements by target Vitality condition ("Uso de Itens, Poderes e Equipamentos").
 * @param {string} conditionKey
 * @returns {{possible: boolean, minDifficulty: number|null, requiresKnowledge: boolean, requiresCenter: boolean}}
 */
export function treatmentRequirements(conditionKey) {
    switch (conditionKey) {
        case 'healthy':
        case 'bruised':
        case 'injured':
        case 'stunned':
            return {
                possible: true,
                minDifficulty: 1,
                requiresKnowledge: false,
                requiresCenter: false,
            };
        case 'unconscious':
            return {
                possible: true,
                minDifficulty: 2,
                requiresKnowledge: false,
                requiresCenter: false,
            };
        case 'severe':
            return {
                possible: true,
                minDifficulty: 3,
                requiresKnowledge: true,
                requiresCenter: false,
            };
        case 'critical':
            return {
                possible: true,
                minDifficulty: 3,
                requiresKnowledge: true,
                requiresCenter: true,
            };
        case 'dead':
            return {
                possible: false,
                minDifficulty: null,
                requiresKnowledge: false,
                requiresCenter: false,
            };
        default:
            throw new RangeError(`unknown conditionKey: ${conditionKey}`);
    }
}
