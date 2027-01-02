import test from 'node:test';
import assert from 'node:assert/strict';

import {
    ACERVO_PUZZLE_TYPES,
    caesarShift,
    createLightsBoard,
    evaluateSequenceInput,
    evaluateTerminalCommand,
    evaluateVaultGuess,
    isAcervoPuzzleActive,
    isLightsSolved,
    parseCipherConfig,
    parseSequenceSteps,
    toggleLightsCell,
} from '../module/rules/index.mjs';
import { listPuzzles } from '../scripts/acervo/puzzles/index.mjs';

test('registry exposes all 6 built-in interactive puzzles & minigames', () => {
    const keys = listPuzzles().map((p) => p.key);
    assert.deepEqual(keys.sort(), ['cipher', 'lights', 'sequence', 'symbols', 'terminal', 'vault']);
    assert.equal(ACERVO_PUZZLE_TYPES.length, 7); // none + 6 interactive types
});

test('terminal puzzle handles built-in commands, custom GM commands, partial feedback and unlock', () => {
    const help = evaluateTerminalCommand('help', { answer: 'farol', commands: ['scan = Energia fraca'] });
    assert.equal(help.solved, false);
    assert.match(help.lines[0], /scan/);

    const custom = evaluateTerminalCommand('scan', { answer: 'farol', commands: ['scan = Energia fraca'] });
    assert.equal(custom.lines[0], 'Energia fraca');

    const deny = evaluateTerminalCommand('faro1', { answer: 'farol' });
    assert.equal(deny.solved, false);
    assert.match(deny.lines[0], /4\/5/);

    const ok = evaluateTerminalCommand('unlock FAROL', { answer: 'farol' });
    assert.equal(ok.solved, true);
});

test('vault puzzle computes exact and misplaced digits (Cofre Parcial)', () => {
    const partial = evaluateVaultGuess('4270', '4729');
    assert.equal(partial.solved, false);
    assert.equal(partial.exact, 1);
    assert.equal(partial.misplaced, 2);

    const open = evaluateVaultGuess('4729', '4729');
    assert.equal(open.solved, true);
    assert.equal(open.exact, 4);
});

test('cipher puzzle encodes and decodes cleanly with Caesar shift', () => {
    const cfg = parseCipherConfig('5 | BRUMAS');
    assert.equal(cfg.shift, 5);
    assert.equal(caesarShift(cfg.encoded, -cfg.shift), 'BRUMAS');
});

test('sequence minigame validates prefix progress and full completion', () => {
    const steps = parseSequenceSteps('Lua, Sol, Corvo');
    assert.deepEqual(steps, ['Lua', 'Sol', 'Corvo']);
    assert.equal(evaluateSequenceInput(['Lua', 'Sol'], steps).validPrefix, true);
    assert.equal(evaluateSequenceInput(['Lua', 'Corvo'], steps).validPrefix, false);
    assert.equal(evaluateSequenceInput(['lua', 'SOL', 'corvo'], steps).solved, true);
});

test('lights out 3x3 board is guaranteed solvable by reversing its seed moves', () => {
    let board = createLightsBoard('0, 4');
    assert.equal(isLightsSolved(board), false);
    board = toggleLightsCell(board, 4);
    board = toggleLightsCell(board, 0);
    assert.equal(isLightsSolved(board), true);
});

test('isAcervoPuzzleActive supports both legacy string and new puzzle object', () => {
    assert.equal(isAcervoPuzzleActive('Lua | Sol'), true);
    assert.equal(isAcervoPuzzleActive({ type: 'none', pairs: 'Lua | Sol' }), false);
    assert.equal(isAcervoPuzzleActive({ type: 'terminal', answer: 'brumas' }), true);
    assert.equal(isAcervoPuzzleActive({ type: 'lights' }), true);
});
