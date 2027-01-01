/**
 * Pure deck helpers for the 5 per-Talent shuffled Extra Action Decks (no Foundry globals).
 */
import { EXTRA_ACTION_CARDS, cardsForTalent } from './cards.mjs';
import { TALENT_KEYS, isTalentKey } from './talents.mjs';
export const EXTRA_DECK_FLAG_ROLE = 'extra-deck';
export const EXTRA_DISCARD_FLAG_ROLE = 'extra-discard';
export const EXTRA_DECK_TOTAL = Object.keys(EXTRA_ACTION_CARDS).length;

/** Whether a `brumas-rpg` role flag marks one of the Extra Action Deck or Discard Pile documents. */
export function isExtraDeckRole(role) {
    return role === EXTRA_DECK_FLAG_ROLE || role === EXTRA_DISCARD_FLAG_ROLE;
}

/** Talent (suit) of an Extra Action Card id, or null for an unknown id. */
export function talentOfCard(cardId) {
    return EXTRA_ACTION_CARDS[cardId]?.talent ?? null;
}

/** Foundry `sortShuffled` order (ascending `sort`), ties broken by id so the result is deterministic. */
function compareShuffled(a, b) {
    return (a.sort ?? 0) - (b.sort ?? 0) || String(a.id).localeCompare(String(b.id));
}

/**
 * Next card to draw from one Talent's deck: the undrawn card of THAT Talent that comes first in the shuffled order.
 * Cards of another Talent and cards already drawn are never chosen. (Foundry's `availableCards` is in collection
 * order, not shuffled order, so the top must be picked by `sort`.)
 * @param {{ cards: Array<{id: string, cardId: string, sort: number, drawn: boolean}>, talent: string }} args
 * @returns {{ id: string, cardId: string }|null}  null when the Talent is invalid or has no undrawn card.
 */
export function planTalentDraw({ cards = [], talent } = {}) {
    if (!isTalentKey(talent)) return null;
    const pool = cards.filter((card) => !card.drawn && talentOfCard(card.cardId) === talent);
    if (pool.length === 0) return null;
    pool.sort(compareShuffled);
    return { id: pool[0].id, cardId: pool[0].cardId };
}

/**
 * Card ids that at least one character holds in hand (`actor.system.cards`). Held cards must stay drawn.
 * @param {Iterable<{type?: string, system?: {cards?: string[]}}>} actors
 * @returns {string[]}  unique, known card ids
 */
export function heldCardIdsFromActors(actors = []) {
    const held = new Set();
    for (const actor of actors) {
        if (actor?.type !== 'character') continue;
        for (const id of actor.system?.cards ?? []) {
            if (EXTRA_ACTION_CARDS[id]) held.add(id);
        }
    }
    return [...held];
}

/**
 * Deck cards that must be drawn again after a recall, because a character still holds their card.
 * @param {{ cards: Array<{id: string, cardId: string, drawn: boolean}>, heldCardIds: string[] }} args
 * @returns {string[]}  deck card ids to mark as drawn
 */
export function cardIdsToKeepDrawn({ cards = [], heldCardIds = [] } = {}) {
    const held = new Set(heldCardIds);
    return cards.filter((card) => held.has(card.cardId) && !card.drawn).map((card) => card.id);
}

/**
 * Fallback draw used when no GM can answer (no active GM, or the request timed out). Picks a card of THAT Talent,
 * preferring one that no character holds. It never returns a card of another Talent.
 * @param {{ talent: string, heldCardIds?: string[], rng?: () => number }} args
 * @returns {object}  Extra Action Card definition (from EXTRA_ACTION_CARDS)
 * @throws {RangeError} for an unknown Talent
 */
export function pickFallbackCard({ talent, heldCardIds = [], rng = Math.random } = {}) {
    const suit = cardsForTalent(talent);
    const held = new Set(heldCardIds);
    const free = suit.filter((card) => !held.has(card.id));
    const pool = free.length > 0 ? free : suit;
    const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
    return pool[idx];
}

/**
 * Where an un-drawn card goes back ("decide later" in the pop-up): a random slot among the undrawn cards, so the
 * next draw is not forced to be the same card. The returned `sortUpdates` cover every undrawn card plus the restored one.
 * @param {{ cards: Array<{id: string, cardId: string, sort: number, drawn: boolean}>, cardId: string, rng?: () => number }} args
 * @returns {{ id: string, sortUpdates: Array<{id: string, sort: number}> }|null}  null when no drawn card matches
 */
export function planUndraw({ cards = [], cardId, rng = Math.random } = {}) {
    const target = cards.find((card) => card.cardId === cardId && card.drawn);
    if (!target) return null;
    const available = cards
        .filter((card) => !card.drawn && card.id !== target.id)
        .sort(compareShuffled);
    const slot = Math.min(available.length, Math.floor(rng() * (available.length + 1)));
    const order = [...available.slice(0, slot), target, ...available.slice(slot)];
    return {
        id: target.id,
        sortUpdates: order.map((card, index) => ({ id: card.id, sort: index })),
    };
}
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
    const faceImg =
        config?.cardFaces?.[card.id] ??
        config?.icons?.talents?.[card.talent] ??
        backImg;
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
