/**
 * View model of the "Dados Rolados" chat block (official bot layout): pool summary, Total, Resultado counts
 * and one row of die chips per source. No Foundry globals: labels are injected, so it runs in Node tests.
 * The roll formula itself is never shown (operator rule): only the dice the player rolled, by source.
 */
import { SYSTEM_ID } from '../config.mjs';
import { DSN_SYSTEM_LIGHT, getDiceAppearance } from '../dice/dice-so-nice.mjs';
import { diceGroupsFromTerms, faceKind, poolSummary, tallyFaces } from '../rules/index.mjs';

const ICON_ROOT = `systems/${SYSTEM_ID}/assets/dice`;

/**
 * Face symbol of the custom dice for a chip (same textures as Dice So Nice: dark symbols on the bright
 * dice, light symbols on the black Knowledge dice). Plain failures (2..7) have a blank face: no icon.
 * @param {string|null} source
 * @param {"critical-failure"|"failure"|"success"|"extraordinary"} kind
 * @returns {string|null}
 */
export function dieIcon(source, kind) {
    if (kind === 'failure') return null;
    const folder =
        getDiceAppearance(source)?.system === DSN_SYSTEM_LIGHT ? 'labels-light' : 'labels';
    return `${ICON_ROOT}/${folder}/${kind}.png`;
}

/**
 * @param {object} args
 * @param {Array<object>} args.diceTerms                 Evaluated Foundry die terms (`roll.dice`).
 * @param {{sources: Array<{source: string, dice: number}>, total: number}} args.pool
 * @param {(source: string|null) => string} args.labelFor   Localized label of a dice source.
 * @param {boolean} [args.fullSummary=true]   true: the four official kinds always (+ Narrator when present);
 *                                            false: only the sources in the pool (Armor Resistance).
 * @returns {{summary: Array<{source: string, dice: number, label: string}>, totalDice: number,
 *   tally: {successes: number, failures: number, criticals: number, extraordinaries: number},
 *   groups: Array<{source: string|null, label: string, dice: Array<{value: number, kind: string, icon: string|null}>}>}}
 */
export function rollBreakdownView({ diceTerms, pool, labelFor, fullSummary = true }) {
    const rows = fullSummary
        ? poolSummary(pool)
        : pool.sources.map(({ source, dice }) => ({ source, dice }));
    const groups = diceGroupsFromTerms(diceTerms).map(({ source, faces }) => ({
        source,
        label: labelFor(source),
        dice: faces.map((value) => {
            const kind = faceKind(value);
            return { value, kind, icon: dieIcon(source, kind) };
        }),
    }));
    return {
        summary: rows.map((row) => ({ ...row, label: labelFor(row.source) })),
        totalDice: pool.total,
        tally: tallyFaces(groups.flatMap((group) => group.dice.map((die) => die.value))),
        groups,
    };
}
