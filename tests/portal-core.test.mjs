import test from 'node:test';
import assert from 'node:assert/strict';

import { computeAdvanceDeltaSeconds, formatStoryTime } from '../scripts/portal/tempo.mjs';
import { computeFreeRollBounds } from '../scripts/portal/rolagens.mjs';
import { validateConflictWizard } from '../scripts/portal/conflito.mjs';

test('Tempo no Palco formats story time and computes exact delta seconds', () => {
    const t0 = formatStoryTime(0);
    assert.equal(t0.dateText, '01/01/1895');
    assert.equal(t0.timeText, '08:00');

    const tPlus = formatStoryTime(1800);
    assert.equal(tPlus.timeText, '08:30');

    const delta = computeAdvanceDeltaSeconds({ year: 1895, month: 1, day: 1, hour: 9, minute: 30 }, 0);
    assert.equal(delta, 5400);
});

test('Rolagens Livres clamps quantity 1..20, calculates min/max and builds Roll formula', () => {
    const r = computeFreeRollBounds({ count: 2, faces: 20, modifier: 3 });
    assert.equal(r.min, 5);
    assert.equal(r.max, 43);
    assert.equal(r.formula, '2d20 + 3');

    const clamped = computeFreeRollBounds({ count: 99, faces: 6, modifier: -2 });
    assert.equal(clamped.count, 20);
    assert.equal(clamped.min, 18);
    assert.equal(clamped.max, 118);
    assert.equal(clamped.formula, '20d6 - 2');
});

test('Conflict Wizard validates required fields and caps advantage dice at +3d12', () => {
    assert.equal(validateConflictWizard({ talent: '', skill: 'luta' }).valid, false);
    const ok = validateConflictWizard({ talent: 'movement', skill: 'acrobacia', advantageDice: 5, baseDice: 2 });
    assert.equal(ok.valid, true);
    assert.equal(ok.advantageDice, 3);
    assert.equal(ok.totalDice, 5);
});
