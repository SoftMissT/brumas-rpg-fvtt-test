// Fullscreen Grimório Hub (Keybinding J): Rulebook Codex, Missions CRUD/visibility, wiring.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
    CODEX_CHAPTERS,
    DEFAULT_WORLD_RESOURCE,
    deleteDossierEntry,
    deleteMission,
    filterCodexChapters,
    filterDossierForUser,
    filterMissionsForUser,
    normalizeWorldResourceConfig,
    resolveCustomResourceMax,
    toggleMissionObjective,
    upsertDossierEntry,
    upsertMission,
} from '../module/rules/index.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(ROOT, file), 'utf8');

test('Codex covers the official BrumasRPG Portal topics in order', () => {
    const officialManual = 'https://brumasrpg.com.br/manual-brumasrpg';
    assert.deepEqual(CODEX_CHAPTERS.map(({ sourceUrl }) => sourceUrl), [
        'o-que-e-brumasrpg',
        'teste-de-conflito',
        'rolando-dados',
        'definindo-o-resultado',
        'moedas-do-destino',
        'cartas-de-acoes-extras',
        'criando-personagem-jogador',
        'evolucao-de-personagens-xp',
        'itens-poderes-e-equipamentos',
        'criando-npcs',
        'dados-customizados',
    ].map((slug) => `${officialManual}#${slug}`));
    assert.deepEqual(filterCodexChapters(''), CODEX_CHAPTERS);
    assert.ok(CODEX_CHAPTERS.every((c) => c.html && c.html.length > 100 && c.part && c.number));
});

test('Custom dice chapter shows the official Imgur face images and color GIFs', () => {
    const chapter = CODEX_CHAPTERS.find((c) => c.id === 'custom-dice');
    assert.ok(chapter);
    for (const url of [
        'L4AXGa3_d.png',
        'bKa3Jp9_d.png',
        'Krlh6El_d.png',
        'YoOuU1m_d.png',
        'R3OFmqz.gif',
        'Cpsd4PB.gif',
        'Sk609Ho.gif',
        'coWKh8j.gif',
    ]) {
        assert.ok(chapter.html.includes(`https://i.imgur.com/${url}`), `missing ${url}`);
    }
    assert.match(chapter.html, /class="brumas-codex-inline-icon"[^>]+src="https:\/\/i\.imgur\.com\/L4AXGa3_d\.png/);
    assert.match(chapter.html, /class="brumas-codex-dice-gif"[^>]+src="https:\/\/i\.imgur\.com\/R3OFmqz\.gif"/);
    assert.doesNotMatch(chapter.html, /!\[/, 'raw markdown image syntax in HTML');
});

test('Codex search ignores accents and excludes internal vault connections', () => {
    for (const chapter of CODEX_CHAPTERS) {
        assert.doesNotMatch(chapter.html, /<h[1-6][^>]*>\s*conexões\b|conectado por|saint seiya|\.soul\b/i, chapter.title);
    }
    assert.deepEqual(filterCodexChapters('conectado por'), []);
    assert.deepEqual(filterCodexChapters('cardinal.soul'), []);
    const coins = filterCodexChapters('moedas');
    assert.ok(coins.some((c) => c.id === 'coins'));
    const cards = filterCodexChapters('acoes extras');
    assert.ok(cards.some((c) => c.id === 'cards'));
    const params = filterCodexChapters('nivel de fantasia');
    assert.ok(params.some((c) => c.id === 'character-creation-full'));
    assert.equal(filterCodexChapters('zzzz-inexistente').length, 0);
});

test('manual Markdown sources do not expose editorial vault metadata', () => {
    for (const directory of ['docs/manual', 'docs/SISTEMA']) {
        for (const file of readdirSync(join(ROOT, directory))) {
            if (!file.endsWith('.md')) continue;
            const markdown = read(`${directory}/${file}`);
            assert.doesNotMatch(markdown, /^soul_links:|\.soul(?:\.md)?\b|^>\s*\[!related\]|^##.*\bConexões\s*$|Insira o texto base aqui/im, file);
        }
    }
});

test('Missions CRUD and visibility filter hide gmOnly missions from players', () => {
    let list = [];
    list = upsertMission(list, {
        id: 'm1',
        title: 'Investigar o Porto',
        status: 'active',
        visibility: 'public',
        objectives: ['Falar com o vigia', 'Achar o diário'],
    });
    list = upsertMission(list, {
        id: 'm2',
        title: 'Trama Secreta do Culto',
        status: 'active',
        visibility: 'gmOnly',
        objectives: ['Revelar na sessão 4'],
    });

    const playerView = filterMissionsForUser(list, { isGM: false });
    assert.equal(playerView.length, 1);
    assert.equal(playerView[0].id, 'm1');

    const gmView = filterMissionsForUser(list, { isGM: true });
    assert.equal(gmView.length, 2);

    list = toggleMissionObjective(list, 'm1', 0);
    assert.equal(list.find((m) => m.id === 'm1').objectives[0].done, true);
    assert.equal(list.find((m) => m.id === 'm1').objectives[1].done, false);

    list = deleteMission(list, 'm2');
    assert.equal(list.length, 1);
});

test('Keybinding J and fullscreen Grimório Hub wiring are registered', () => {
    const entry = read('module/brumas.mjs');
    const sheet = read('module/sheets/grimorio-hub-sheet.mjs');
    const css = read('styles/brumas.css');

    assert.match(entry, /game\.keybindings\.register\(SYSTEM_ID,\s*'openGrimorioHub'/);
    assert.match(entry, /key:\s*'KeyJ'/);
    assert.match(entry, /templates\/app\/grimorio-hub\.hbs/);
    assert.match(entry, /game\.settings\.register\(SYSTEM_ID,\s*'dossier'/);
    assert.match(entry, /game\.settings\.register\(SYSTEM_ID,\s*'worldResource'/);
    assert.match(sheet, /brumas-grimorio-fullscreen/);
    assert.match(sheet, /createWorldNpc/);
    assert.match(sheet, /shopBuyPc/);
    assert.match(sheet, /hubConfigureWorldResource/);
    assert.match(css, /\.brumas-grimorio-fullscreen\s*\{[\s\S]*width:\s*100vw;[\s\S]*height:\s*100vh;/);
    assert.match(css, /\.brumas-dossier-portrait\s*\{[\s\S]*object-position:\s*top center;/);
    assert.match(css, /\.brumas-bar-theme--violet/);
});

test('World custom resource config normalizer sanitizes GM settings and resolves max', () => {
    const defaults = normalizeWorldResourceConfig({});
    assert.deepEqual(defaults, DEFAULT_WORLD_RESOURCE);

    const custom = normalizeWorldResourceConfig({
        enabled: true,
        name: '  Cosmo  ',
        abbr: 'cosmo!',
        color: 'cyan',
        defaultMax: 25,
    });
    assert.deepEqual(custom, {
        enabled: true,
        name: 'Cosmo',
        abbr: 'COSMO!',
        color: 'cyan',
        defaultMax: 25,
    });

    const invalid = normalizeWorldResourceConfig({
        enabled: false,
        name: '   ',
        abbr: '',
        color: 'neon-invalid',
        defaultMax: -5,
    });
    assert.equal(invalid.enabled, false);
    assert.equal(invalid.name, DEFAULT_WORLD_RESOURCE.name);
    assert.equal(invalid.abbr, DEFAULT_WORLD_RESOURCE.abbr);
    assert.equal(invalid.color, DEFAULT_WORLD_RESOURCE.color);
    assert.equal(invalid.defaultMax, DEFAULT_WORLD_RESOURCE.defaultMax);

    assert.equal(resolveCustomResourceMax({ actorMax: 18, defaultMax: 10 }), 18);
    assert.equal(resolveCustomResourceMax({ actorMax: 0, defaultMax: 12 }), 12);
    assert.equal(resolveCustomResourceMax({}), DEFAULT_WORLD_RESOURCE.defaultMax);
});

test('Dossier CRUD and visibility filter hide gmOnly entries from players', () => {
    let list = [];
    list = upsertDossierEntry(list, {
        id: 'd1',
        kind: 'npc',
        name: 'Aldren, Guarda da Ponte',
        faction: 'Vigia do Norte',
        visibility: 'public',
    });
    list = upsertDossierEntry(list, {
        id: 'd2',
        kind: 'clue',
        name: 'Selo do Culto',
        visibility: 'gmOnly',
    });

    assert.equal(filterDossierForUser(list, { isGM: false }).length, 1);
    assert.equal(filterDossierForUser(list, { isGM: true }).length, 2);
    assert.equal(filterDossierForUser(list, { isGM: true, kind: 'clue' }).length, 1);
    assert.equal(filterDossierForUser(list, { isGM: true, query: 'vigia' }).length, 1);

    list = deleteDossierEntry(list, 'd2');
    assert.equal(list.length, 1);
});
