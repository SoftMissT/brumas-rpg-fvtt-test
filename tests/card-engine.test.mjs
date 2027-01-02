import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
    CARD_MECHANICS,
    EXTRA_ACTION_CARDS,
    canReuseCardOnTarget,
    consumeArmedDamageBonus,
    consumeArmedSuccesses,
    getCardMechanic,
    recordCardTargetUse,
} from '../module/rules/index.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(ROOT, file), 'utf8');

test('every one of the 25 Extra Action Cards has a registered mechanic in CARD_MECHANICS', () => {
    const cardIds = Object.keys(EXTRA_ACTION_CARDS);
    assert.equal(cardIds.length, 25);
    for (const id of cardIds) {
        const mech = getCardMechanic(id);
        assert.ok(mech, `missing mechanic for card "${id}"`);
        assert.equal(mech.id, id);
        assert.ok(typeof mech.kind === 'string' && mech.kind.length > 0);
    }
});

test('consumeArmedSuccesses applies matching guaranteed successes and keeps non-matching cards armed', () => {
    const armed = [
        { cardId: 'reflexo', kind: 'armGuaranteedSuccesses', count: 2, talent: 'combat', skillHint: 'dodge' },
        { cardId: 'agilidade', kind: 'armGuaranteedSuccesses', count: 1, talent: 'movement', skillHint: null },
        { cardId: 'danoConcentrado', kind: 'armDamagePerSuccess', dicePerSuccess: 1 },
    ];
    const mov = consumeArmedSuccesses(armed, { talent: 'movement', skill: 'acrobatics' });
    assert.equal(mov.bonusSuccesses, 1);
    assert.equal(mov.consumed.length, 1);
    assert.equal(mov.consumed[0].cardId, 'agilidade');
    assert.equal(mov.remaining.length, 2);

    const comb = consumeArmedSuccesses(mov.remaining, { talent: 'combat', skill: 'dodge' });
    assert.equal(comb.bonusSuccesses, 2);
    assert.equal(comb.consumed[0].cardId, 'reflexo');
    assert.equal(comb.remaining.length, 1);
    assert.equal(comb.remaining[0].cardId, 'danoConcentrado');
});

test('consumeArmedDamageBonus consumes danoConcentrado and preserves other armed effects', () => {
    const armed = [
        { cardId: 'engenhoso', kind: 'armGuaranteedSuccesses', count: 1, talent: 'survival' },
        { cardId: 'danoConcentrado', kind: 'armDamagePerSuccess', dicePerSuccess: 1 },
    ];
    const res = consumeArmedDamageBonus(armed);
    assert.equal(res.dicePerSuccess, 1);
    assert.equal(res.consumed.length, 1);
    assert.equal(res.remaining.length, 1);
    assert.equal(res.remaining[0].cardId, 'engenhoso');
});

test('canReuseCardOnTarget enforces no-reuse-on-same-enemy for combat/social target cards', () => {
    let map = {};
    assert.equal(canReuseCardOnTarget(map, 'desestabilizar', 'npc-1'), true);
    map = recordCardTargetUse(map, 'desestabilizar', 'npc-1');
    assert.equal(canReuseCardOnTarget(map, 'desestabilizar', 'npc-1'), false);
    assert.equal(canReuseCardOnTarget(map, 'desestabilizar', 'npc-2'), true);
    assert.equal(canReuseCardOnTarget(map, 'decifrarIntencao', 'npc-1'), true);
});

test('card draw posts secret-safe chat notification without leaking card face or id', () => {
    const actorSrc = read('module/documents/actor.mjs');
    const fxSrc = read('module/fx/tabletop-fx.mjs');
    const effectsSrc = read('module/cards/card-effects.mjs');

    assert.match(actorSrc, /postCardDrawChatMessage\(/);
    assert.match(fxSrc, /postCardDrawChatMessage\(/);
    assert.match(effectsSrc, /export async function postCardDrawChatMessage\(/);
    assert.doesNotMatch(
        effectsSrc.slice(0, effectsSrc.indexOf('function getFirstTargetActor')),
        /cardFaces|cardName|cardEffect|cardId/,
        'postCardDrawChatMessage must never leak card face, name, effect, or id'
    );
});
