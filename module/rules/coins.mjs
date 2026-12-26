/**
 * Destiny Coins (brpg.pdf p.12).
 * 1 Chaos Coin per die on 1, 1 Inspiration Coin per die on 12; at most 3 of each held,
 * and at the cap no more coins of that type are received.
 * Pure function: it reports what the roll grants; applying it to an Actor is NOT done automatically.
 */
import { assertInteger } from './validate-input.mjs';
import { DIE_FACES } from './result.mjs';
/** Maximum coins of each type a character can hold (p.12). */
export const COIN_CAP = 3;
/**
 * @param {number} rolled
 * @param {number} held
 * @returns {{rolled: number, gained: number, total: number}}
 */
function receive(rolled, held) {
    const gained = Math.min(rolled, COIN_CAP - held);
    return {
        rolled,
        gained,
        total: held + gained,
    };
}
/**
 * Count the coins produced by a roll and how many can actually be received.
 * @param {object} args
 * @param {number[]} args.dice                     Faces rolled (1..12).
 * @param {{chaos?: number, inspiration?: number}} [args.held]   Coins already held (0..3 each).
 * @returns {{chaos: {rolled: number, gained: number, total: number},
 *            inspiration: {rolled: number, gained: number, total: number}}}
 */
export function countCoins({ dice, held = {} } = {}) {
    if (!Array.isArray(dice)) throw new TypeError('dice must be an array');
    dice.forEach((face, index) =>
        assertInteger(face, `dice[${index}]`, {
            min: 1,
            max: DIE_FACES,
        })
    );
    const chaosHeld = assertInteger(held.chaos ?? 0, 'held.chaos', {
        min: 0,
        max: COIN_CAP,
    });
    const inspirationHeld = assertInteger(held.inspiration ?? 0, 'held.inspiration', {
        min: 0,
        max: COIN_CAP,
    });
    return {
        chaos: receive(dice.filter((face) => face === 1).length, chaosHeld),
        inspiration: receive(dice.filter((face) => face === DIE_FACES).length, inspirationHeld),
    };
}
