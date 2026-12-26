/**
 * Pure NPC rules of Brumas RPG (Portal BrumasRPG - "Criando NPCs").
 * No Foundry globals: importable from Foundry and from plain Node tests.
 */
import { pvMax as deriveBasePv } from './derived.mjs';
import { assertInteger } from './validate-input.mjs';
export const NPC_LIFE_MODIFIER_MIN = 0.5;
export const NPC_LIFE_MODIFIER_MAX = 8;
export const NPC_MAX_ATTACKS = 5;
export const NPC_VITALITY_CONDITIONS = Object.freeze({
    healthy: Object.freeze({
        key: 'healthy',
        penalty: 0,
        incapacitated: false,
    }),
    bruised: Object.freeze({
        key: 'bruised',
        penalty: 0,
        incapacitated: false,
    }),
    injured: Object.freeze({
        key: 'injured',
        penalty: 1,
        incapacitated: false,
    }),
    stunned: Object.freeze({
        key: 'stunned',
        penalty: 2,
        incapacitated: false,
    }),
    unconscious: Object.freeze({
        key: 'unconscious',
        penalty: 0,
        incapacitated: true,
    }),
    severe: Object.freeze({
        key: 'severe',
        penalty: 0,
        incapacitated: true,
    }),
    critical: Object.freeze({
        key: 'critical',
        penalty: 0,
        incapacitated: true,
    }),
    dead: Object.freeze({
        key: 'dead',
        penalty: 0,
        incapacitated: true,
    }),
});
/**
 * Exact positive-PV thresholds for lifeModifier === 1 and COR 0..3 ("Criando NPCs" §6).
 * Entry is [healthyMin, bruisedMin]; anything in 1..(bruisedMin-1) is injured.
 */
const STANDARD_THRESHOLDS = Object.freeze({
    0: [8, 5],
    1: [9, 5],
    2: [11, 5],
    3: [12, 5],
});
/**
 * Maximum Vitality of an NPC: (10 + 3 * COR) * lifeModifier ("Criando NPCs" §3).
 * @param {{cor: number, lifeModifier?: number}} args
 * @returns {{pvBase: number, pvMax: number}}
 */
export function deriveNpcVitality({ cor, lifeModifier = 1 } = {}) {
    const pvBase = deriveBasePv(cor);
    if (typeof lifeModifier !== 'number' || !Number.isFinite(lifeModifier)) {
        throw new TypeError('lifeModifier must be a finite number');
    }
    if (lifeModifier < NPC_LIFE_MODIFIER_MIN || lifeModifier > NPC_LIFE_MODIFIER_MAX) {
        throw new RangeError(
            `lifeModifier must be between ${NPC_LIFE_MODIFIER_MIN} and ${NPC_LIFE_MODIFIER_MAX}`
        );
    }
    return {
        pvBase,
        pvMax: Math.round(pvBase * lifeModifier),
    };
}
/**
 * Current Vitality condition of an NPC ("Criando NPCs" §6 & §13).
 * Negative thresholds are fixed: 0 stunned, -1..-3 unconscious, -4..-6 severe, -7..-9 critical, <= -10 dead.
 * Positive thresholds match the official COR 0..3 table for lifeModifier === 1 and scale proportionally otherwise.
 * @param {{pv: number, pvMax: number, cor?: number, lifeModifier?: number}} args
 * @returns {{key: string, penalty: number, incapacitated: boolean}}
 */
export function npcVitalityCondition({ pv, pvMax, cor = 0, lifeModifier = 1 } = {}) {
    assertInteger(pv, 'pv');
    assertInteger(pvMax, 'pvMax', {
        min: 1,
    });
    if (pv <= -10) return NPC_VITALITY_CONDITIONS.dead;
    if (pv <= -7) return NPC_VITALITY_CONDITIONS.critical;
    if (pv <= -4) return NPC_VITALITY_CONDITIONS.severe;
    if (pv <= -1) return NPC_VITALITY_CONDITIONS.unconscious;
    if (pv === 0) return NPC_VITALITY_CONDITIONS.stunned;
    if (lifeModifier === 1 && Object.hasOwn(STANDARD_THRESHOLDS, cor)) {
        const [healthyMin, bruisedMin] = STANDARD_THRESHOLDS[cor];
        if (pv >= healthyMin) return NPC_VITALITY_CONDITIONS.healthy;
        if (pv >= bruisedMin) return NPC_VITALITY_CONDITIONS.bruised;
        return NPC_VITALITY_CONDITIONS.injured;
    }
    // Scaled thresholds for non-standard lifeModifier or COR > 3.
    const ratio = pv / pvMax;
    if (ratio > 0.65) return NPC_VITALITY_CONDITIONS.healthy;
    if (ratio > 0.25) return NPC_VITALITY_CONDITIONS.bruised;
    return NPC_VITALITY_CONDITIONS.injured;
}
/**
 * Compute Effective Pressure or Effective Resistance from the registered value and current Vitality condition (§7).
 * Returns null when the value is undefined/empty, or when Pressure is requested on an incapacitated NPC.
 * While able to act, effective difficulty never drops below 1.
 * @param {{base: number|null|undefined, condition: {penalty: number, incapacitated: boolean}, kind: "pressure"|"resistance"}} args
 * @returns {number|null}
 */
export function effectiveNpcStat({ base, condition, kind } = {}) {
    if (base === null || base === undefined || base === 0) return null;
    assertInteger(base, 'base', {
        min: 1,
        max: 12,
    });
    if (kind !== 'pressure' && kind !== 'resistance') {
        throw new RangeError(`kind must be "pressure" or "resistance", got ${kind}`);
    }
    if (kind === 'pressure' && condition?.incapacitated) return null;
    const penalty = condition?.penalty ?? 0;
    return Math.max(1, base - penalty);
}
/**
 * Raw damage dealt by an NPC attack against a PJ based on the PJ's reaction outcome ("Criando NPCs" §9).
 * - success (Sucesso com Êxito): 0
 * - partial (Sucesso Parcial): partialDamage
 * - failure (Falha): fullDamage + effectivePressure
 * @param {{reactionOutcome: "success"|"partial"|"failure", fullDamage: number, partialDamage: number, effectivePressure: number}} args
 * @returns {number}
 */
export function npcAttackRawDamage({
    reactionOutcome,
    fullDamage,
    partialDamage,
    effectivePressure,
} = {}) {
    assertInteger(fullDamage, 'fullDamage', {
        min: 0,
    });
    assertInteger(partialDamage, 'partialDamage', {
        min: 0,
    });
    assertInteger(effectivePressure, 'effectivePressure', {
        min: 0,
    });
    if (reactionOutcome === 'success') return 0;
    if (reactionOutcome === 'partial') return partialDamage;
    if (reactionOutcome === 'failure') return fullDamage + effectivePressure;
    throw new RangeError(`unknown reactionOutcome: ${reactionOutcome}`);
}
/**
 * Effective damage after subtracting Absorption ("Criando NPCs" §11). Never below 0.
 * @param {{rawDamage: number, absorption?: number}} args
 * @returns {number}
 */
export function applyAbsorption({ rawDamage, absorption = 0 } = {}) {
    assertInteger(rawDamage, 'rawDamage', {
        min: 0,
    });
    assertInteger(absorption, 'absorption', {
        min: 0,
    });
    return Math.max(0, rawDamage - absorption);
}
