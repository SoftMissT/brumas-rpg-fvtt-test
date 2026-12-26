/**
 * Pure deck helpers for the 5 per-Talent shuffled Extra Action Decks (no Foundry globals).
 */
import { EXTRA_ACTION_CARDS, cardsForTalent } from './cards.mjs';
import { TALENT_KEYS } from './talents.mjs';
export const EXTRA_DECK_FLAG_ROLE = 'extra-deck';
export const EXTRA_DISCARD_FLAG_ROLE = 'extra-discard';
export const EXTRA_DECK_TOTAL = Object.keys(EXTRA_ACTION_CARDS).length;
/**
 * Deterministic Fisher-Yates shuffle returning a new array.
 * @template T
 * @param {readonly T[]} items
 * @param {() => number} [rng=Math.random]
 * @returns {T[]}
 */
export function shuffleOrder(items, rng = Math.random) {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

function buildCardPayload(card, index, config, localize) {
    const meta = config?.extraActionCards?.[card.id] ?? {};
    const name = meta.label ? localize(meta.label) : card.id;
    const effect = meta.effect ? localize(meta.effect) : '';
    const talentLabel = config?.talents?.[card.talent]?.label
        ? localize(config.talents[card.talent].label)
        : card.talent;
    const backImg =
        config?.cardBacks?.[card.talent] ??
        config?.cardBacks?.combat ??
        'systems/brumas-rpg/assets/cards/back-combat.jpg';
    const faceImg = config?.icons?.talents?.[card.talent] ?? backImg;
    return {
        name,
        type: 'base',
        description: effect,
        suit: talentLabel,
        value: index + 1,
        sort: (index + 1) * 100,
        face: null,
        drawn: false,
        back: {
            name: talentLabel,
            text: '',
            img: backImg,
        },
        faces: [
            {
                name,
                text: effect,
                img: faceImg,
            },
        ],
        flags: {
            'brumas-rpg': {
                cardId: card.id,
                talent: card.talent,
            },
        },
    };
}
/**
 * Build the 5 Foundry `Card` data payloads for a single Talent's Extra Action Deck.
 * @param {string} talent
 * @param {object} config
 * @param {(key: string) => string} localize
 */
export function buildTalentDeckCards(talent, config, localize = (k) => k) {
    return cardsForTalent(talent).map((card, index) =>
        buildCardPayload(card, index, config, localize)
    );
}
/**
 * Build all 25 Foundry `Card` data payloads grouped across the 5 Talent decks.
 * @param {object} config
 * @param {(key: string) => string} localize
 */
export function buildExtraActionDeckCards(config, localize = (k) => k) {
    return TALENT_KEYS.flatMap((talent) => buildTalentDeckCards(talent, config, localize));
}
/**
 * Decide which card is drawn next from a deck, recalling & reshuffling discard when empty.
 * @param {{ availableIds: readonly string[], discardIds?: readonly string[], rng?: () => number }} params
 * @returns {{ cardId: string|null, reshuffled: boolean, nextAvailable: string[], nextDiscard: string[] }}
 */
export function planDeckDraw({ availableIds = [], discardIds = [], rng = Math.random } = {}) {
    let pool = [...availableIds];
    let discard = [...discardIds];
    let reshuffled = false;
    if (pool.length === 0 && discard.length > 0) {
        pool = shuffleOrder(discard, rng);
        discard = [];
        reshuffled = true;
    }
    if (pool.length === 0) {
        return {
            cardId: null,
            reshuffled,
            nextAvailable: [],
            nextDiscard: discard,
        };
    }
    const [cardId, ...nextAvailable] = pool;
    return {
        cardId,
        reshuffled,
        nextAvailable,
        nextDiscard: discard,
    };
}
