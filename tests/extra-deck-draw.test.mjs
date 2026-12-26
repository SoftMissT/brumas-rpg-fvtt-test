// Extra Action Card draws: suit invariant (a card earned from Talent X comes only from Talent X's deck),
// shuffled top card, held cards that stay drawn after a recall, fallback draw and un-draw on "decide later".
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRUMAS } from '../module/config.mjs';
import {
    EXTRA_ACTION_CARDS,
    TALENT_KEYS,
    buildTalentDeckCards,
    cardIdsToKeepDrawn,
    cardsForTalent,
    heldCardIdsFromActors,
    isExtraDeckRole,
    pickFallbackCard,
    planTalentDraw,
    planUndraw,
    shuffleOrder,
    talentOfCard,
} from '../module/rules/index.mjs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(ROOT, file), 'utf8');

function lcg(seed) {
    let state = seed >>> 0;
    return () => {
        state = (state * 1664525 + 1013904223) >>> 0;
        return state / 4294967296;
    };
}
/** Plain view of one Talent deck, shaped like the Foundry Card documents (id, cardId, sort, drawn). */
function deckView(talent, rng = Math.random) {
    const payloads = buildTalentDeckCards(talent, BRUMAS, (key) => key);
    const order = shuffleOrder(
        payloads.map((_, index) => index),
        rng
    );
    return payloads.map((payload, index) => ({
        id: `${talent}-${index}`,
        cardId: payload.flags['brumas-rpg'].cardId,
        sort: order[index],
        drawn: false,
    }));
}
test('planTalentDraw picks the first card in SHUFFLED order (lowest sort), not the first card in the collection', () => {
    const cards = [
        {
            id: 'a',
            cardId: 'reflexo',
            sort: 300,
            drawn: false,
        },
        {
            id: 'b',
            cardId: 'desestabilizar',
            sort: 100,
            drawn: false,
        },
        {
            id: 'c',
            cardId: 'adrenalina',
            sort: 200,
            drawn: false,
        },
    ];
    const first = planTalentDraw({
        cards,
        talent: 'combat',
    });
    assert.deepEqual(first, {
        id: 'b',
        cardId: 'desestabilizar',
    });
    // The input order is untouched.
    assert.equal(cards[0].id, 'a');
});
test('planTalentDraw never returns a card of another suit, even when that card comes first in shuffled order', () => {
    const cards = [
        {
            id: 'move',
            cardId: 'agilidade',
            sort: 0,
            drawn: false,
        },
        {
            id: 'combat',
            cardId: 'reflexo',
            sort: 5,
            drawn: false,
        },
    ];
    assert.deepEqual(
        planTalentDraw({
            cards,
            talent: 'combat',
        }),
        {
            id: 'combat',
            cardId: 'reflexo',
        }
    );
    assert.deepEqual(
        planTalentDraw({
            cards,
            talent: 'movement',
        }),
        {
            id: 'move',
            cardId: 'agilidade',
        }
    );
});
test('planTalentDraw skips drawn cards and returns null when the suit has none left or the Talent is invalid', () => {
    const cards = [
        {
            id: 'x',
            cardId: 'reflexo',
            sort: 0,
            drawn: true,
        },
        {
            id: 'y',
            cardId: 'adrenalina',
            sort: 1,
            drawn: false,
        },
    ];
    assert.equal(
        planTalentDraw({
            cards,
            talent: 'combat',
        }).id,
        'y'
    );
    assert.equal(
        planTalentDraw({
            cards: [cards[0]],
            talent: 'combat',
        }),
        null
    );
    assert.equal(
        planTalentDraw({
            cards,
            talent: 'nope',
        }),
        null
    );
    assert.equal(
        planTalentDraw({
            cards,
            talent: undefined,
        }),
        null
    );
    assert.equal(
        planTalentDraw({
            cards,
            talent: 'combat;drop',
        }),
        null
    );
});
test('every suit: a draw from its shuffled deck always yields a card of the requested Talent, until the deck is empty', () => {
    const rng = lcg(20261226);
    for (const talent of TALENT_KEYS) {
        for (let round = 0; round < 50; round++) {
            const cards = deckView(talent, rng);
            for (let i = 0; i < cardsForTalent(talent).length; i++) {
                const pick = planTalentDraw({
                    cards,
                    talent,
                });
                assert.ok(pick, `${talent} draw ${i}`);
                assert.equal(talentOfCard(pick.cardId), talent);
                cards.find((card) => card.id === pick.id).drawn = true;
            }
            assert.equal(
                planTalentDraw({
                    cards,
                    talent,
                }),
                null
            );
        }
    }
});
test('pickFallbackCard is suit-correct for every Talent and avoids cards held in hand when possible', () => {
    const rng = lcg(7);
    for (const talent of TALENT_KEYS) {
        const held = cardsForTalent(talent)
            .slice(0, 3)
            .map((card) => card.id);
        for (let i = 0; i < 200; i++) {
            const card = pickFallbackCard({
                talent,
                heldCardIds: held,
                rng,
            });
            assert.equal(card.talent, talent);
            assert.ok(!held.includes(card.id), `${talent} avoided held ${card.id}`);
        }
        // Everything of the suit held: still suit-correct (the only option left).
        const all = cardsForTalent(talent).map((card) => card.id);
        assert.equal(
            pickFallbackCard({
                talent,
                heldCardIds: all,
                rng,
            }).talent,
            talent
        );
    }
    assert.throws(
        () =>
            pickFallbackCard({
                talent: 'unknown',
            }),
        RangeError
    );
});
test('heldCardIdsFromActors reads only character hands and ignores unknown ids and duplicates', () => {
    const held = heldCardIdsFromActors([
        {
            type: 'character',
            system: {
                cards: ['reflexo', 'sorte'],
            },
        },
        {
            type: 'character',
            system: {
                cards: ['reflexo', 'cartaFalsa'],
            },
        },
        {
            type: 'npc',
            system: {
                cards: ['agilidade'],
            },
        },
        null,
    ]);
    assert.deepEqual(held.sort(), ['reflexo', 'sorte']);
});
test('cardIdsToKeepDrawn marks again only the undrawn deck cards that a character still holds', () => {
    const cards = [
        {
            id: 'd1',
            cardId: 'reflexo',
            drawn: false,
        },
        {
            id: 'd2',
            cardId: 'adrenalina',
            drawn: false,
        },
        {
            id: 'd3',
            cardId: 'sorte',
            drawn: true,
        },
    ];
    assert.deepEqual(
        cardIdsToKeepDrawn({
            cards,
            heldCardIds: ['reflexo', 'sorte'],
        }),
        ['d1']
    );
    assert.deepEqual(
        cardIdsToKeepDrawn({
            cards,
            heldCardIds: [],
        }),
        []
    );
});
test('planUndraw restores exactly the drawn card and gives every undrawn card a distinct, ordered sort', () => {
    const cards = [
        {
            id: 'a',
            cardId: 'reflexo',
            sort: 0,
            drawn: true,
        },
        {
            id: 'b',
            cardId: 'adrenalina',
            sort: 1,
            drawn: false,
        },
        {
            id: 'c',
            cardId: 'danoConcentrado',
            sort: 2,
            drawn: false,
        },
    ];
    const plan = planUndraw({
        cards,
        cardId: 'reflexo',
        rng: () => 0,
    });
    assert.equal(plan.id, 'a');
    // rng 0 puts it on top of the undrawn cards.
    assert.deepEqual(plan.sortUpdates, [
        {
            id: 'a',
            sort: 0,
        },
        {
            id: 'b',
            sort: 1,
        },
        {
            id: 'c',
            sort: 2,
        },
    ]);
    const last = planUndraw({
        cards,
        cardId: 'reflexo',
        rng: () => 0.999,
    });
    assert.equal(last.sortUpdates.at(-1).id, 'a');
    assert.equal(new Set(last.sortUpdates.map((u) => u.sort)).size, 3);
    // A card that is not drawn (or not in the deck) cannot be restored.
    assert.equal(
        planUndraw({
            cards,
            cardId: 'sorte',
            rng: () => 0,
        }),
        null
    );
    assert.equal(
        planUndraw({
            cards: [cards[1]],
            cardId: 'adrenalina',
            rng: () => 0,
        }),
        null
    );
});
test('simulation: a card held in hand is never drawn again while held, across recalls and un-draws', () => {
    const rng = lcg(424242);
    for (const talent of TALENT_KEYS) {
        let cards = deckView(talent, rng);
        const characterHands = [
            {
                type: 'character',
                system: {
                    cards: [],
                },
            },
        ];
        for (let round = 0; round < 400; round++) {
            const held = heldCardIdsFromActors(characterHands);
            const pick = planTalentDraw({
                cards,
                talent,
            });
            if (!pick) {
                // Deck empty: recall (held cards stay drawn), then shuffle again.
                cards = cards.map((card) => ({
                    ...card,
                    drawn: false,
                }));
                const keep = new Set(
                    cardIdsToKeepDrawn({
                        cards,
                        heldCardIds: held,
                    })
                );
                cards = cards.map((card) => ({
                    ...card,
                    drawn: keep.has(card.id),
                }));
                continue;
            }
            assert.ok(
                !held.includes(pick.cardId),
                `${talent}: ${pick.cardId} was held and got drawn again`
            );
            cards = cards.map((card) =>
                card.id === pick.id
                    ? {
                          ...card,
                          drawn: true,
                      }
                    : card
            );
            const hand = characterHands[0].system.cards;
            const action = round % 3;
            if (action === 0 && hand.length < 3) {
                // Kept in hand.
                hand.push(pick.cardId);
            } else if (action === 1) {
                // Closed with X: un-draw at a random slot.
                const plan = planUndraw({
                    cards,
                    cardId: pick.cardId,
                    rng,
                });
                cards = cards.map((card) => {
                    const update = plan.sortUpdates.find((u) => u.id === card.id);
                    const restored =
                        card.id === plan.id
                            ? {
                                  drawn: false,
                              }
                            : {};
                    return update
                        ? {
                              ...card,
                              ...restored,
                              sort: update.sort,
                          }
                        : card;
                });
            }
            // action 2: discarded (card stays drawn in the deck, copy goes to the discard pile).
            if (hand.length >= 3) hand.splice(0, 1);
        }
    }
});
test('helpers recognise the two system roles and map cards to their suit', () => {
    assert.equal(isExtraDeckRole('extra-deck'), true);
    assert.equal(isExtraDeckRole('extra-discard'), true);
    assert.equal(isExtraDeckRole('other'), false);
    assert.equal(isExtraDeckRole(undefined), false);
    assert.equal(talentOfCard('determinacao'), 'occult');
    assert.equal(talentOfCard('inexistente'), null);
    assert.equal(Object.keys(EXTRA_ACTION_CARDS).length, 25);
});
test('wiring guard: no draw path falls back silently to the combat suit or opens an arbitrary deck', () => {
    const extraDeck = read('module/cards/extra-deck.mjs');
    const deckWidget = read('module/fx/tabletop-deck.mjs');
    const fx = read('module/fx/tabletop-fx.mjs');
    const hub = read('module/sheets/grimorio-hub-sheet.mjs');
    assert.doesNotMatch(extraDeck, /talent\s*=\s*'combat'/);
    assert.doesNotMatch(extraDeck, /\?\s*talent\s*:\s*'combat'/);
    assert.doesNotMatch(
        extraDeck,
        /drawRandomCard\(/,
        'the fallback must go through pickFallbackCard'
    );
    assert.doesNotMatch(fx, /drawRandomCard\(/);
    assert.doesNotMatch(deckWidget, /getExtraActionDeck\(\)\?\.sheet/);
    assert.doesNotMatch(hub, /getExtraActionDeck\(\)\?\.sheet/);
    // Operator rule (2026-12-26): the GM never opens a deck sheet. The opener and the GM buttons are gone.
    assert.doesNotMatch(deckWidget, /openExtraActionDeckSheet/);
    assert.doesNotMatch(hub, /openExtraActionDeckSheet/);
});
test('wiring guard: decks and discard are created with no default ownership, and a GM migration fixes old ones', () => {
    const extraDeck = read('module/cards/extra-deck.mjs');
    const entry = read('module/brumas.mjs');
    assert.match(
        extraDeck,
        /ownership:\s*\{\s*default:\s*CONST\.DOCUMENT_OWNERSHIP_LEVELS\.NONE,?\s*\}/
    );
    assert.doesNotMatch(extraDeck, /DOCUMENT_OWNERSHIP_LEVELS\.OBSERVER/);
    assert.match(extraDeck, /export async function migrateExtraDeckOwnership/);
    assert.match(entry, /migrateExtraDeckOwnership/);
});
test('wiring guard: closing the earned-card pop-up keeps the pending draw and sends the card back to its deck', () => {
    const fx = read('module/fx/tabletop-fx.mjs');
    assert.match(fx, /deckUndraw/);
    assert.match(fx, /returnDrawnToDeck/);
    assert.match(fx, /if \(!choice\)/);
    assert.match(fx, /if \(!isTalentKey\(talent\)\)/);
});
