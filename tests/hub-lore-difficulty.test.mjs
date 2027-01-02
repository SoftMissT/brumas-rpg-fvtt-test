// Grimório: aba Dificuldade, aba Lore, boas-vindas e ligações. Leitura estática dos arquivos (sem o Foundry).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { DIFFICULTY_LEVELS, ODDS_BANDS } from '../module/rules/difficulty.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(ROOT, file), 'utf8');
const LANG_FILES = ['lang/pt-br.json', 'lang/en.json', 'lang/es.json', 'lang/ja.json'];
const LANGS = LANG_FILES.map((file) => JSON.parse(read(file)));

/** Whether a dotted key (BRUMAS.Difficulty.Band.risky) exists in a parsed lang file. */
function hasKey(tree, dotted) {
    return dotted.split('.').reduce((node, part) => (node && typeof node === 'object' ? node[part] : undefined), tree) !== undefined;
}

/** The tab keys declared in HUB_TAB_KEYS, read from the sheet source. */
function declaredTabKeys(sheet) {
    const block = sheet.match(/const HUB_TAB_KEYS = Object\.freeze\(\[([\s\S]*?)\]\);/);
    assert.ok(block, 'HUB_TAB_KEYS constant exists');
    return [...block[1].matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
}

test('dynamic i18n keys used by the Difficulty and Lore tabs exist in all four languages', () => {
    const sheet = read('module/sheets/grimorio-hub-sheet.mjs');
    const keys = [
        ...DIFFICULTY_LEVELS.flatMap((level) => [
            `BRUMAS.Difficulty.Level.${level.key}.name`,
            `BRUMAS.Difficulty.Level.${level.key}.description`,
        ]),
        ...ODDS_BANDS.map((band) => `BRUMAS.Difficulty.Band.${band.key}`),
        ...declaredTabKeys(sheet).map((key) => `BRUMAS.Hub.Tab.${key}`),
        'BRUMAS.Missions.Visibility.public',
        'BRUMAS.Missions.Visibility.gmOnly',
    ];
    for (const key of keys) {
        LANGS.forEach((lang, index) => {
            assert.ok(hasKey(lang, key), `${LANG_FILES[index]} is missing ${key}`);
        });
    }
});

test('hub tab keys come from one constant and the old hard-coded lists are gone', () => {
    const sheet = read('module/sheets/grimorio-hub-sheet.mjs');
    const keys = declaredTabKeys(sheet);
    assert.deepEqual(
        [...keys].sort(),
        ['acervo', 'diary', 'difficulty', 'dossier', 'lore', 'missions', 'rules', 'shop', 'vault']
    );
    assert.doesNotMatch(sheet, /\['rules', 'diary', 'missions'/);
    assert.match(sheet, /HUB_TAB_KEYS\.includes\(this\._activeTab\)/);
    assert.match(sheet, /HUB_TAB_KEYS\.includes\(next\)/);
    for (const key of keys) {
        assert.match(sheet, new RegExp(`key: '${key}',`), `nav entry for tab ${key}`);
        const flag = `is${key.charAt(0).toUpperCase()}${key.slice(1)}`;
        assert.match(read('templates/app/grimorio-hub.hbs'), new RegExp(`\\{\\{#if ${flag}\\}\\}`), `template section ${flag}`);
    }
});

test('Escape yields to the welcome splash, and the splash is wired to ready and the topbar', () => {
    const sheet = read('module/sheets/grimorio-hub-sheet.mjs');
    const entry = read('module/brumas.mjs');
    const splash = read('module/fx/welcome-splash.mjs');
    const template = read('templates/app/grimorio-hub.hbs');
    assert.match(sheet, /if \(isWelcomeSplashOpen\(\)\) return;/);
    assert.match(splash, /export function isWelcomeSplashOpen\(\)/);
    assert.match(splash, /!root\.dataset\.closing/);
    assert.match(entry, /import \{ maybeShowWelcomeSplash \} from '\.\/fx\/welcome-splash\.mjs';/);
    assert.match(entry, /Hooks\.once\('ready'[\s\S]*maybeShowWelcomeSplash\(\);[\s\S]*\}\);/);
    assert.match(template, /data-action="showWelcome"/);
    assert.match(sheet, /showWelcome: BrumasGrimorioHubSheet\.#onShowWelcome/);
    assert.match(sheet, /showWelcomeSplash\(\{ remember: false \}\)/);
});

test('difficultyLevels is a hidden world setting, and the journal hooks refresh an open hub', () => {
    const entry = read('module/brumas.mjs');
    assert.match(
        entry,
        /game\.settings\.register\(SYSTEM_ID,\s*'difficultyLevels',\s*\{[\s\S]*?scope: 'world'[\s\S]*?config: false[\s\S]*?type: Object[\s\S]*?default: \{\}[\s\S]*?onChange: refreshOpenGrimorioHub/
    );
    for (const hook of [
        'createJournalEntry',
        'updateJournalEntry',
        'deleteJournalEntry',
        'createJournalEntryPage',
        'updateJournalEntryPage',
        'deleteJournalEntryPage',
        'createFolder',
        'updateFolder',
        'deleteFolder',
    ]) {
        assert.match(entry, new RegExp(`'${hook}'`), `hook ${hook}`);
    }
});

test('players cannot create lore, edit levels, or change lore entries', () => {
    const sheet = read('module/sheets/grimorio-hub-sheet.mjs');
    const template = read('templates/app/grimorio-hub.hbs');
    assert.match(sheet, /static async #onCreateLoreEntry\(\) \{\s*if \(!game\.user\?\.isGM\) return;/);
    assert.match(sheet, /static async #onToggleLoreVisibility\(event, target\) \{\s*if \(!game\.user\?\.isGM\) return;/);
    assert.match(sheet, /static async #onDeleteLoreEntry\(event, target\) \{\s*if \(!game\.user\?\.isGM\) return;/);
    assert.match(sheet, /static async #onEditDifficultyLevels\(\) \{\s*if \(!game\.user\?\.isGM\) return;/);
    // The Lore folder is created only from the GM create action, never from a render.
    assert.equal((sheet.match(/await ensureLoreFolder\(\)/g) ?? []).length, 1);
    assert.match(template, /\{\{#if isGM\}\}\s*<button type="button" class="brumas-btn brumas-btn--primary brumas-btn--xs" data-action="createLoreEntry">/);
    assert.match(template, /\{\{#if isGM\}\}\s*<button type="button" class="brumas-btn brumas-btn--ghost brumas-btn--xs" data-action="editDifficultyLevels">/);
});

test('new styles: nav tabs keep their height, the table scrolls in its own box, no !important', () => {
    const css = read('styles/brumas.css');
    const marker = css.indexOf('Grimório: Dificuldade Atribuída, Lore do Mundo e nav com oito abas');
    assert.ok(marker > 0, 'new CSS block exists');
    const block = css.slice(marker);
    assert.doesNotMatch(block, /!important/);
    assert.match(block, /\.brumas-hub-nav > \.brumas-hub-nav-btn \{\s*flex-shrink: 0;/);
    assert.match(block, /\.brumas-diff-table-wrap \{\s*overflow-x: auto;/);
    assert.match(block, /\.brumas-diff-edit-list \{[\s\S]*?overflow-y: auto;/);
    assert.match(block, /\.brumas-diff-cell--selected \{[\s\S]*?outline: 2px solid var\(--br-focus\);/);
});
