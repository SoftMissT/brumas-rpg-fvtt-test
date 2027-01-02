import test from 'node:test';
import assert from 'node:assert/strict';

import { sumXpChecklist, tallyXpVotes, validateXpVote } from '../scripts/portal/xp.mjs';
import { canCharactersTrade, isItemTradable, updateTradeOffer } from '../scripts/portal/itens.mjs';

test('XP checklist sums selected categories + extra points', () => {
    assert.equal(sumXpChecklist(['participation', 'roleplay'], 15), 85);
    assert.equal(sumXpChecklist([], 0), 0);
});

test('XP voting rejects self-vote and awards ties to all top candidates', () => {
    const selfVote = validateXpVote(
        { participation: 'a1', roleplay: 'a2', contribution: 'a2', mechanics: 'a2' },
        'a1'
    );
    assert.equal(selfVote.valid, false);
    assert.equal(selfVote.reason, 'self_vote');

    const ok = validateXpVote(
        { participation: 'a2', roleplay: 'a2', contribution: 'a3', mechanics: 'a3' },
        'a1'
    );
    assert.equal(ok.valid, true);

    const tally = tallyXpVotes(
        {
            u1: { participation: 'a2', roleplay: 'a2', contribution: 'a3', mechanics: 'a3' },
            u2: { participation: 'a3', roleplay: 'a2', contribution: 'a3', mechanics: 'a2' },
        },
        40
    );
    assert.deepEqual(tally.winnersByCategory.participation.winners.sort(), ['a2', 'a3']);
    assert.deepEqual(tally.winnersByCategory.roleplay.winners, ['a2']);
    assert.equal(tally.xpByActor.a2, 120);
    assert.equal(tally.xpByActor.a3, 120);
});

test('Item trade blocks powers, enforces scene rules, and resets peer confirmation on change', () => {
    assert.equal(isItemTradable({ type: 'equipment' }), true);
    assert.equal(isItemTradable({ type: 'power' }), false);
    assert.equal(canCharactersTrade({ sceneOpen: true, sameScene: true, inMists: true }).allowed, false);
    assert.equal(canCharactersTrade({ sceneOpen: true, sameScene: true, inMists: false }).allowed, true);

    const afterEdit = updateTradeOffer(
        { offerA: ['i1'], offerB: ['i2'], confirmedA: true, confirmedB: true },
        'A',
        ['i1', 'i3']
    );
    assert.equal(afterEdit.confirmedB, false);
});
