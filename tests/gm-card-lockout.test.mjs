// GM card lockout (operator rule, 2026-12-26): the GM never sees, draws, shuffles, deals or counts the Extra Action
// Cards. The GM gets only the read-only rules catalog. Players keep every card feature.
// Static guards read the sources; view models are pure; render checks compile the real templates with Foundry's own
// Handlebars and are skipped (with a notice) when Foundry is not installed on this machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { BRUMAS } from '../module/config.mjs';
import { EXTRA_ACTION_CARDS, buildCardRulesCatalog, cardsPanelView } from '../module/rules/cards.mjs';
import { TALENT_KEYS } from '../module/rules/talents.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// Sources are compared with LF line endings, so a CRLF checkout (core.autocrlf on Windows) reads the same way.
const read = (file) => readFileSync(join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
const readJson = (file) => JSON.parse(readFileSync(join(ROOT, file), 'utf8'));
const CARD_RULES_PARTIAL = 'systems/brumas-rpg/templates/shared/card-rules.hbs';

/** Position of `needle` in `source`; fails the test when it is absent. */
function at(source, needle, label = needle) {
    const index = source.indexOf(needle);
    assert.ok(index >= 0, `${label} is missing`);
    return index;
}

/** Every .mjs file under module/ (relative paths, forward slashes). */
function moduleSources(dir = join(ROOT, 'module'), out = []) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) moduleSources(full, out);
        else if (entry.name.endsWith('.mjs')) out.push(relative(ROOT, full).split(sep).join('/'));
    }
    return out;
}

// ---- (i) Static guards ----------------------------------------------------------------------------------------------

test('GM deck controls are gone: no shuffle, recall, open-deck or manual-draw code in the hub, sheets, dock or popup', () => {
    const files = [
        'templates/app/grimorio-hub.hbs',
        'module/sheets/grimorio-hub-sheet.mjs',
        'module/fx/tabletop-deck.mjs',
        'module/sheets/actor-sheet.mjs',
        'templates/actor/character-sheet.hbs',
        'module/sheets/collection-popup.mjs',
        'templates/dialog/collection-popup.hbs',
    ];
    const forbidden = /hubShuffleDeck|hubRecallDeck|hubOpenDeck|canManualDraw|canDrawCard|data-deck-action="(shuffle|recall|openDeck)"|onHubShuffleDeck|onHubRecallDeck|onHubOpenDeck/;
    for (const file of files) {
        assert.doesNotMatch(read(file), forbidden, `${file} still carries a GM deck control`);
    }
    // The popup's manual draw (GM only) is removed with its action and handler.
    assert.doesNotMatch(read('module/sheets/collection-popup.mjs'), /drawCard|onDrawCard/);
    assert.doesNotMatch(read('templates/dialog/collection-popup.hbs'), /drawCard/);
});

test('the GM deck functions are removed from the module (no shuffle, recall or deck-sheet opener anywhere)', () => {
    const extraDeck = read('module/cards/extra-deck.mjs');
    for (const name of ['shuffleWorldDeck', 'recallWorldDeck', 'openExtraActionDeckSheet']) {
        assert.doesNotMatch(extraDeck, new RegExp(`export (async )?function ${name}\\b`), `${name} is still exported`);
        for (const file of moduleSources()) {
            assert.doesNotMatch(read(file), new RegExp(`\\b${name}\\b`), `${file} still references ${name}`);
        }
    }
    // The internal recall on exhaustion (drawTopCardSilentGM) is not a GM button and stays.
    assert.match(extraDeck, /export async function drawTopCardSilentGM/);
    assert.match(extraDeck, /await deck\.recall\(\{/);
});

test('dock: the GM gets no canvas deck at all (the guard runs before any element is built)', () => {
    const dock = read('module/fx/tabletop-deck.mjs');
    const guard = at(dock, 'if (game.user?.isGM) {\n        document.getElementById(DOCK_ID)?.remove();', 'dock GM guard');
    const build = at(dock, "host = document.createElement('aside');", 'dock element creation');
    assert.ok(guard < build, 'the GM guard must come before the dock is created');
    assert.ok(dock.indexOf('lastMarkup = null;') < build, 'a stale GM-side markup is reset before any rebuild');
    // Players keep the dock: the pending draw and the counters are still built for them.
    assert.match(dock, /const hasPending = pending\.length > 0;/);
    assert.match(dock, /brumas-deck-counter/);
});

test('card lockout is wired from init (its behaviour is executed in tests/card-lockout.test.mjs)', () => {
    assert.match(read('module/fx/card-lockout.mjs'), /export function installCardLockout\(\)/);
    const entry = read('module/brumas.mjs');
    assert.match(entry, /import \{ installCardLockout \} from '\.\/fx\/card-lockout\.mjs';/);
    const init = entry.slice(entry.indexOf("Hooks.once('init'"), entry.indexOf("Hooks.once('ready'"));
    assert.match(init, /installCardLockout\(\);/, 'the lockout is installed from init, not ready');
});

test('the GM never reveals, draws, plays or discards a card: each entry point refuses first', () => {
    const fx = read('module/fx/tabletop-fx.mjs');
    const reveal = at(fx, 'if (game.user?.isGM) return null;', 'promptEarnedCard GM refusal');
    assert.ok(reveal < at(fx, 'await requestDrawFromWorldDeck(talent);', 'silent draw'), 'refusal precedes any draw');
    assert.match(fx, /if \(!access\.canReveal\) return null;/, 'the existing reveal gate is kept');

    const actor = read('module/documents/actor.mjs');
    for (const [method, next] of [
        ['async drawExtraCard(talent) {', "if (this.type !== 'character') throw new Error(i18n.localize('BRUMAS.Error.characterOnly'));"],
        ['async playExtraCard(index) {', "if (this.type !== 'character') throw new Error(i18n.localize('BRUMAS.Error.characterOnly'));"],
        ['async discardExtraCard(index) {', 'const hand = [...(this.system.cards ?? [])];'],
    ]) {
        const start = at(actor, method, method);
        const guard = actor.indexOf('if (game.user?.isGM) {', start);
        assert.ok(guard > start && guard < actor.indexOf(next, start), `${method} refuses the GM before its work`);
    }

    const hub = read('module/sheets/grimorio-hub-sheet.mjs');
    assert.match(hub, /static async #onHubDrawCard\(\) \{\s*\/\/[^\n]*\n\s*if \(game\.user\?\.isGM\) return;/);
});

test('hub context: the GM gets no deck status, no pending draws and no vault badge', () => {
    const hub = read('module/sheets/grimorio-hub-sheet.mjs');
    assert.match(hub, /const deck = isGM \? null : getDeckStatus\(\);/);
    assert.match(hub, /const pendingDraws = isGM \? \[\] : \(actor\?\.system\?\.pendingCardDraws \?\? \[\]\);/);
    assert.match(hub, /badge: isGM\s*\?\s*null/);
    assert.match(hub, /cardRuleGroups = buildCardRulesCatalog\(CONFIG\.BRUMAS\)/);
    assert.match(hub, /cardRuleGroups,\n/);
});

test('character sheet and popup: the GM Cartas tab is the rules catalog, with no count and no hand', () => {
    const sheet = read('module/sheets/actor-sheet.mjs');
    assert.match(sheet, /cardsPanelView\(\{\s*isGM,/);
    assert.match(sheet, /const pendingDraws = isGM \? \[\] :/);
    assert.match(sheet, /badge: isGM \? null :/);
    assert.doesNotMatch(sheet, /canManualDrawCard|canDrawCard/);

    const charTpl = read('templates/actor/character-sheet.hbs');
    const gmBranch = at(charTpl, `{{#if isGM}}\n                {{> "${CARD_RULES_PARTIAL}" groups=cardRuleGroups}}`, 'character GM catalog');
    const playerHand = at(charTpl, '<ol class="brumas-hand">', 'character hand');
    assert.ok(gmBranch < playerHand, 'the GM branch replaces the hand, it does not follow it');
    assert.match(charTpl, /\{\{#unless isGM\}\} <span class="brumas-panel-count">\{\{cards\.length\}\}\/\{\{cardHandMax\}\}<\/span>\{\{\/unless\}\}/);
    assert.doesNotMatch(charTpl, /canManualDrawCard|canDrawCard|drawGm/);

    const popup = read('module/sheets/collection-popup.mjs');
    assert.match(popup, /cardsPanelView\(\{\s*isGM,/);
    assert.match(popup, /count: isGM \? null : cards\.length,/);
    const popupTpl = read('templates/dialog/collection-popup.hbs');
    assert.ok(
        at(popupTpl, `{{#if isGM}}\n      {{> "${CARD_RULES_PARTIAL}" groups=cardRuleGroups}}`) <
            at(popupTpl, '<ol class="brumas-hand brumas-hand--popup">'),
        'the popup shows the catalog to the GM instead of the hand'
    );
});

test('localized keys of the lockout and the rules catalog exist in all four languages', () => {
    const keys = ['BRUMAS.Lockout.restricted', 'BRUMAS.Deck.rulesTitle', 'BRUMAS.Deck.rulesHint'];
    for (const lang of ['en', 'es', 'ja', 'pt-br']) {
        const data = readJson(`lang/${lang}.json`);
        for (const key of keys) {
            const value = key.split('.').reduce((node, part) => node?.[part], data);
            assert.equal(typeof value, 'string', `${lang}: ${key} is missing`);
            assert.ok(value.trim().length > 0, `${lang}: ${key} is empty`);
        }
    }
});

// ---- (ii) Pure view models ------------------------------------------------------------------------------------------

test('rules catalog: 25 cards in five suits, in suit order, with localized name and rule text keys', () => {
    const catalog = buildCardRulesCatalog(BRUMAS);
    assert.deepEqual(catalog.map((group) => group.talentKey), [...TALENT_KEYS]);
    assert.equal(catalog.reduce((sum, group) => sum + group.cards.length, 0), 25);
    for (const group of catalog) {
        assert.equal(group.cards.length, 5, `${group.talentKey} has 5 cards`);
        assert.ok(BRUMAS.talents[group.talentKey].label.startsWith('BRUMAS.'));
        assert.equal(group.label, BRUMAS.talents[group.talentKey].label);
        for (const card of group.cards) {
            assert.match(card.name, /^BRUMAS\./, 'name is an i18n key');
            assert.match(card.effect, /^BRUMAS\./, 'effect is an i18n key');
            assert.match(card.faceImg, /^systems\/brumas-rpg\/assets\/cards\/faces\/.+\.webp$/);
        }
    }
    // Only names, rule text and public face art: no hand, count or drawn state can leak through the catalog.
    assert.deepEqual(Object.keys(catalog[0]).sort(), ['cards', 'icon', 'label', 'talentKey']);
    assert.deepEqual(Object.keys(catalog[0].cards[0]).sort(), ['effect', 'faceImg', 'name']);
});

test('GM panel view is identical for any hand and carries no hand data', () => {
    const empty = cardsPanelView({ isGM: true, handIds: [], config: BRUMAS });
    const full = cardsPanelView({ isGM: true, handIds: ['reflexo', 'agilidade', 'determinacao'], config: BRUMAS, canSeeHand: true, freshIndex: 1 });
    const oneCard = cardsPanelView({ isGM: true, handIds: ['sorte'], config: BRUMAS });
    assert.equal(JSON.stringify(full), JSON.stringify(empty), 'the hand must not change the GM view');
    assert.equal(JSON.stringify(oneCard), JSON.stringify(empty));
    assert.equal(empty.rulesOnly, true);
    assert.deepEqual(empty.cards, []);
    assert.deepEqual(empty.cardSlots, [], 'not even empty slots reach the GM');
    assert.deepEqual(empty.ruleGroups, buildCardRulesCatalog(BRUMAS));
});

test('player panel view still carries the hand; the catalog is GM-only in the sheet', () => {
    const player = cardsPanelView({ isGM: false, handIds: ['reflexo'], config: BRUMAS, canSeeHand: true });
    assert.equal(player.rulesOnly, false);
    assert.equal(player.cards.length, 1);
    assert.equal(player.cardSlots.length, 3);
    assert.equal(player.cardSlots[0].name, BRUMAS.extraActionCards.reflexo.label);
    assert.equal(player.ruleGroups, null);
});

test('card catalog covers the same 25 cards as the rules module', () => {
    const named = buildCardRulesCatalog(BRUMAS).flatMap((group) => group.cards.map((card) => card.name));
    const expected = Object.values(EXTRA_ACTION_CARDS).map((card) => BRUMAS.extraActionCards[card.id].label);
    assert.deepEqual([...named].sort(), [...expected].sort());
});

// ---- (iii) Render checks with Foundry's own Handlebars ---------------------------------------------------------------

const FOUNDRY_HANDLEBARS =
    process.env.BRUMAS_FOUNDRY_HANDLEBARS ??
    'D:/Foundry vtt app data/Foundry Virtual Tabletop/resources/app/node_modules/handlebars/dist/cjs/handlebars.js';
const foundryAvailable = existsSync(FOUNDRY_HANDLEBARS);
const renderTest = foundryAvailable ? test : test.skip;
if (!foundryAvailable) {
    console.warn(`gm-card-lockout: render checks skipped, Foundry Handlebars not found at ${FOUNDRY_HANDLEBARS}`);
}

/** Compiles a template with Foundry's Handlebars, `localize` stubbed to show the key, and the shared catalog partial. */
function compiler() {
    const require = createRequire(import.meta.url);
    const Handlebars = require(FOUNDRY_HANDLEBARS);
    const instance = Handlebars.create();
    instance.registerHelper('localize', (key) => `[${key}]`);
    instance.registerPartial(CARD_RULES_PARTIAL, read('templates/shared/card-rules.hbs'));
    return {
        render: (file, context) => instance.compile(read(file))(context),
    };
}

const HUB_BASE = {
    tabs: [],
    query: '',
    actor: null,
    isRules: false,
    isDifficulty: false,
    isDiary: false,
    isLore: false,
    isMissions: false,
    isDossier: false,
    isShop: false,
    isVault: true,
    chapters: [],
    chapterGroups: [],
    journals: [],
    missions: [],
    missionFilters: [],
    dossierEntries: [],
    dossierFilters: [],
    packs: [],
    shop: {},
    loreRows: [],
    loreTotal: 0,
    chaptersCount: 0,
};

renderTest('hub vault: the GM sees the catalog and no deck status, whatever the deck holds', () => {
    const { render } = compiler();
    const catalog = buildCardRulesCatalog(BRUMAS);
    const gm = (deck, extra = {}) =>
        render('templates/app/grimorio-hub.hbs', {
            ...HUB_BASE,
            isGM: true,
            cardRuleGroups: catalog,
            deck,
            canDrawPending: false,
            pendingCount: 0,
            ...extra,
        });
    const gmEmpty = gm({ available: 0, total: 0 });
    const gmLoaded = gm({ available: 3, total: 15 }, { canDrawPending: true, pendingCount: 2 });
    assert.equal(gmLoaded, gmEmpty, 'the deck counters and the pending count must not reach the GM HTML');
    assert.doesNotMatch(gmLoaded, /3 \/ 15/);
    assert.doesNotMatch(gmLoaded, /brumas-hub-deck-panel|brumas-chip--gold/);
    for (const action of ['hubDrawCard', 'hubShuffleDeck', 'hubRecallDeck', 'hubOpenDeck']) {
        assert.ok(!gmLoaded.includes(`data-action="${action}"`), `GM has no ${action}`);
    }
    assert.match(gmLoaded, /brumas-card-rules/, 'the GM reads the rules catalog');
    assert.match(gmLoaded, /class="brumas-card-deck-face" src="systems\/brumas-rpg\/assets\/cards\/faces\//);
    assert.match(gmLoaded, /data-card-deck-next/);
    assert.match(gmLoaded, /data-card-deck-prev/);
    assert.match(gmLoaded, /data-card-deck-pos/);
    for (const group of catalog) {
        assert.ok(gmLoaded.includes(`[${group.label}]`), `suit ${group.talentKey} listed`);
        for (const card of group.cards) assert.ok(gmLoaded.includes(`[${card.name}]`), `card ${card.name} listed`);
    }
});

renderTest('hub vault: a player keeps the deck status and the pending draw, and also reads the catalog', () => {
    const { render } = compiler();
    const player = render('templates/app/grimorio-hub.hbs', {
        ...HUB_BASE,
        isGM: false,
        cardRuleGroups: buildCardRulesCatalog(BRUMAS),
        deck: { available: 3, total: 15 },
        canDrawPending: true,
        pendingCount: 2,
    });
    assert.match(player, /3 \/ 15/);
    assert.match(player, /data-action="hubDrawCard"/);
    assert.match(player, /brumas-hub-deck-panel/);
    assert.match(player, /brumas-card-rules/);
});

renderTest('character sheet Cartas tab: the GM view is the same for any hand; a player still gets the hand', () => {
    const { render } = compiler();
    const catalog = buildCardRulesCatalog(BRUMAS);
    const gmContext = (handIds) => {
        const view = cardsPanelView({ isGM: true, handIds, config: BRUMAS, canSeeHand: false, freshIndex: 0 });
        return {
            isGM: true,
            isTabCards: true,
            cards: view.cards,
            cardSlots: view.cardSlots,
            cardRuleGroups: view.ruleGroups,
            pendingDraws: [],
            hasPendingDraws: false,
            cardHandMax: 3,
            canRevealCards: false,
            canPlay: true,
        };
    };
    const gmEmpty = render('templates/actor/character-sheet.hbs', gmContext([]));
    const gmFull = render('templates/actor/character-sheet.hbs', gmContext(['reflexo', 'sorte', 'determinacao']));
    assert.equal(gmFull, gmEmpty, 'the hand must not change the GM character sheet');
    assert.doesNotMatch(gmEmpty, /brumas-hand-slot|brumas-card-secret|data-action="playCard"|data-action="discardCard"/);
    assert.doesNotMatch(gmEmpty, /data-action="drawCard"/);
    assert.ok(gmEmpty.includes('[BRUMAS.Cards.title]</h2>'), 'the GM Cartas heading carries no count');
    assert.doesNotMatch(gmEmpty, /\[BRUMAS\.Cards\.title\] <span class="brumas-panel-count">/);
    assert.match(gmEmpty, /brumas-card-rules/);
    assert.ok(gmEmpty.includes(`[${catalog[0].cards[0].name}]`));

    const playerView = cardsPanelView({ isGM: false, handIds: ['reflexo'], config: BRUMAS, canSeeHand: true });
    const player = render('templates/actor/character-sheet.hbs', {
        isGM: false,
        isTabCards: true,
        cards: playerView.cards,
        cardSlots: playerView.cardSlots,
        pendingDraws: [],
        hasPendingDraws: false,
        cardHandMax: 3,
        canRevealCards: true,
        canPlay: true,
    });
    assert.match(player, /\[BRUMAS\.Cards\.title\] <span class="brumas-panel-count">1\/3<\/span>/, 'the player sees the hand count');
    assert.match(player, /data-action="playCard" data-index="0"/);
    assert.match(player, /data-action="discardCard" data-index="0"/);
    assert.doesNotMatch(player, /brumas-card-rules/);
});

renderTest('collection popup Cartas section: the GM sees the catalog only, a player keeps the hand', () => {
    const { render } = compiler();
    const gm = (handIds) => {
        const view = cardsPanelView({ isGM: true, handIds, config: BRUMAS });
        return render('templates/dialog/collection-popup.hbs', {
            isCards: true,
            isGM: true,
            tabs: [],
            cards: view.cards,
            cardSlots: view.cardSlots,
            cardRuleGroups: view.ruleGroups,
            canRevealCards: false,
            canPlay: true,
        });
    };
    const gmEmpty = gm([]);
    assert.equal(gm(['reflexo', 'sorte']), gmEmpty, 'the hand must not change the GM popup');
    assert.doesNotMatch(gmEmpty, /data-action="drawCard"|data-action="playCard"|brumas-hand-slot/);
    assert.match(gmEmpty, /brumas-card-rules/);

    const playerView = cardsPanelView({ isGM: false, handIds: ['reflexo'], config: BRUMAS, canSeeHand: true });
    const player = render('templates/dialog/collection-popup.hbs', {
        isCards: true,
        isGM: false,
        tabs: [],
        cards: playerView.cards,
        cardSlots: playerView.cardSlots,
        canRevealCards: true,
        canPlay: true,
    });
    assert.match(player, /data-action="playCard" data-index="0"/);
    assert.doesNotMatch(player, /brumas-card-rules/);
});
