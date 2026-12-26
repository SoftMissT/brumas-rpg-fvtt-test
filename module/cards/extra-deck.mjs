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
    shuffleOrder,
} from '../rules/deck.mjs';
import { EXTRA_ACTION_CARDS, drawRandomCard } from '../rules/cards.mjs';
import { TALENT_KEYS } from '../rules/talents.mjs';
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
                ownership: {
                    default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER,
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
                default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER,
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
 * GM-side silent draw from the top of the specific Talent's shuffled Deck.
 * Automatically recalls & reshuffles THAT Talent's deck when it runs empty.
 * Never logs or reveals the card name to the GM.
 * @param {string} talent
 * @returns {Promise<{ cardId: string, talent: string, reshuffled: boolean }|null>}
 */
export async function drawTopCardSilentGM(talent = 'combat') {
    if (!game.user?.isGM) return null;
    const resolvedTalent = TALENT_KEYS.includes(talent) ? talent : 'combat';
    const { decks, discard } = await ensureExtraActionDecks();
    const deck = decks[resolvedTalent];
    if (!deck) return null;
    let reshuffled = false;
    let available = deck.availableCards ?? [];
    if (available.length === 0) {
        if (discard) {
            const toRemove = discard.cards
                .filter((c) => c.getFlag?.(SYSTEM_ID, 'talent') === resolvedTalent)
                .map((c) => c.id);
            if (toRemove.length > 0) {
                await discard.deleteEmbeddedDocuments('Card', toRemove);
            }
        }
        await deck.recall({
            chatNotification: false,
        });
        await deck.shuffle({
            chatNotification: false,
        });
        reshuffled = true;
        available = deck.availableCards ?? [];
    }
    if (available.length === 0) return null;
    const top = available[0];
    const cardId = top.getFlag?.(SYSTEM_ID, 'cardId');
    await deck.updateEmbeddedDocuments('Card', [
        {
            _id: top.id,
            drawn: true,
        },
    ]);
    if (!cardId || !EXTRA_ACTION_CARDS[cardId]) return null;
    return {
        cardId,
        talent: resolvedTalent,
        reshuffled,
    };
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
/** GM helper: shuffle all 5 Talent decks without leaking card order. */
export async function shuffleWorldDeck() {
    if (!game.user?.isGM) return;
    const { decks } = await ensureExtraActionDecks();
    for (const talent of TALENT_KEYS) {
        if (decks[talent]) {
            await decks[talent].shuffle({
                chatNotification: false,
            });
        }
    }
    ui.notifications.info(game.i18n.localize('BRUMAS.Deck.shuffledNotice'));
}
/** GM helper: recall all drawn/discarded cards back into their 5 Talent decks and reshuffle. */
export async function recallWorldDeck() {
    if (!game.user?.isGM) return;
    const { decks, discard } = await ensureExtraActionDecks();
    if (discard && discard.cards.size > 0) {
        await discard.deleteEmbeddedDocuments(
            'Card',
            discard.cards.map((c) => c.id)
        );
    }
    for (const talent of TALENT_KEYS) {
        if (decks[talent]) {
            await decks[talent].recall({
                chatNotification: false,
            });
            await decks[talent].shuffle({
                chatNotification: false,
            });
        }
    }
    ui.notifications.info(game.i18n.localize('BRUMAS.Deck.recalledNotice'));
}
/**
 * Draw one card from the specific Talent's shuffled world deck for the current user.
 * @param {string} talent
 * @returns {Promise<{ cardId: string, talent: string, reshuffled: boolean }|null>}
 */
export async function requestDrawFromWorldDeck(talent = 'combat') {
    const resolvedTalent = TALENT_KEYS.includes(talent) ? talent : 'combat';
    if (game.user?.isGM) {
        return drawTopCardSilentGM(resolvedTalent);
    }
    const activeGM = game.users?.find((u) => u.isGM && u.active);
    if (!activeGM || !game.socket) {
        const picked = drawRandomCard(resolvedTalent);
        return {
            cardId: picked.id,
            talent: resolvedTalent,
            reshuffled: false,
        };
    }
    const requestId = foundry.utils.randomID();
    return new Promise((resolve) => {
        const timer = window.setTimeout(() => {
            game.socket.off(SOCKET_CHANNEL, onMessage);
            const picked = drawRandomCard(resolvedTalent);
            resolve({
                cardId: picked.id,
                talent: resolvedTalent,
                reshuffled: false,
            });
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
            talent: resolvedTalent,
        });
    });
}
