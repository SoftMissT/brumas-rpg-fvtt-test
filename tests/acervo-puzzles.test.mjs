import test from 'node:test';
import assert from 'node:assert/strict';

import {
    ACERVO_PUZZLE_TYPES,
    areAdjacentOnGrid,
    caesarShift,
    createAssembleOrder,
    createLightsBoard,
    evaluateOrder,
    evaluateRoute,
    evaluateSelection,
    evaluateSequenceInput,
    evaluateSwitches,
    evaluateTerminalCommand,
    evaluateVaultGuess,
    evaluateWordAnswer,
    isAcervoPuzzleActive,
    isAssembleSolved,
    isLightsSolved,
    parseCipherConfig,
    parseDeviceControls,
    parseInlinePuzzles,
    parseMatchConfig,
    parseOrderItems,
    parseRouteConfig,
    parseSelectionConfig,
    parseSequenceSteps,
    parseSwitchesConfig,
    shuffleNotSolved,
    toggleLightsCell,
} from '../module/rules/index.mjs';
import { listPuzzles } from '../scripts/acervo/puzzles/index.mjs';

test('registry exposes all 10 official Portal Brumas puzzles plus bonus minigames', () => {
    const keys = listPuzzles().map((p) => p.key);
    for (const official of [
        'word',
        'sequence',
        'switches',
        'selection',
        'order',
        'match',
        'rotate',
        'assemble',
        'connect',
        'route',
    ]) {
        assert.ok(keys.includes(official), `missing official puzzle "${official}"`);
    }
    assert.ok(ACERVO_PUZZLE_TYPES.includes('terminal'));
    assert.ok(ACERVO_PUZZLE_TYPES.includes('lights'));
});

test('1. word puzzle accepts multiple answers, ignores accents/case', () => {
    assert.equal(evaluateWordAnswer('MARE', 'maré\nocéano').solved, true);
    assert.equal(evaluateWordAnswer('oceano', 'maré|océano').solved, true);
    assert.equal(evaluateWordAnswer('vento', 'maré').solved, false);
});

test('2. sequence puzzle validates prefix progress and full completion', () => {
    const steps = parseSequenceSteps('Lua, Sol, Corvo');
    assert.deepEqual(steps, ['Lua', 'Sol', 'Corvo']);
    assert.equal(evaluateSequenceInput(['Lua', 'Sol'], steps).validPrefix, true);
    assert.equal(evaluateSequenceInput(['Lua', 'Corvo'], steps).validPrefix, false);
    assert.equal(evaluateSequenceInput(['lua', 'SOL', 'corvo'], steps).solved, true);
});

test('3. switches puzzle evaluates ON/OFF lever states', () => {
    const cfg = parseSwitchesConfig('Vela 1:1, Vela 2:0, Vela 3:1');
    assert.equal(cfg.length, 3);
    assert.equal(evaluateSwitches([true, false, true], cfg).solved, true);
    assert.equal(evaluateSwitches([true, true, true], cfg).matched, 2);
});

test('4. selection puzzle requires exact set of starred items', () => {
    const cfg = parseSelectionConfig('*Sal Negro, Cinzas, *Sangue, Água');
    const correctIds = cfg.filter((c) => c.correct).map((c) => c.id);
    assert.equal(evaluateSelection(correctIds, cfg).solved, true);
    assert.equal(evaluateSelection([correctIds[0]], cfg).solved, false);
});

test('5. order puzzle never starts solved and validates exact order', () => {
    const target = parseOrderItems('Alvorada, Eclipse, Crepúsculo, Meia-Noite');
    const shuffled = shuffleNotSolved(target);
    assert.equal(evaluateOrder(shuffled, target).solved, false);
    assert.equal(evaluateOrder(target, target).solved, true);
});

test('6. match puzzle supports 1-sided decoy pistas falsas', () => {
    const cfg = parseMatchConfig('Corvo | Casa Valen\nSerpente Falsa |\nLobo | Casa Drax');
    assert.equal(cfg.left.length, 3);
    assert.equal(cfg.right.length, 2);
    assert.equal(cfg.pairs.length, 2);
});

test('7. rotate/vault puzzle computes exact and misplaced digits', () => {
    const partial = evaluateVaultGuess('4270', '4729');
    assert.equal(partial.solved, false);
    assert.equal(partial.exact, 1);
    assert.equal(partial.misplaced, 2);
    assert.equal(evaluateVaultGuess('4729', '4729').solved, true);
});

test('8. assemble puzzle starts scrambled and detects solved permutation', () => {
    const initial = createAssembleOrder(9);
    assert.equal(isAssembleSolved(initial), false);
    assert.equal(isAssembleSolved([0, 1, 2, 3, 4, 5, 6, 7, 8]), true);
});

test('10. route puzzle validates adjacency and exact solution path', () => {
    const cfg = parseRouteConfig('0, 1, 5, 6');
    assert.equal(areAdjacentOnGrid(0, 1, 4), true);
    assert.equal(areAdjacentOnGrid(0, 5, 4), false);
    assert.equal(evaluateRoute([0, 1, 5, 6], cfg.solution), true);
    assert.equal(evaluateRoute([0, 4, 5, 6], cfg.solution), false);
});

test('bonus terminal, cipher, lights, inline puzzles and Device controls work cleanly', () => {
    assert.equal(evaluateTerminalCommand('unlock FAROL', { answer: 'farol' }).solved, true);
    const cipher = parseCipherConfig('5 | BRUMAS');
    assert.equal(caesarShift(cipher.encoded, -cipher.shift), 'BRUMAS');
    let board = createLightsBoard('0, 4');
    board = toggleLightsCell(toggleLightsCell(board, 4), 0);
    assert.equal(isLightsSolved(board), true);

    const inline = parseInlinePuzzles('<p>Antes</p>[puzzle id="lacre" title="Lacre" answer="maré"]Segredo[/puzzle]');
    assert.equal(inline.puzzles.length, 1);
    assert.match(inline.html, /data-inline-puzzle="lacre"/);

    const spots = parseDeviceControls('30, 50 | Selo Solar | lacre | fa-sun');
    assert.equal(spots.length, 1);
    assert.equal(spots[0].targetPuzzleId, 'lacre');

    assert.equal(isAcervoPuzzleActive({ type: 'word', answer: 'maré' }), true);
    assert.equal(isAcervoPuzzleActive({ type: 'none' }), false);
});
