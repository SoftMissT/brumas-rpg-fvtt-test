import test from 'node:test';
import assert from 'node:assert/strict';

import { ACERVO_INTERACTIVE_MODELS, splitAcervoPages } from '../module/rules/index.mjs';
import { listModels } from '../scripts/acervo/models/index.mjs';

test('all 12 official presentation models are registered in scripts/acervo/models', () => {
    const keys = listModels().map((m) => m.key);
    assert.equal(keys.length, 12);
    for (const model of ACERVO_INTERACTIVE_MODELS) {
        assert.ok(keys.includes(model), `missing registered model "${model}"`);
    }
});

test('splitAcervoPages splits <page> markers for book/dossier and headings for card flips', () => {
    const book = splitAcervoPages('<h2>Cap 1</h2><p>A</p><page><h2>Cap 2</h2><p>B</p>', 'dossier');
    assert.equal(book.length, 2);
    assert.equal(book[0].title, 'Cap 1');
    assert.equal(book[1].title, 'Cap 2');

    const card = splitAcervoPages('<h1>Frente</h1><p>Texto</p><h1>Verso</h1><p>Segredo</p>', 'card');
    assert.equal(card.length, 2);
    assert.equal(card[0].title, 'Frente');
    assert.equal(card[1].title, 'Verso');
});
