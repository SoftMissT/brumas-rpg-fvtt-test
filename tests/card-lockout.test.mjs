// Behaviour of the GM card lockout (module/fx/card-lockout.mjs), executed for real: Foundry's Hooks, game, ui and the
// two document sheet classes are stubbed, installCardLockout() runs, and the captured callbacks are invoked.
import test from 'node:test';
import assert from 'node:assert/strict';

import { SYSTEM_ID } from '../module/config.mjs';
import { EXTRA_DECK_FLAG_ROLE, EXTRA_DISCARD_FLAG_ROLE } from '../module/rules/deck.mjs';
import { installCardLockout, isLockedCardStack } from '../module/fx/card-lockout.mjs';

// ---- Foundry stubs ------------------------------------------------------------------------------------------------

const hooks = new Map();
globalThis.Hooks = {
    on(name, fn) {
        if (!hooks.has(name)) hooks.set(name, []);
        hooks.get(name).push(fn);
    },
};
/** Foundry's Hooks.call: the first handler that returns false prevents the operation. */
function call(name, ...args) {
    for (const fn of hooks.get(name) ?? []) {
        if (fn(...args) === false) return false;
    }
    return undefined;
}

class BaseSheet {
    constructor(document, visible = true) {
        this.document = document;
        this.visible = visible;
    }
    _canRender() {
        if (!this.visible) throw new Error('private sheet');
    }
}
class CardDeckConfig extends BaseSheet {}
class CardPileConfig extends BaseSheet {}
globalThis.foundry = { applications: { sheets: { CardDeckConfig, CardPileConfig } } };

const warnings = [];
globalThis.ui = { notifications: { warn: (message) => warnings.push(message) } };
let currentUser = { isGM: true };
const stacks = new Map();
globalThis.game = {
    get user() {
        return currentUser;
    },
    i18n: { localize: (key) => `[${key}]` },
    cards: { get: (id) => stacks.get(id) },
};

/** A Cards document stub; `role` is its brumas-rpg role flag (undefined for an ordinary stack). */
function stack(id, role) {
    const doc = {
        id,
        documentName: 'Cards',
        getFlag: (system, key) => (system === SYSTEM_ID && key === 'role' ? role : undefined),
    };
    stacks.set(id, doc);
    return doc;
}
const deck = stack('deck-combat', EXTRA_DECK_FLAG_ROLE);
const discard = stack('discard', EXTRA_DISCARD_FLAG_ROLE);
const hand = stack('hand', undefined);

installCardLockout();

const asGM = () => {
    currentUser = { isGM: true };
};
const asPlayer = () => {
    currentUser = { isGM: false };
};

test('installCardLockout registers the sidebar, dialog and operation hooks', () => {
    for (const name of ['renderCardsDirectory', 'renderDialogV2', 'dealCards', 'passCards', 'returnCards']) {
        assert.ok(hooks.get(name)?.length >= 1, `${name} is hooked`);
    }
});

test('isLockedCardStack: only a Cards document with an extra-deck role is locked', () => {
    assert.equal(isLockedCardStack(deck), true, 'the Talent deck');
    assert.equal(isLockedCardStack(discard), true, 'the discard pile');
    assert.equal(isLockedCardStack(hand), false, 'an ordinary stack');
    assert.equal(isLockedCardStack({ documentName: 'Actor', getFlag: () => EXTRA_DECK_FLAG_ROLE }), false, 'not a Cards');
    assert.equal(isLockedCardStack(null), false);
});

test('sidebar: the GM directory drops the locked entries only; a player keeps every entry', () => {
    const entries = [deck, discard, hand].map((doc) => ({
        dataset: { entryId: doc.id },
        removed: false,
        remove() {
            this.removed = true;
        },
    }));
    const element = { querySelectorAll: () => entries };
    asGM();
    call('renderCardsDirectory', {}, element);
    assert.deepEqual(entries.map((entry) => entry.removed), [true, true, false]);

    for (const entry of entries) entry.removed = false;
    asPlayer();
    call('renderCardsDirectory', {}, element);
    assert.deepEqual(entries.map((entry) => entry.removed), [false, false, false]);
});

test('sheets: the GM is refused a locked deck or pile before anything renders; the base check still runs', () => {
    asGM();
    warnings.length = 0;
    assert.equal(new CardDeckConfig(deck)._canRender({}), false, 'locked deck refused');
    assert.equal(new CardPileConfig(discard)._canRender({}), false, 'locked pile refused');
    assert.deepEqual(warnings.at(-1), '[BRUMAS.Lockout.restricted]', 'neutral notice, no card name');

    assert.equal(new CardDeckConfig(hand)._canRender({}), undefined, 'an ordinary stack renders');
    assert.throws(() => new CardDeckConfig(hand, false)._canRender({}), /private sheet/, 'the base error propagates');
    assert.equal(new CardDeckConfig(deck, false)._canRender({}), false, 'a locked stack is refused to the GM before the base check');

    asPlayer();
    assert.equal(new CardDeckConfig(deck)._canRender({}), undefined, 'players are not affected');
});

test('dialogs: the GM is not offered a locked stack as a source or a target; players are not affected', () => {
    const options = [deck, discard, hand].map((doc) => ({
        value: doc.id,
        removed: false,
        remove() {
            this.removed = true;
        },
    }));
    const element = { querySelectorAll: (selector) => (selector === 'select option[value]' ? options : []) };
    asGM();
    call('renderDialogV2', {}, element);
    assert.deepEqual(options.map((option) => option.removed), [true, true, false]);

    for (const option of options) option.removed = false;
    asPlayer();
    call('renderDialogV2', {}, element);
    assert.deepEqual(options.map((option) => option.removed), [false, false, false]);
});

test('operations: deal, pass and return are refused when they touch a locked stack, and allowed otherwise', () => {
    asGM();
    warnings.length = 0;
    // Deal: a locked source or a locked destination is refused.
    assert.equal(call('dealCards', deck, [hand]), false, 'deal from the deck');
    assert.equal(call('dealCards', hand, [discard]), false, 'deal into the pile');
    assert.equal(call('dealCards', hand, [hand]), undefined, 'ordinary deal');
    // Pass (draw is a pass from another deck).
    assert.equal(call('passCards', deck, hand), false, 'draw from the deck');
    assert.equal(call('passCards', hand, discard), false, 'pass into the pile');
    assert.equal(call('passCards', hand, hand), undefined, 'ordinary pass');
    // Return: a card whose origin is locked may not go back, and a locked stack may not return cards.
    assert.equal(call('returnCards', hand, [{ origin: deck }]), false, 'return to the locked deck');
    assert.equal(call('returnCards', discard, []), false, 'a locked stack returns nothing (no exception)');
    assert.equal(call('returnCards', hand, [{ origin: hand }]), undefined, 'ordinary return');
    assert.ok(warnings.length >= 5, 'the GM is told once per refusal');
    assert.ok(warnings.every((message) => message === '[BRUMAS.Lockout.restricted]'));

    // The same refusals hold for any user (no permission exists on the locked stacks in the first place).
    asPlayer();
    warnings.length = 0;
    assert.equal(call('dealCards', deck, [hand]), false);
    assert.equal(warnings.length, 0, 'players get no GM notice');
});
