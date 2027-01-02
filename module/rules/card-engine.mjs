/**
 * Pure mechanical engine for all 25 Extra Action Cards (brpg.pdf p.13-14).
 * Zero Foundry globals — fully unit-testable.
 */

export const CARD_MECHANICS = Object.freeze({
    // --- COMBATE ---
    desestabilizar: Object.freeze({
        id: 'desestabilizar',
        kind: 'targetCondition',
        conditionId: 'destabilized',
        noReuseOnSameTarget: true,
        defendSuccesses: 3,
        skipTurn: true,
    }),
    reflexo: Object.freeze({
        id: 'reflexo',
        kind: 'armGuaranteedSuccesses',
        count: 2,
        talent: 'combat',
        skillHint: 'dodge',
    }),
    adrenalina: Object.freeze({
        id: 'adrenalina',
        kind: 'pbRecovery',
        amount: 1,
    }),
    derrubarObjeto: Object.freeze({
        id: 'derrubarObjeto',
        kind: 'targetCondition',
        conditionId: 'disarmed',
        noReuseOnSameTarget: true,
    }),
    danoConcentrado: Object.freeze({
        id: 'danoConcentrado',
        kind: 'armDamagePerSuccess',
        dicePerSuccess: 1,
    }),

    // --- MOVIMENTO ---
    agilidade: Object.freeze({
        id: 'agilidade',
        kind: 'armGuaranteedSuccesses',
        count: 1,
        talent: 'movement',
        skillHint: null,
    }),
    folegoExtra: Object.freeze({
        id: 'folegoExtra',
        kind: 'selfCondition',
        conditionId: 'extraAction',
        noConsecutiveReuse: true,
    }),
    arrancada: Object.freeze({
        id: 'arrancada',
        kind: 'selfCondition',
        conditionId: 'sprint',
    }),
    sombra: Object.freeze({
        id: 'sombra',
        kind: 'selfCondition',
        conditionId: 'shadowStealth',
    }),
    acaoInstantanea: Object.freeze({
        id: 'acaoInstantanea',
        kind: 'firstInInitiative',
    }),

    // --- SOBREVIVÊNCIA ---
    engenhoso: Object.freeze({
        id: 'engenhoso',
        kind: 'armGuaranteedSuccesses',
        count: 1,
        talent: 'survival',
        skillHint: null,
    }),
    percepcaoTotal: Object.freeze({
        id: 'percepcaoTotal',
        kind: 'selfCondition',
        conditionId: 'totalPerception',
    }),
    cacaRecursos: Object.freeze({
        id: 'cacaRecursos',
        kind: 'selfCondition',
        conditionId: 'resourceHunt',
    }),
    camuflado: Object.freeze({
        id: 'camuflado',
        kind: 'selfCondition',
        conditionId: 'camouflaged',
        spotDifficulty: 3,
    }),
    tratamentoTotal: Object.freeze({
        id: 'tratamentoTotal',
        kind: 'armHealBonus',
        healDiePerSuccess: '1d4',
        cleanseNegativeEffects: true,
    }),

    // --- SOCIAL ---
    sobPressao: Object.freeze({
        id: 'sobPressao',
        kind: 'targetCondition',
        conditionId: 'underPressure',
        noReuseOnSameTarget: true,
        difficultyPenalty: 1,
        resistSuccesses: 3,
    }),
    chamarAtencao: Object.freeze({
        id: 'chamarAtencao',
        kind: 'targetCondition',
        conditionId: 'taunted',
        noReuseOnSameTarget: true,
    }),
    decifrarIntencao: Object.freeze({
        id: 'decifrarIntencao',
        kind: 'targetCondition',
        conditionId: 'readIntent',
    }),
    motivacao: Object.freeze({
        id: 'motivacao',
        kind: 'grantAllyGuaranteedSuccesses',
        count: 1,
        talent: 'any',
    }),
    trapaca: Object.freeze({
        id: 'trapaca',
        kind: 'stealRandomCard',
        maxHand: 3,
    }),

    // --- OCULTO ---
    determinacao: Object.freeze({
        id: 'determinacao',
        kind: 'ignorePainAndConvertOccultToPv',
        conditionId: 'determination',
        ignoreVitalityPenalty: true,
    }),
    vontadeSoberana: Object.freeze({
        id: 'vontadeSoberana',
        kind: 'selfCondition',
        conditionId: 'sovereignWill',
        immuneToInfluence: true,
    }),
    sorte: Object.freeze({
        id: 'sorte',
        kind: 'rerollLastFailure',
        recoverPb: false,
    }),
    revelacao: Object.freeze({
        id: 'revelacao',
        kind: 'selfCondition',
        conditionId: 'supernaturalSense',
    }),
    revigorar: Object.freeze({
        id: 'revigorar',
        kind: 'pbRecovery',
        amount: 'all',
    }),
});

export function getCardMechanic(cardId) {
    return CARD_MECHANICS[cardId] ?? null;
}

/**
 * Consume matching armed guaranteed-success bonuses for an incoming roll.
 * @param {Array<object>} armedList
 * @param {{ talent?: string, skill?: string }} rollContext
 * @returns {{ bonusSuccesses: number, consumed: Array<object>, remaining: Array<object> }}
 */
export function consumeArmedSuccesses(armedList = [], { talent = null, skill = null } = {}) {
    const list = Array.isArray(armedList) ? armedList : [];
    let bonusSuccesses = 0;
    const consumed = [];
    const remaining = [];

    for (const entry of list) {
        if (!entry || entry.kind !== 'armGuaranteedSuccesses') {
            remaining.push(entry);
            continue;
        }
        const matchesTalent = entry.talent === 'any' || !entry.talent || entry.talent === talent;
        const matchesSkill = !entry.skillHint || !skill || skill === entry.skillHint || entry.talent === talent;
        if (matchesTalent && matchesSkill) {
            bonusSuccesses += Number(entry.count || 0);
            consumed.push(entry);
        } else {
            remaining.push(entry);
        }
    }

    return { bonusSuccesses, consumed, remaining };
}

/**
 * Consume armed per-success damage bonus (`danoConcentrado`) on an attack roll.
 * @param {Array<object>} armedList
 * @returns {{ dicePerSuccess: number, consumed: Array<object>, remaining: Array<object> }}
 */
export function consumeArmedDamageBonus(armedList = []) {
    const list = Array.isArray(armedList) ? armedList : [];
    let dicePerSuccess = 0;
    const consumed = [];
    const remaining = [];

    for (const entry of list) {
        if (entry?.kind === 'armDamagePerSuccess') {
            dicePerSuccess += Number(entry.dicePerSuccess || 1);
            consumed.push(entry);
        } else {
            remaining.push(entry);
        }
    }

    return { dicePerSuccess, consumed, remaining };
}

/**
 * Check if a card with `noReuseOnSameTarget` can be used against `targetId`.
 */
export function canReuseCardOnTarget(usedTargetsMap = {}, cardId, targetId) {
    if (!targetId) return true;
    const mechanic = getCardMechanic(cardId);
    if (!mechanic?.noReuseOnSameTarget) return true;
    const used = usedTargetsMap?.[cardId];
    return !Array.isArray(used) || !used.includes(targetId);
}

/**
 * Record a target ID as already affected by `cardId` (returns a new map).
 */
export function recordCardTargetUse(usedTargetsMap = {}, cardId, targetId) {
    if (!targetId) return { ...(usedTargetsMap ?? {}) };
    const next = { ...(usedTargetsMap ?? {}) };
    const prev = Array.isArray(next[cardId]) ? next[cardId] : [];
    if (!prev.includes(targetId)) {
        next[cardId] = [...prev, targetId];
    }
    return next;
}
