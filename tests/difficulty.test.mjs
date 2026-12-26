// Tabela de Dificuldade Atribuída: P(pelo menos k sucessos em n d12, sucesso = 8..12).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    DIFFICULTY_LEVELS,
    buildDifficultyTable,
    successChance,
} from '../module/rules/difficulty.mjs';
// [dificuldade, dados, valor da tabela oficial]. A planilha oficial trunca para 1 casa decimal.
const OFFICIAL = [
    [1, 1, 41.6],
    [1, 2, 65.9],
    [1, 13, 99.9],
    [2, 2, 17.3],
    [2, 13, 99.0],
    [3, 3, 7.2],
    [3, 7, 61.5],
    [3, 13, 95.4],
    [4, 4, 3.0],
    [4, 9, 55.8],
    [5, 5, 1.2],
    [5, 10, 40.9],
    [5, 13, 69.1],
    [6, 6, 0.5],
    [6, 12, 37.9],
    [6, 13, 47.5],
    [7, 7, 0.2],
    [7, 13, 26.8],
    [8, 9, 0.5],
    [8, 13, 12.1],
    [9, 10, 0.2],
    [9, 13, 4.2],
];
test('buildDifficultyTable reproduz exatamente a tabela oficial', () => {
    const table = buildDifficultyTable();
    for (const [difficulty, dice, expected] of OFFICIAL) {
        const cell = table.rows[difficulty - 1].cells[dice - 1];
        assert.equal(cell.percent, expected, `D${difficulty} com ${dice}d12`);
        assert.equal(cell.label, expected.toFixed(1));
    }
});
test('successChance: casos de borda', () => {
    assert.equal(successChance(3, 0), 1);
    assert.equal(successChance(2, 3), 0);
    assert.equal(successChance(0, 1), 0);
    assert.ok(Math.abs(successChance(1, 1) - 5 / 12) < 1e-12);
});
test('buildDifficultyTable: 9 níveis x 13 colunas, células impossíveis vazias', () => {
    const table = buildDifficultyTable();
    assert.equal(table.rows.length, DIFFICULTY_LEVELS.length);
    assert.deepEqual(table.diceColumns, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    const epic = table.rows.find((r) => r.key === 'epic');
    assert.equal(epic.cells[0].percent, null);
    assert.equal(epic.cells[8].percent, null);
    assert.equal(epic.cells[9].percent, 0.2);
});

test('describeOdds: percent truncado e faixa de leitura', async () => {
    const { describeOdds, normalizeCustomLevels } = await import('../module/rules/difficulty.mjs');
    assert.deepEqual(
        { percent: describeOdds({ dice: 1, difficulty: 1 }).percent, band: describeOdds({ dice: 1, difficulty: 1 }).band },
        { percent: 41.6, band: 'risky' }
    );
    assert.equal(describeOdds({ dice: 2, difficulty: 3 }).band, 'impossible');
    assert.equal(describeOdds({ dice: 13, difficulty: 1 }).band, 'almostSure');
    // Níveis personalizados: lixo vira padrão, texto é cortado, nada de exceção.
    const custom = normalizeCustomLevels({ 1: { name: '  Trivial  ', description: 'x'.repeat(500) }, 2: 42 });
    assert.equal(custom[1].name, 'Trivial');
    assert.equal(custom[1].description.length, 160);
    assert.deepEqual(custom[2], { name: '', description: '' });
    assert.equal(Object.keys(normalizeCustomLevels(null)).length, 9);
});
