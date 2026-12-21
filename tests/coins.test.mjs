import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COIN_CAP, countCoins } from '../module/rules/index.mjs';
test('p.12: 1 Chaos Coin per die on 1 and 1 Inspiration Coin per die on 12', () => {
    const coins = countCoins({ dice: [1, 1, 12, 8, 5] });
    assert.deepEqual(coins.chaos, { rolled: 2, gained: 2, total: 2 });
    assert.deepEqual(coins.inspiration, { rolled: 1, gained: 1, total: 1 });
});
test('p.12: a character holds at most 3 coins of each type', () => {
    assert.equal(COIN_CAP, 3);
    const coins = countCoins({
        dice: [1, 1, 1, 12, 12, 12, 12],
        held: { chaos: 2, inspiration: 1 },
    });
    assert.deepEqual(coins.chaos, { rolled: 3, gained: 1, total: 3 });
    assert.deepEqual(coins.inspiration, { rolled: 4, gained: 2, total: 3 });
});
test('p.12: at the cap no more coins of that type are received', () => {
    const coins = countCoins({ dice: [1, 12], held: { chaos: 3, inspiration: 0 } });
    assert.deepEqual(coins.chaos, { rolled: 1, gained: 0, total: 3 });
    assert.deepEqual(coins.inspiration, { rolled: 1, gained: 1, total: 1 });
});
test('p.12: held coins outside 0..3 are rejected', () => {
    assert.throws(() => countCoins({ dice: [1], held: { chaos: 4 } }), RangeError);
    assert.throws(() => countCoins({ dice: [1], held: { inspiration: -1 } }), RangeError);
});
