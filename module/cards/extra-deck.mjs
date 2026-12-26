/**
 * Native Foundry VTT Cards integration for Brumas RPG:
 *  - 5 separate shuffled Decks (one per Talent / suit: Combate, Movimento, Sobrevivência, Social, Oculto),
 *    each with its 5 official Extra Action Cards shuffled.
 *  - Linked Discard Pile ("Brumas RPG - Descarte de Ações Extras").
 *  - Secrecy invariant: when a player earns a card from a Talent test, the GM draws silently from THAT
 *    Talent's shuffled deck via socket (no dialog, no chat log, no console print) and returns the cardId
 *    exclusively to the requesting player's client.
 */
import { SYSTEM_ID } from '../config.mjs';
import {
    EXTRA_DECK_FLAG_ROLE,
    EXTRA_DECK_TOTAL,
    EXTRA_DISCARD_FLAG_ROLE,
    buildTalentDeckCards,
    cardIdsToKeepDrawn,
    heldCardIdsFromActors,
    isExtraDeckRole,
    pickFallbackCard,
    planTalentDraw,
    planUndraw,
    shuffleOrder,
} from '../rules/deck.mjs';
import { EXTRA_ACTION_CARDS } from '../rules/cards.mjs';
import { TALENT_KEYS, isTalentKey } from '../rules/talents.mjs';
const SOCKET_CHANNEL = 'system.brumas-rpg';
/** Find the world Extra Action Deck document (`Cards`, type "deck") for a specific Talent. */
export function getExtraActionDeck(talent = null) {
    if (talent) {
        return (
            game.cards?.find(
                (stack) =>
                    stack.type === 'deck' &&
                    stack.getFlag?.(SYSTEM_ID, 'role') === EXTRA_DECK_FLAG_ROLE &&
                    stack.getFlag?.(SYSTEM_ID, 'talent') === talent
            ) ?? null
        );
    }
    return (
        game.cards?.find(
            (stack) =>
                stack.type === 'deck' && stack.getFlag?.(SYSTEM_ID, 'role') === EXTRA_DECK_FLAG_ROLE
        ) ?? null
    );
}
/** Return all 5 Talent Extra Action Decks keyed by Talent. */
export function getAllExtraActionDecks() {
    return Object.fromEntries(TALENT_KEYS.map((talent) => [talent, getExtraActionDeck(talent)]));
}
/** Find the world Extra Action Discard Pile document (`Cards`, type "pile"). */
export function getExtraActionDiscard() {
    return (
        game.cards?.find(
            (stack) =>
                stack.type === 'pile' &&
                stack.getFlag?.(SYSTEM_ID, 'role') === EXTRA_DISCARD_FLAG_ROLE
        ) ?? null
    );
}
/** Return live counts across all 5 Talent decks + per-Talent breakdown. */
export function getDeckStatus() {
    const decks = getAllExtraActionDecks();
    const discard = getExtraActionDiscard();
    const byTalent = {};
    let available = 0;
    let total = 0;
    let readyCount = 0;
    for (const talent of TALENT_KEYS) {
        const deck = decks[talent];
        const avail = deck ? (deck.availableCards?.length ?? 0) : 5;
        const size = deck ? (deck.cards?.size ?? 5) : 5;
        if (deck) readyCount += 1;
        available += avail;
        total += size;
        byTalent[talent] = {
            deckId: deck?.id ?? null,
            available: avail,
            total: size,
        };
    }
    return {
        ready: readyCount === TALENT_KEYS.length,
        deckId: decks.combat?.id ?? null,
        discardId: discard?.id ?? null,
        available,
        total: total || EXTRA_DECK_TOTAL,
        discarded: discard ? (discard.cards?.size ?? 0) : 0,
        byTalent,
    };
}
/**
 * Ensure all 5 per-Talent shuffled Decks and the Discard Pile exist in the world `Cards` sidebar.
 * GM-only: players read the synced documents.
 */
export async function ensureExtraActionDecks() {
    if (!game.user?.isGM || !game.cards) {
        return {
            decks: getAllExtraActionDecks(),
            discard: getExtraActionDiscard(),
        };
    }
    const i18n = game.i18n;
    const CardsDoc = foundry.documents.Cards;
    // Remove legacy unified deck (without a `talent` flag) if empty/untouched so only the 5 Talent decks remain.
    const legacyUnified = game.cards.find(
        (stack) =>
            stack.type === 'deck' &&
            stack.getFlag?.(SYSTEM_ID, 'role') === EXTRA_DECK_FLAG_ROLE &&
            !stack.getFlag?.(SYSTEM_ID, 'talent')
    );
    if (legacyUnified) {
        await legacyUnified.delete();
    }
    const decks = {};
    for (const talent of TALENT_KEYS) {
        let deck = getExtraActionDeck(talent);
        if (!deck) {
            const talentLabel = i18n.localize(CONFIG.BRUMAS.talents[talent].label);
            const cardsData = shuffleOrder(
                buildTalentDeckCards(talent, CONFIG.BRUMAS, (key) => i18n.localize(key))
            );
            deck = await CardsDoc.create({
                name: `${i18n.localize('BRUMAS.Deck.worldName')} - ${talentLabel}`,
                type: 'deck',
                img:
                    CONFIG.BRUMAS.cardBacks?.[talent] ??
                    'systems/brumas-rpg/assets/cards/back-combat.jpg',
                description: i18n.localize('BRUMAS.Deck.worldDescription'),
                cards: cardsData,
                // Players never read the deck: they draw through the GM socket (see requestDrawFromWorldDeck).
                ownership: {
                    default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE,
                },
                flags: {
                    [SYSTEM_ID]: {
                        role: EXTRA_DECK_FLAG_ROLE,
                        talent,
                    },
                },
            });
            if (deck?.shuffle) {
                await deck.shuffle({
                    chatNotification: false,
                });
            }
        }
        decks[talent] = deck;
    }
    let discard = getExtraActionDiscard();
    if (!discard) {
        discard = await CardsDoc.create({
            name: i18n.localize('BRUMAS.Deck.discardName'),
            type: 'pile',
            img:
                CONFIG.BRUMAS.cardBacks?.occult ??
                'systems/brumas-rpg/assets/cards/back-occult.jpg',
            description: i18n.localize('BRUMAS.Deck.discardDescription'),
            cards: [],
            ownership: {
                default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE,
            },
            flags: {
                [SYSTEM_ID]: {
                    role: EXTRA_DISCARD_FLAG_ROLE,
                },
            },
        });
    }
    return {
        decks,
        discard,
    };
}
/**
 * GM-only and idempotent (runs on every ready). Decks and the discard pile created by earlier versions defaulted to
 * OBSERVER, so players could open them and read the cards. Their default ownership is set to NONE.
 * @returns {Promise<number>}  how many documents were changed
 */
export async function migrateExtraDeckOwnership() {
    if (!game.user?.isGM || !game.cards) return 0;
    const NONE = CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE;
    let changed = 0;
    for (const stack of game.cards) {
        if (!isExtraDeckRole(stack.getFlag?.(SYSTEM_ID, 'role'))) continue;
        if (stack.ownership?.default === NONE) continue;
        await stack.update({
            'ownership.default': NONE,
        });
        changed += 1;
    }
    return changed;
}

/** Plain view of a deck's cards for the pure draw helpers (rules/deck.mjs). */
function deckCardView(deck) {
    return (deck?.cards?.contents ?? []).map((card) => ({
        id: card.id,
        cardId: card.getFlag?.(SYSTEM_ID, 'cardId') ?? null,
        sort: card.sort ?? 0,
        drawn: Boolean(card.drawn),
    }));
}

/**
 * After a recall every deck card is undrawn, but a card a character still holds is not in the deck. Mark those
 * again, so the same card can never be drawn twice.
 * @param {Cards} deck
 */
async function restoreHeldDrawn(deck) {
    const heldCardIds = heldCardIdsFromActors(game.actors?.contents ?? []);
    const ids = cardIdsToKeepDrawn({ cards: deckCardView(deck), heldCardIds });
    if (ids.length > 0) {
        await deck.updateEmbeddedDocuments(
            'Card',
            ids.map((id) => ({ _id: id, drawn: true }))
        );
    }
}

/**
 * GM-side silent draw from the top of the specific Talent's shuffled Deck: the lowest `sort` among the undrawn
 * cards of that Talent. Recalls & reshuffles THAT Talent's deck when it runs empty (cards held in hand stay drawn).
 * Never logs or reveals the card name to the GM. Returns null for an invalid Talent or when no card is left.
 * @param {string} talent
 * @returns {Promise<{ cardId: string, talent: string, reshuffled: boolean, fromDeck: true }|null>}
 */
export async function drawTopCardSilentGM(talent) {
    if (!game.user?.isGM || !isTalentKey(talent)) return null;
    const { decks, discard } = await ensureExtraActionDecks();
    const deck = decks[talent];
    if (!deck) return null;
    let reshuffled = false;
    let top = planTalentDraw({ cards: deckCardView(deck), talent });
    if (!top) {
        if (discard) {
            const toRemove = discard.cards
                .filter((c) => c.getFlag?.(SYSTEM_ID, 'talent') === talent)
                .map((c) => c.id);
            if (toRemove.length > 0) {
                await discard.deleteEmbeddedDocuments('Card', toRemove);
            }
        }
        await deck.recall({
            chatNotification: false,
        });
        await restoreHeldDrawn(deck);
        await deck.shuffle({
            chatNotification: false,
        });
        reshuffled = true;
        top = planTalentDraw({ cards: deckCardView(deck), talent });
    }
    // planTalentDraw only returns an undrawn card of this Talent, so the card is checked before it is marked drawn.
    if (!top) return null;
    await deck.updateEmbeddedDocuments('Card', [
        {
            _id: top.id,
            drawn: true,
        },
    ]);
    return {
        cardId: top.cardId,
        talent,
        reshuffled,
        fromDeck: true,
    };
}

/**
 * GM-side: put a card that was drawn from its Talent deck (and then not kept) back into that deck, at a random
 * slot, so the next draw is fair. Refused while a character holds the card, so this path cannot duplicate a card.
 * @param {string} cardId
 * @returns {Promise<boolean>}  true when the card went back
 */
export async function returnDrawnToDeck(cardId) {
    if (!game.user?.isGM || !EXTRA_ACTION_CARDS[cardId]) return false;
    const deck = getExtraActionDeck(EXTRA_ACTION_CARDS[cardId].talent);
    if (!deck) return false;
    if (heldCardIdsFromActors(game.actors?.contents ?? []).includes(cardId)) return false;
    const plan = planUndraw({ cards: deckCardView(deck), cardId });
    if (!plan) return false;
    await deck.updateEmbeddedDocuments(
        'Card',
        plan.sortUpdates.map((update) => ({
            _id: update.id,
            sort: update.sort,
            ...(update.id === plan.id ? { drawn: false } : {}),
        }))
    );
    return true;
}

/**
 * Move a played or discarded card into the Discard Pile (GM-side).
 * If called by a player, emits a silent socket request so the active GM updates the pile.
 * @param {string} cardId
 */
export async function returnCardToDiscard(cardId) {
    if (!cardId || !EXTRA_ACTION_CARDS[cardId]) return;
    if (!game.user?.isGM) {
        game.socket?.emit(SOCKET_CHANNEL, {
            type: 'deckReturnDiscard',
            cardId,
        });
        return;
    }
    const talent = EXTRA_ACTION_CARDS[cardId].talent;
    const { decks, discard } = await ensureExtraActionDecks();
    const deck = decks[talent];
    if (!deck || !discard) return;
    const existing = discard.cards.find((c) => c.getFlag?.(SYSTEM_ID, 'cardId') === cardId);
    if (existing) return;
    const source = deck.cards.find((c) => c.getFlag?.(SYSTEM_ID, 'cardId') === cardId);
    if (!source) return;
    const copy = source.toObject();
    delete copy._id;
    copy.drawn = false;
    await discard.createEmbeddedDocuments('Card', [copy]);
}
/**
 * No GM can answer (none active, or the request timed out): a card of THAT Talent, preferring one no character
 * holds. Not from the deck, so the result is marked `fromDeck: false` and is never sent back to the deck.
 * @param {string} talent
 */
function fallbackDraw(talent) {
    const heldCardIds = heldCardIdsFromActors(game.actors?.contents ?? []);
    const picked = pickFallbackCard({ talent, heldCardIds });
    return {
        cardId: picked.id,
        talent,
        reshuffled: false,
        fromDeck: false,
    };
}

/**
 * Draw one card from the specific Talent's shuffled world deck for the current user.
 * An invalid Talent draws nothing and warns. A player asks the active GM over the socket.
 * @param {string} talent
 * @returns {Promise<{ cardId: string, talent: string, reshuffled: boolean, fromDeck: boolean }|null>}
 */
export async function requestDrawFromWorldDeck(talent) {
    if (!isTalentKey(talent)) {
        ui.notifications.warn(game.i18n.localize('BRUMAS.Error.invalidCardTalent'));
        return null;
    }
    if (game.user?.isGM) {
        return drawTopCardSilentGM(talent);
    }
    const activeGM = game.users?.find((u) => u.isGM && u.active);
    if (!activeGM || !game.socket) {
        return fallbackDraw(talent);
    }
    const requestId = foundry.utils.randomID();
    return new Promise((resolve) => {
        const timer = window.setTimeout(() => {
            game.socket.off(SOCKET_CHANNEL, onMessage);
            resolve(fallbackDraw(talent));
        }, 4000);
        const onMessage = (payload) => {
            if (
                payload?.type !== 'deckDrawResult' ||
                payload.requestId !== requestId ||
                payload.targetUserId !== game.user.id
            ) {
                return;
            }
            window.clearTimeout(timer);
            game.socket.off(SOCKET_CHANNEL, onMessage);
            resolve(payload.result ?? null);
        };
        game.socket.on(SOCKET_CHANNEL, onMessage);
        game.socket.emit(SOCKET_CHANNEL, {
            type: 'deckDrawRequest',
            requestId,
            requesterUserId: game.user.id,
            talent,
        });
    });
}
