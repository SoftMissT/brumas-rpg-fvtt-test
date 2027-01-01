import test from 'node:test';
import assert from 'node:assert/strict';
import {
    CREATION_PROGRESS,
    CREATION_STEPS,
    buildCreationActorUpdate,
    createInitialCreationDraft,
    highestUnlockedStep,
    validateAttributesStep,
    validateConceptStep,
    validateKnowledgeStep,
    validatePeculiaritiesStep,
    validateTalentsStep,
} from '../module/rules/character-creation.mjs';

test('creation steps & progress match the 6-step pipeline', () => {
    assert.deepEqual(CREATION_STEPS, [
        'concept',
        'attributes',
        'talents',
        'knowledge',
        'peculiarities',
        'confirm',
    ]);
    assert.equal(CREATION_PROGRESS.concept, 0);
    assert.equal(CREATION_PROGRESS.attributes, 20);
    assert.equal(CREATION_PROGRESS.talents, 40);
    assert.equal(CREATION_PROGRESS.knowledge, 60);
    assert.equal(CREATION_PROGRESS.peculiarities, 100);
    assert.equal(CREATION_PROGRESS.confirm, 100);
});

test('step 1 (concept) requires a non-empty name', () => {
    assert.equal(validateConceptStep({ name: '   ' }).valid, false);
    assert.equal(validateConceptStep({ name: 'Kael' }).valid, true);
});

test('step 2 (attributes) requires 5/5 points and max 3 per attribute', () => {
    assert.equal(validateAttributesStep({ cor: 2, md: 2, esp: 0 }).valid, false);
    assert.equal(validateAttributesStep({ cor: 4, md: 1, esp: 0 }).valid, false);
    const valid = validateAttributesStep({ cor: 2, md: 3, esp: 0 });
    assert.equal(valid.valid, true);
    assert.equal(valid.derived.pvMax, 16);
    assert.equal(valid.derived.pbMax, 3);
    assert.equal(valid.derived.pcBase, 3);
});

test('step 3 (talents) requires 8/8 total points (5 base + 3 free, 1..3 each)', () => {
    assert.equal(
        validateTalentsStep({ combat: 1, movement: 1, survival: 1, social: 1, occult: 1 }).valid,
        false
    );
    assert.equal(
        validateTalentsStep({ combat: 4, movement: 1, survival: 1, social: 1, occult: 1 }).valid,
        false
    );
    const valid = validateTalentsStep({
        combat: 3,
        movement: 2,
        survival: 1,
        social: 1,
        occult: 1,
    });
    assert.equal(valid.valid, true);
    assert.equal(valid.freeSpent, 3);
});

test('step 4 (knowledge) allows 1..5 levels at 1 PC/level and optional unspent PC', () => {
    const partial = validateKnowledgeStep({ md: 3, selected: [{ level: 2 }] });
    assert.equal(partial.valid, true);
    assert.equal(partial.budget, 3);
    assert.equal(partial.remaining, 1);

    const empty = validateKnowledgeStep({ md: 0, selected: [] });
    assert.equal(empty.valid, true);
    assert.equal(empty.remaining, 2);

    const over = validateKnowledgeStep({ md: 0, selected: [{ level: 3 }] });
    assert.equal(over.valid, false);
});

test('step 5 (peculiarities) allows empty, caps at 6 each, requires disadvantages >= advantages', () => {
    assert.equal(validatePeculiaritiesStep({ advantages: [], disadvantages: [] }).valid, true);
    assert.equal(
        validatePeculiaritiesStep({
            advantages: [{ cost: 30 }],
            disadvantages: [{ cost: 20 }],
        }).valid,
        false
    );
    assert.equal(
        validatePeculiaritiesStep({
            advantages: [{ cost: 30 }],
            disadvantages: [{ cost: 40 }],
        }).valid,
        true
    );
    assert.equal(
        validatePeculiaritiesStep({
            advantages: Array.from({ length: 7 }, () => ({ cost: 0 })),
            disadvantages: [],
        }).valid,
        false
    );
});

test('highestUnlockedStep locks future steps until earlier steps are valid', () => {
    const draft = createInitialCreationDraft();
    assert.equal(highestUnlockedStep(draft), 0);
    draft.name = 'Lyra';
    assert.equal(highestUnlockedStep(draft), 1);
    draft.attributes = { cor: 2, md: 2, esp: 1 };
    assert.equal(highestUnlockedStep(draft), 2);
    draft.talents = { combat: 2, movement: 2, survival: 2, social: 1, occult: 1 };
    assert.equal(highestUnlockedStep(draft), 5);
});

test('buildCreationActorUpdate produces actorUpdate with created=true and remaining PC', () => {
    const draft = createInitialCreationDraft({
        name: 'Lyra',
        img: 'icons/svg/mystery-man.svg',
        concept: 'Exploradora das Brumas',
    });
    draft.attributes = { cor: 2, md: 3, esp: 0 };
    draft.talents = { combat: 3, movement: 2, survival: 1, social: 1, occult: 1 };
    draft.knowledge = [{ level: 2 }];
    draft.advantages = [{ cost: 20 }];
    draft.disadvantages = [{ cost: 25 }];

    const result = buildCreationActorUpdate(draft);
    assert.equal(result.actorUpdate.name, 'Lyra');
    assert.equal(result.actorUpdate['system.resources.pv.max'], 16);
    assert.equal(result.actorUpdate['system.resources.pb.max'], 3);
    assert.equal(result.actorUpdate['system.resources.pc.value'], 1);
    assert.equal(result.actorUpdate['system.created'], true);
    assert.equal(result.actorUpdate['system.editMode'], false);
});
