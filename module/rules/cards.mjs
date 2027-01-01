/**
 * Extra Action Cards rules & complete 25-card catalog (brpg.pdf p.13-14; Portal "Direito a Ação Extra").
 * Pure functions and immutable catalog: no Foundry globals.
 */
import { assertInteger } from './validate-input.mjs';
import { TALENT_KEYS } from './talents.mjs';
/** Minimum successes to draw a card (p.13). */
export const CARD_MIN_SUCCESSES = 3;
/** Maximum Extra Action Cards a character may hold in hand (p.13). */
export const CARD_HAND_MAX = 3;
/**
 * Complete official catalog of 25 Extra Action Cards (5 per Talent).
 * Only `determinacao` (Oculto) is usable while incapacitated (Inconsciente/Grave/Crítico);
 * NO card is usable when Dead (pv <= -10).
 */
export const EXTRA_ACTION_CARDS = Object.freeze({
    // Combate
    desestabilizar: Object.freeze({
        id: 'desestabilizar',
        talent: 'combat',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    reflexo: Object.freeze({
        id: 'reflexo',
        talent: 'combat',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 2,
    }),
    adrenalina: Object.freeze({
        id: 'adrenalina',
        talent: 'combat',
        allowsIncapacitated: false,
        pbRecovery: 1,
        guaranteedSuccesses: 0,
    }),
    derrubarObjeto: Object.freeze({
        id: 'derrubarObjeto',
        talent: 'combat',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    danoConcentrado: Object.freeze({
        id: 'danoConcentrado',
        talent: 'combat',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    // Movimento
    agilidade: Object.freeze({
        id: 'agilidade',
        talent: 'movement',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 1,
    }),
    folegoExtra: Object.freeze({
        id: 'folegoExtra',
        talent: 'movement',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    arrancada: Object.freeze({
        id: 'arrancada',
        talent: 'movement',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    sombra: Object.freeze({
        id: 'sombra',
        talent: 'movement',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    acaoInstantanea: Object.freeze({
        id: 'acaoInstantanea',
        talent: 'movement',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    // Sobrevivência
    engenhoso: Object.freeze({
        id: 'engenhoso',
        talent: 'survival',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 1,
    }),
    percepcaoTotal: Object.freeze({
        id: 'percepcaoTotal',
        talent: 'survival',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    cacaRecursos: Object.freeze({
        id: 'cacaRecursos',
        talent: 'survival',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    camuflado: Object.freeze({
        id: 'camuflado',
        talent: 'survival',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    tratamentoTotal: Object.freeze({
        id: 'tratamentoTotal',
        talent: 'survival',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    // Social
    sobPressao: Object.freeze({
        id: 'sobPressao',
        talent: 'social',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    chamarAtencao: Object.freeze({
        id: 'chamarAtencao',
        talent: 'social',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    decifrarIntencao: Object.freeze({
        id: 'decifrarIntencao',
        talent: 'social',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    motivacao: Object.freeze({
        id: 'motivacao',
        talent: 'social',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 1,
    }),
    trapaca: Object.freeze({
        id: 'trapaca',
        talent: 'social',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    // Oculto
    determinacao: Object.freeze({
        id: 'determinacao',
        talent: 'occult',
        allowsIncapacitated: true,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    vontadeSoberana: Object.freeze({
        id: 'vontadeSoberana',
        talent: 'occult',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    sorte: Object.freeze({
        id: 'sorte',
        talent: 'occult',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    revelacao: Object.freeze({
        id: 'revelacao',
        talent: 'occult',
        allowsIncapacitated: false,
        pbRecovery: 0,
        guaranteedSuccesses: 0,
    }),
    revigorar: Object.freeze({
        id: 'revigorar',
        talent: 'occult',
        allowsIncapacitated: false,
        pbRecovery: 'all',
        guaranteedSuccesses: 0,
    }),
});
/**
 * Draw trigger: successes >= 3 AND successes / diceCount >= 50%, even on Partial Success.
 * @param {object} args
 * @param {number} args.successes   Successes obtained.
 * @param {number} args.diceCount   Total dice rolled (>= 1).
 * @returns {boolean}
 */
export function drawsExtraCard({ successes, diceCount } = {}) {
    assertInteger(diceCount, 'diceCount', {
        min: 1,
    });
    assertInteger(successes, 'successes', {
        min: 0,
        max: diceCount,
    });
    return successes >= CARD_MIN_SUCCESSES && successes * 2 >= diceCount;
}
/**
 * List all Extra Action Cards belonging to a Talent.
 * @param {string} talent
 * @returns {Array<object>}
 */
export function cardsForTalent(talent) {
    const list = Object.values(EXTRA_ACTION_CARDS).filter((card) => card.talent === talent);
    if (list.length === 0) throw new RangeError(`unknown talent for cards: ${talent}`);
    return list;
}
/**
 * Draw a random Extra Action Card from a Talent's deck.
 * @param {string} talent
 * @param {() => number} [rng=Math.random]
 * @returns {object}
 */
export function drawRandomCard(talent, rng = Math.random) {
    const deck = cardsForTalent(talent);
    const idx = Math.min(deck.length - 1, Math.floor(rng() * deck.length));
    return deck[idx];
}
/**
 * Check whether a character can play a given Extra Action Card in their current Vitality condition.
 * Official rule: dead characters (pv <= -10) can NEVER play cards; incapacitated characters
 * (unconscious/severe/critical) can ONLY play `determinacao`.
 * @param {{cardId: string, condition: {incapacitated: boolean, dead: boolean}}} args
 * @returns {{allowed: boolean, reason: string|null}}
 */
export function canPlayCard({ cardId, condition } = {}) {
    const card = EXTRA_ACTION_CARDS[cardId];
    if (!card) throw new RangeError(`unknown cardId: ${cardId}`);
    if (condition?.dead)
        return {
            allowed: false,
            reason: 'dead',
        };
    if (condition?.incapacitated && !card.allowsIncapacitated) {
        return {
            allowed: false,
            reason: 'incapacitated',
        };
    }
    return {
        allowed: true,
        reason: null,
    };
}
/**
 * Who may see Extra Action Cards in the interface (operator rule: the Narrator never sees the card a
 * player holds). This is an interface seal: the card ids still live in `actor.system.cards`, which any
 * client with read access (the GM included) can inspect through the console or an export.
 *  - `canSeeHand`: hand faces on the sheet / pop-up. Only a non-GM owner.
 *  - `canClaim`: the chat "claim card" button and the automatic pop-up after a roll. Only a non-GM owner.
 *  - `canReveal`: guard of the earned-card pop-up itself (also reachable from macros). A non-GM owner, or
 *    the GM for a character that has no player owner (there is no secret to keep).
 * @param {{isGM?: boolean, isOwner?: boolean, hasPlayerOwner?: boolean}} args
 * @returns {{canSeeHand: boolean, canClaim: boolean, canReveal: boolean}}
 */
export function cardAccess({ isGM = false, isOwner = false, hasPlayerOwner = false } = {}) {
    const playerOwner = !isGM && Boolean(isOwner);
    return {
        canSeeHand: playerOwner,
        canClaim: playerOwner,
        canReveal: playerOwner || (Boolean(isGM) && !hasPlayerOwner),
    };
}
/**
 * View model of a hand of Extra Action Cards for the sheet and the pop-up.
 * When the viewer cannot see the faces, a slot carries only its index and the Talent theme (already public
 * through the card back): never the card id, name or effect.
 * @param {string[]} cardIds                     Ids held in hand (`actor.system.cards`).
 * @param {object} options
 * @param {object} options.config                CONFIG.BRUMAS (extraActionCards, talents, icons, cardBacks, cardFaces).
 * @param {boolean} [options.canSeeHand=false]   See `cardAccess`.
 * @param {number|null} [options.freshIndex=null]  Slot that plays the flip-in animation.
 * @returns {{cards: object[], cardSlots: Array<object|null>}}
 */
export function cardHandView(cardIds, { config, canSeeHand = false, freshIndex = null } = {}) {
    const hand = Array.isArray(cardIds) ? cardIds : [];
    const cards = hand.map((id, index) => {
        const card = EXTRA_ACTION_CARDS[id];
        const talentKey = card?.talent ?? '';
        const slot = {
            index,
            talentKey,
            talentLabel: card ? config.talents[talentKey].label : '',
            talentIcon: card ? config.icons.talents[talentKey] : '',
            backImg: card ? (config.cardBacks?.[talentKey] ?? config.cardBacks?.combat ?? '') : '',
            flip: index === freshIndex,
        };
        if (!canSeeHand) return slot;
        const entry = config.extraActionCards[id];
        return {
            ...slot,
            id,
            name: entry ? entry.label : id,
            effect: entry ? entry.effect : '',
            faceImg: config.cardFaces?.[id] ?? '',
        };
    });
    const cardSlots = Array.from(
        {
            length: CARD_HAND_MAX,
        },
        (_, index) => cards[index] ?? null
    );
    return {
        cards,
        cardSlots,
    };
}
/**
 * Read-only rules catalog: the 25 Extra Action Cards grouped by suit (Talent), in catalog order. Only i18n keys,
 * the Talent icon and the public card face art: no hand, deck, count or drawn state. Everyone may read it, the GM
 * included.
 * @param {object} config  CONFIG.BRUMAS (talents, icons, extraActionCards, cardFaces).
 * @returns {Array<{talentKey: string, label: string, icon: string, cards: Array<{name: string, effect: string, faceImg: string}>}>}
 */
export function buildCardRulesCatalog(config) {
    return TALENT_KEYS.map((talentKey) => ({
        talentKey,
        label: config.talents[talentKey].label,
        icon: config.icons.talents[talentKey],
        cards: Object.values(EXTRA_ACTION_CARDS)
            .filter((card) => card.talent === talentKey)
            .map((card) => ({
                name: config.extraActionCards[card.id].label,
                effect: config.extraActionCards[card.id].effect,
                faceImg: config.cardFaces?.[card.id] ?? '',
            })),
    }));
}
/**
 * View of the Extra Action Cards panel (character sheet Cartas tab and collection pop-up).
 * Operator rule: the GM never sees the hand: not its cards, its size, its empty slots or the pending draws. The GM
 * gets the rules catalog only, so the GM result does not depend on the hand at all.
 * @param {object} args
 * @param {boolean} [args.isGM=false]
 * @param {string[]} [args.handIds=[]]          `actor.system.cards`.
 * @param {object} args.config                  CONFIG.BRUMAS.
 * @param {boolean} [args.canSeeHand=false]     See `cardAccess`.
 * @param {number|null} [args.freshIndex=null]  Slot that plays the flip-in animation.
 * @returns {{rulesOnly: boolean, cards: object[], cardSlots: Array<object|null>, ruleGroups: object[]|null}}
 */
export function cardsPanelView({ isGM = false, handIds = [], config, canSeeHand = false, freshIndex = null } = {}) {
    if (isGM) {
        return { rulesOnly: true, cards: [], cardSlots: [], ruleGroups: buildCardRulesCatalog(config) };
    }
    const { cards, cardSlots } = cardHandView(handIds, { config, canSeeHand, freshIndex });
    return { rulesOnly: false, cards, cardSlots, ruleGroups: null };
}
