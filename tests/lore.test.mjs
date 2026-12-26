// Lore do Mundo (aba Lore do Grimório): regras puras de pasta, visibilidade, imagem, linhas e busca.
import test from 'node:test';
import assert from 'node:assert/strict';

import {
    LORE_ROLE,
    OWNERSHIP,
    buildLoreEntryData,
    filterLoreRows,
    isLoreFolder,
    loreFolderFlags,
    normalizeLoreDraft,
    nextVisibility,
    ownershipDefaultFor,
    parseLoreImage,
    sortLoreRows,
    toLoreRow,
    visibilityFromOwnership,
} from '../module/rules/lore.mjs';

test('isLoreFolder: só pasta de JournalEntry com a flag do sistema', () => {
    const flagged = { type: 'JournalEntry', flags: loreFolderFlags() };
    assert.equal(LORE_ROLE, 'lore');
    assert.equal(isLoreFolder(flagged), true);
    assert.equal(isLoreFolder({ type: 'Item', flags: loreFolderFlags() }), false);
    assert.equal(isLoreFolder({ type: 'JournalEntry', flags: {} }), false);
    assert.equal(isLoreFolder({ type: 'JournalEntry', flags: { 'brumas-rpg': { role: 'other' } } }), false);
    assert.equal(isLoreFolder(null), false);
    assert.equal(isLoreFolder(undefined), false);
});

test('visibilidade <-> ownership.default: público = OBSERVER, só Mestre = NONE', () => {
    assert.equal(ownershipDefaultFor('public'), OWNERSHIP.OBSERVER);
    assert.equal(ownershipDefaultFor('gmOnly'), OWNERSHIP.NONE);
    assert.equal(visibilityFromOwnership(OWNERSHIP.OBSERVER), 'public');
    assert.equal(visibilityFromOwnership(OWNERSHIP.OWNER), 'public');
    assert.equal(visibilityFromOwnership(OWNERSHIP.LIMITED), 'gmOnly');
    assert.equal(visibilityFromOwnership(OWNERSHIP.NONE), 'gmOnly');
    assert.equal(visibilityFromOwnership(undefined), 'gmOnly');
    assert.equal(nextVisibility('public'), 'gmOnly');
    assert.equal(nextVisibility('gmOnly'), 'public');
});

test('parseLoreImage: vazio ok, http(s) validado, caminho do sistema aceito, lixo recusado', () => {
    assert.deepEqual(parseLoreImage('   '), { src: '' });
    assert.deepEqual(parseLoreImage(undefined), { src: '' });
    assert.deepEqual(parseLoreImage('https://example.com/mapa.webp'), { src: 'https://example.com/mapa.webp' });
    assert.deepEqual(parseLoreImage('systems/brumas-rpg/assets/branding/logo.webp'), {
        src: 'systems/brumas-rpg/assets/branding/logo.webp',
    });
    assert.deepEqual(parseLoreImage('icons/svg/book.svg'), { src: 'icons/svg/book.svg' });
    assert.equal(parseLoreImage('javascript:alert(1)'), null);
    assert.equal(parseLoreImage('https://'), null);
    assert.equal(parseLoreImage('../../secreto.png'), null);
    assert.equal(parseLoreImage('C:/Users/x.png'), null);
    assert.equal(parseLoreImage('<img src=x onerror=1>'), null);
});

test('parseLoreImage: caminhos codificados e com pontuação do Foundry são aceitos sem perder o que o Mestre digitou', () => {
    assert.deepEqual(parseLoreImage('worlds/minha-campanha/My%20Map.webp'), {
        src: 'worlds/minha-campanha/My%20Map.webp',
    });
    assert.deepEqual(parseLoreImage("worlds/x/Mapa, do 'Porto' + Norte & Sul.png"), {
        src: "worlds/x/Mapa, do 'Porto' + Norte & Sul.png",
    });
    assert.deepEqual(parseLoreImage('worlds/x/Mapa (2).webp?v=3#topo'), { src: 'worlds/x/Mapa (2).webp?v=3#topo' });
    assert.equal(parseLoreImage('worlds\\x\\mapa.webp'), null, 'barra invertida recusada');
    assert.equal(parseLoreImage('mapa\u0007.webp'), null, 'caractere de controle recusado');
});

test('normalizeLoreDraft: nome obrigatório e cortado, visibilidade padrão só Mestre', () => {
    assert.deepEqual(normalizeLoreDraft({ name: '  Vila do Norte  ', visibility: 'public', image: '' }), {
        ok: true,
        draft: { name: 'Vila do Norte', visibility: 'public', src: '' },
    });
    assert.deepEqual(normalizeLoreDraft({ name: 'X'.repeat(200) }).draft.name.length, 80);
    assert.deepEqual(normalizeLoreDraft({ name: 'Mapa', visibility: 'hack' }).draft.visibility, 'gmOnly');
    assert.deepEqual(normalizeLoreDraft({ name: '   ' }), { ok: false, error: 'name' });
    assert.deepEqual(normalizeLoreDraft({ name: 'Mapa', image: 'javascript:1' }), { ok: false, error: 'image' });
});

test('buildLoreEntryData: página de texto primeiro; imagem só quando há caminho', () => {
    const semImagem = buildLoreEntryData({
        draft: { name: 'Culto', visibility: 'gmOnly', src: '' },
        folderId: 'pasta1',
        textPageName: 'Texto',
    });
    assert.equal(semImagem.folder, 'pasta1');
    assert.deepEqual(semImagem.ownership, { default: OWNERSHIP.NONE });
    assert.equal(semImagem.pages.length, 1);
    assert.equal(semImagem.pages[0].type, 'text');
    assert.equal(semImagem.pages[0].name, 'Texto');
    assert.ok(semImagem.pages.every((page) => page.name));

    const comImagem = buildLoreEntryData({
        draft: { name: 'Mapa', visibility: 'public', src: 'icons/svg/book.svg' },
        folderId: 'pasta1',
        textPageName: '',
    });
    assert.deepEqual(comImagem.ownership, { default: OWNERSHIP.OBSERVER });
    assert.equal(comImagem.pages.length, 2);
    assert.equal(comImagem.pages[0].type, 'text');
    assert.equal(comImagem.pages[0].name, 'Mapa', 'nome da página de texto cai para o nome da entrada');
    assert.equal(comImagem.pages[1].type, 'image');
    assert.equal(comImagem.pages[1].src, 'icons/svg/book.svg');
    assert.ok(comImagem.pages[0].sort < comImagem.pages[1].sort);
});

test('toLoreRow: miniatura é a primeira imagem observável por ordem; páginas ocultas não contam', () => {
    const row = toLoreRow({
        id: 'e1',
        name: 'Porto Cinzento',
        ownership: { default: OWNERSHIP.OBSERVER },
        pages: [
            { type: 'text', sort: 0, observable: true },
            { type: 'image', src: 'segredo.png', sort: 5, observable: false },
            { type: 'image', src: 'mapa-2.png', sort: 20, observable: true },
            { type: 'image', src: 'mapa-1.png', sort: 10, observable: true },
        ],
    });
    assert.equal(row.id, 'e1');
    assert.equal(row.name, 'Porto Cinzento');
    assert.equal(row.visibility, 'public');
    assert.equal(row.isGmOnly, false);
    assert.equal(row.pagesCount, 3, 'página oculta não entra na contagem');
    assert.equal(row.img, 'mapa-1.png', 'primeira imagem pela ordem de sort, nunca a oculta');
});

test('toLoreRow: entrada só do Mestre aparece marcada e sem imagem quando não há imagem', () => {
    const row = toLoreRow({ id: 'e2', name: 'Pistas', ownership: { default: OWNERSHIP.NONE }, pages: [] });
    assert.equal(row.isGmOnly, true);
    assert.equal(row.pagesCount, 0);
    assert.equal(row.img, '');
});

test('filterLoreRows: busca sem acento e sem caixa; vazio devolve tudo', () => {
    const rows = [{ name: 'Ação Oculta' }, { name: 'Vila do Norte' }];
    assert.equal(filterLoreRows(rows, '').length, 2);
    assert.deepEqual(filterLoreRows(rows, 'acao'), [{ name: 'Ação Oculta' }]);
    assert.deepEqual(filterLoreRows(rows, 'VILA'), [{ name: 'Vila do Norte' }]);
    assert.deepEqual(filterLoreRows(rows, 'inexistente'), []);
});

test('sortLoreRows: ordena por nome sem mutar a lista original', () => {
    const rows = [{ name: 'Zeta' }, { name: 'alfa' }, { name: 'Beta' }];
    const sorted = sortLoreRows(rows, 'pt-BR');
    assert.deepEqual(
        sorted.map((r) => r.name),
        ['alfa', 'Beta', 'Zeta']
    );
    assert.equal(rows[0].name, 'Zeta');
});
