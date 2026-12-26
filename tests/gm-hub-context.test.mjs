// Real BrumasGrimorioHubSheet._prepareContext, run with a stubbed Foundry global (no Foundry needed): the GM gets no
// deck status, no pending draw and no vault badge; a player keeps them. Each node test file runs in its own process,
// so these globals do not leak into the other suites.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { BRUMAS } from '../module/config.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// Foundry stub: unknown namespaces return a callable stub; the objects the sheet reads are real.
function stub(name) {
    return new Proxy(function () {}, {
        get: (target, prop) => {
            if (prop === 'prototype') return Object.prototype;
            if (prop === Symbol.toPrimitive) return () => '';
            if (prop in target) return target[prop];
            return stub(`${name}.${String(prop)}`);
        },
        apply: () => stub(`${name}()`),
        construct: () => ({}),
    });
}
globalThis.foundry = stub('foundry');
foundry.applications = {
    api: { ApplicationV2: class {}, HandlebarsApplicationMixin: (Base) => Base, DialogV2: stub('DialogV2') },
    apps: stub('apps'),
    ux: { FormDataExtended: class {} },
    instances: new Map(),
};
foundry.utils = stub('utils');
foundry.documents = stub('documents');
globalThis.CONST = { DOCUMENT_OWNERSHIP_LEVELS: { NONE: 0, LIMITED: 1, OBSERVER: 2, OWNER: 3 } };
globalThis.Hooks = { once() {}, on() {}, callAll() {}, call() {} };
globalThis.ui = { notifications: { warn() {}, info() {}, error() {} } };
globalThis.CONFIG = { BRUMAS };
globalThis.window = globalThis;
globalThis.canvas = null;

const journal = [];
const folders = [];
function setUser(isGM) {
    globalThis.game = {
        user: { isGM, name: isGM ? 'GM' : 'Jogador' },
        i18n: {
            lang: 'pt-BR',
            localize: (key) => `[${key}]`,
            format: (key, data) => `[${key}]${JSON.stringify(data ?? {})}`,
        },
        journal: { contents: journal, get: () => undefined },
        folders: { contents: folders },
        settings: {
            get: (system, key) => (key === 'missions' || key === 'dossier' ? [] : undefined),
            set: async () => {},
        },
        packs: { contents: [] },
        actors: { contents: [], find: () => undefined, get: () => undefined },
        // No world decks in this stub: the status falls back to the full five-suit total.
        cards: { find: () => null, filter: () => [], contents: [] },
        brumas: undefined,
    };
}

const { BrumasGrimorioHubSheet } = await import(pathToFileURL(join(ROOT, 'module/sheets/grimorio-hub-sheet.mjs')).href);
const prepare = BrumasGrimorioHubSheet.prototype._prepareContext;
const hubAt = (tab) => ({ _query: '', _activeTab: tab, _activeChapter: undefined, _missionFilter: 'all', _dossierFilter: 'all', _actor: null, _difficulty: { level: 4, dice: 6 } });

test('hub vault context: the GM has no deck status, no pending draws and no vault badge', async () => {
    setUser(true);
    const ctx = await prepare.call(hubAt('vault'));
    assert.equal(ctx.isVault, true);
    assert.equal(ctx.deck, null, 'the GM context carries no deck status');
    assert.equal(ctx.canDrawPending, false);
    assert.equal(ctx.pendingCount, 0);
    assert.equal(ctx.tabs.find((tab) => tab.key === 'vault').badge, null, 'no vault badge for the GM');
    assert.equal(ctx.cardRuleGroups.length, 5, 'the GM gets the five-suit rules catalog');
    assert.equal(ctx.cardRuleGroups.reduce((sum, group) => sum + group.cards.length, 0), 25);
});

test('hub vault context: a player keeps the deck status and the vault badge', async () => {
    setUser(false);
    const ctx = await prepare.call(hubAt('vault'));
    assert.ok(ctx.deck, 'the player context carries the deck status');
    assert.equal(ctx.deck.total, 25);
    assert.equal(ctx.tabs.find((tab) => tab.key === 'vault').badge, `${ctx.deck.available}/${ctx.deck.total}`);
    assert.equal(ctx.cardRuleGroups.length, 5, 'players read the same catalog');
});
