import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ACERVO_SUBTYPE } from '../scripts/acervo/data/conteudo-model.mjs';
import { annotations, body, filterContents } from '../scripts/acervo/services/content-service.mjs';
import {
    canViewContent,
    ownershipForVisibility,
    userIdsFromCharacters,
    visibilityFromEntry,
} from '../scripts/acervo/services/visibility-service.mjs';
import { getModel, listModels, registerModel } from '../scripts/acervo/models/index.mjs';
import { getPuzzle, listPuzzles, registerPuzzle } from '../scripts/acervo/puzzles/index.mjs';

test('system.json declares acervo-narrativo.conteudo JournalEntryPage subtype and CSS', () => {
    const manifest = JSON.parse(readFileSync('system.json', 'utf8'));
    assert.ok(manifest.documentTypes?.JournalEntryPage?.[ACERVO_SUBTYPE]);
    assert.ok(manifest.styles.includes('styles/acervo-narrativo.css'));
});

test('ContentService D4b body() and annotations() read from page or entry', () => {
    const entry = {
        name: 'Carta do Farol',
        pages: [
            {
                type: ACERVO_SUBTYPE,
                system: {
                    contentType: 'letter',
                    tags: ['farol', 'ato-1'],
                    systemName: 'Brumas',
                    body: '<p>Texto secreto</p>',
                    annotations: '<p>Nota do GM</p>',
                },
            },
        ],
    };
    assert.equal(body(entry), '<p>Texto secreto</p>');
    assert.equal(annotations(entry), '<p>Nota do GM</p>');
    assert.equal(filterContents([entry], { query: 'farol' }).length, 1);
    assert.equal(filterContents([entry], { contentType: 'dossier' }).length, 0);
    assert.equal(filterContents([entry], { tag: 'ato-1' }).length, 1);
});

test('VisibilityService maps visibilities to ownership and resolves character owners', () => {
    assert.deepEqual(ownershipForVisibility('public'), { default: 2 });
    assert.deepEqual(ownershipForVisibility('gmOnly'), { default: 0 });
    assert.deepEqual(ownershipForVisibility('hidden'), { default: 0 });
    assert.deepEqual(ownershipForVisibility('selected', ['u1', 'u2']), {
        default: 0,
        u1: 2,
        u2: 2,
    });

    const owners = userIdsFromCharacters(
        [{ ownership: { u1: 3, gm1: 3 } }],
        [
            { id: 'u1', isGM: false },
            { id: 'gm1', isGM: true },
            { id: 'u2', isGM: false },
        ]
    );
    assert.deepEqual(owners, ['u1']);

    const hiddenEntry = {
        ownership: { default: 2 },
        pages: [{ system: { hidden: true, visibility: 'hidden' } }],
    };
    assert.equal(visibilityFromEntry(hiddenEntry), 'hidden');
    assert.equal(canViewContent(hiddenEntry, { id: 'u1', isGM: false }), false);
    assert.equal(canViewContent(hiddenEntry, { id: 'gm1', isGM: true }), false);

    const selectedEntry = {
        ownership: { default: 0, u1: 2 },
        pages: [{ system: { hidden: false, visibility: 'selected' } }],
    };
    assert.equal(canViewContent(selectedEntry, { id: 'u1', isGM: false }), true);
    assert.equal(canViewContent(selectedEntry, { id: 'u2', isGM: false }), false);
});

test('Models and Puzzles registries register and retrieve entries', () => {
    registerModel('p2-test-model', { label: 'Teste' });
    assert.equal(getModel('p2-test-model')?.label, 'Teste');
    assert.ok(listModels().some((m) => m.key === 'p2-test-model'));

    registerPuzzle('p2-test-puzzle', { label: 'Puzzle Teste' });
    assert.equal(getPuzzle('p2-test-puzzle')?.label, 'Puzzle Teste');
    assert.ok(listPuzzles().some((p) => p.key === 'p2-test-puzzle'));
});
