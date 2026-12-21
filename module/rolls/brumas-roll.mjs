/**
 * Conflict Test roll (brpg.pdf p.4, p.8, p.10-13, p.21).
 * One native success-counting term per dice source ("Nd12cs>=8[source]") so each source stays
 * identifiable for the future dice colours. Classification reads the faces of the dice results,
 * never `roll.total` and never `Die#denomination`.
 * Registered in CONFIG.Dice.rolls so chat messages can rebuild it.
 */
import { applyDiceAppearance } from '../dice/dice-so-nice.mjs';
import {
    classifyResult,
    countCoins,
    difficultyTier,
    drawsExtraCard,
    facesFromDiceTerms,
    poolFormula,
} from '../rules/index.mjs';

export class BrumasRoll extends foundry.dice.Roll {
    /**
     * Create an (unevaluated) roll from a pool built by rules/pool.mjs#buildPool.
     * @param {{sources: Array<{source: string, dice: number}>}} pool
     * @param {object} [options]   Roll options, serialized with the chat message (difficulty, talent, skill...).
     * @returns {BrumasRoll}
     */
    static fromPool(pool, options = {}) {
        const roll = new this(poolFormula(pool), {}, { ...options, pool: pool.sources });
        if (options.customDice !== false) applyDiceAppearance(roll.terms);
        return roll;
    }

    /**
     * Faces of every counted die, from every source term.
     * @type {number[]}
     */
    get faces() {
        return facesFromDiceTerms(this.dice);
    }

    /**
     * Outcome of an evaluated roll. Pure reading: nothing is applied to any Actor.
     * @param {object} [args]
     * @param {{chaos: number, inspiration: number}} [args.held]   Coins the character already holds.
     * @returns {object}
     */
    getOutcome({ held } = {}) {
        if (!this._evaluated)
            throw new Error('BrumasRoll must be evaluated before reading its outcome');
        const faces = this.faces;
        const difficulty = this.options.difficulty;
        const result = classifyResult({ dice: faces, difficulty });
        // Canary: the native `cs>=8` total must match the success count read from the faces.
        if (Number.isFinite(this.total) && this.total !== result.successes) {
            console.warn(
                `Brumas RPG | roll total ${this.total} differs from counted successes ${result.successes}`
            );
        }
        return {
            ...result,
            faces,
            difficulty,
            tier: difficultyTier(difficulty),
            coins: countCoins({ dice: faces, held }),
            drawsCard: drawsExtraCard({ successes: result.successes, diceCount: result.diceCount }),
        };
    }
}
