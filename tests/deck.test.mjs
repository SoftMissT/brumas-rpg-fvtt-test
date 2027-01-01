// Unified 25-card shuffled Extra Action Deck & Discard Pile tests (pure + static wiring).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { BRUMAS } from '../module/config.mjs';
import {
    EXTRA_ACTION_CARDS,
    EXTRA_DECK_TOTAL,
    TALENT_KEYS,
    buildExtraActionDeckCards,
    buildTalentDeckCards,
    planDeckDraw,
    shuffleOrder,
} from '../module/rules/index.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(ROOT, file), 'utf8');

test('buildTalentDeckCards builds 5 decks of 5 cards each, matching every Talent suit', () => {
    for (const talent of TALENT_KEYS) {
        const suitCards = buildTalentDeckCards(talent, BRUMAS, (k) => k);
        assert.equal(suitCards.length, 5, `${talent} has 5 cards`);
        for (const card of suitCards) {
            assert.equal(card.flags['brumas-rpg'].talent, talent);
            assert.equal(card.back.img, BRUMAS.cardBacks[talent]);
        }
    }
    const cards = buildExtraActionDeckCards(BRUMAS, (k) => k);
    assert.equal(cards.length, 25);
    assert.equal(EXTRA_DECK_TOTAL, 25);
    const ids = new Set(cards.map((c) => c.flags['brumas-rpg'].cardId));
    assert.equal(ids.size, 25);
    for (const card of cards) {
        const id = card.flags['brumas-rpg'].cardId;
        assert.ok(EXTRA_ACTION_CARDS[id], `known card ${id}`);
        assert.equal(card.flags['brumas-rpg'].talent, EXTRA_ACTION_CARDS[id].talent);
        assert.equal(card.drawn, false);
        assert.ok(card.back.img.includes('assets/cards/back-'));
        assert.equal(card.faces.length, 1);
        assert.equal(card.faces[0].img, BRUMAS.cardFaces[id]);
    }
});

test('shuffleOrder preserves every card without duplicates and changes order', () => {
    const input = Object.keys(EXTRA_ACTION_CARDS);
    let seed = 42;
    const rng = () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
    };
    const shuffled = shuffleOrder(input, rng);
    assert.equal(shuffled.length, input.length);
    assert.deepEqual([...shuffled].sort(), [...input].sort());
    assert.notDeepEqual(shuffled, input);
});

test('planDeckDraw draws top card and auto-reshuffles discard when empty', () => {
    const first = planDeckDraw({ availableIds: ['a', 'b'], discardIds: ['c'] });
    assert.equal(first.cardId, 'a');
    assert.equal(first.reshuffled, false);
    assert.deepEqual(first.nextAvailable, ['b']);
    assert.deepEqual(first.nextDiscard, ['c']);

    const recycled = planDeckDraw({ availableIds: [], discardIds: ['c', 'd'], rng: () => 0 });
    assert.equal(recycled.reshuffled, true);
    assert.ok(['c', 'd'].includes(recycled.cardId));
    assert.equal(recycled.nextAvailable.length, 1);
    assert.deepEqual(recycled.nextDiscard, []);

    const empty = planDeckDraw({ availableIds: [], discardIds: [] });
    assert.equal(empty.cardId, null);
});

test('deck wiring: Cards deck + discard pile, canvas widget and silent GM socket draw', () => {
    const extraDeck = read('module/cards/extra-deck.mjs');
    const canvasDeck = read('module/fx/tabletop-deck.mjs');
    const fx = read('module/fx/tabletop-fx.mjs');
    const entry = read('module/brumas.mjs');

    assert.match(extraDeck, /type:\s*'deck'/);
    assert.match(extraDeck, /type:\s*'pile'/);
    assert.match(extraDeck, /for\s*\(const talent of TALENT_KEYS\)/);
    assert.match(extraDeck, /deck\.shuffle\(\{\s*chatNotification:\s*false,?\s*\}\)/);
    assert.match(canvasDeck, /brumas-canvas-deck/);
    assert.match(fx, /deckDrawRequest/);
    assert.match(fx, /deckDrawResult/);
    assert.match(fx, /requestDrawFromWorldDeck\(talent\)/);
    assert.match(fx, /export function broadcastCardSurprise[\s\S]*playCardSurpriseFx\(\{\s*talent,\s*actorName,?\s*\}\)/);
    assert.match(read('styles/brumas.css'), /\.brumas-tabletop-fx\s*\{[\s\S]*z-index:\s*1000;/);
    assert.match(entry, /ensureExtraActionDecks/);
    assert.match(entry, /mountTabletopDeck/);
});
