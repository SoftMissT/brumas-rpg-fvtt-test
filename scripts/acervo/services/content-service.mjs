/**
 * ContentService: single access point (D4b) for Conteúdo body/annotations and CRUD over JournalEntry.
 * Pure helpers run in Node tests; Foundry document operations guard on game.journal.
 */
import { ACERVO_SUBTYPE } from '../data/conteudo-model.mjs';
import { ownershipForVisibility, visibilityFromEntry } from './visibility-service.mjs';

function normalizeSearchText(value) {
    return String(value ?? '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
}

export function getConteudoPage(entry) {
    if (!entry) return null;
    if (entry.type === ACERVO_SUBTYPE) return entry;
    const pages = entry.pages?.contents ?? entry.pages ?? [];
    for (const page of pages) {
        if (page?.type === ACERVO_SUBTYPE) return page;
    }
    return null;
}

/**
 * Single access function (D4b) for reading Conteúdo body HTML.
 * If body encryption is added later, only this function changes.
 */
export function body(conteudo) {
    const page = getConteudoPage(conteudo);
    const sys = page?.system ?? conteudo?.system ?? conteudo ?? {};
    return String(sys.body ?? '');
}

/**
 * Single access function (D4b) for reading Conteúdo GM annotations HTML.
 */
export function annotations(conteudo) {
    const page = getConteudoPage(conteudo);
    const sys = page?.system ?? conteudo?.system ?? conteudo ?? {};
    return String(sys.annotations ?? '');
}

export function listContents(journalCollection = globalThis.game?.journal) {
    const entries = journalCollection?.contents ?? Array.from(journalCollection ?? []);
    return entries.filter((entry) => Boolean(getConteudoPage(entry)));
}

export function getContent(id, journalCollection = globalThis.game?.journal) {
    const entry = journalCollection?.get?.(id) ?? null;
    return getConteudoPage(entry) ? entry : null;
}

export function filterContents(entries, { query = '', contentType = '', tag = '' } = {}) {
    const q = normalizeSearchText(query);
    const typeFilter = String(contentType ?? '').trim();
    const tagFilter = normalizeSearchText(tag);
    return entries.filter((entry) => {
        const page = getConteudoPage(entry);
        const sys = page?.system ?? {};
        if (typeFilter && sys.contentType !== typeFilter) return false;
        const tags = Array.isArray(sys.tags) ? sys.tags : [];
        if (tagFilter && !tags.some((t) => normalizeSearchText(t) === tagFilter)) return false;
        if (!q) return true;
        const haystack = [entry.name, sys.systemName, ...tags].map(normalizeSearchText).join(' ');
        return haystack.includes(q);
    });
}

export async function createContent(data = {}, journalClass = globalThis.JournalEntry) {
    const name = String(data.name ?? '').trim();
    const bodyHtml = String(data.body ?? '');
    if (!name) throw new Error('Conteúdo name is required');
    if (!bodyHtml.trim()) throw new Error('Conteúdo body is required');
    const visibility = data.visibility ?? 'gmOnly';
    const playerIds = Array.isArray(data.playerIds) ? data.playerIds : [];
    const ownership = ownershipForVisibility(visibility, playerIds);
    return journalClass.create({
        name,
        ownership,
        pages: [
            {
                name,
                type: ACERVO_SUBTYPE,
                system: {
                    presentation: data.presentation ?? 'standard',
                    theme: data.theme ?? 'gold',
                    contentType: data.contentType ?? 'document',
                    icon: data.icon ?? '',
                    markerColor: data.markerColor ?? '#e2bd6c',
                    systemName: data.systemName ?? '',
                    tags: Array.isArray(data.tags) ? data.tags : [],
                    commands: Array.isArray(data.commands) ? data.commands : [],
                    pinned: Boolean(data.pinned),
                    hidden: visibility === 'hidden',
                    visibility,
                    playerIds,
                    body: bodyHtml,
                    annotations: String(data.annotations ?? ''),
                    puzzles: Array.isArray(data.puzzles) ? data.puzzles : [],
                    secrets: data.secrets ?? {},
                    device: data.device ?? {},
                    legacyId: String(data.legacyId ?? ''),
                },
            },
        ],
    });
}

export async function updateContent(entry, patch = {}) {
    const page = getConteudoPage(entry);
    if (!page) throw new Error('Entry is not an Acervo Conteúdo');
    const updates = {};
    if (patch.name !== undefined) updates.name = String(patch.name).trim();
    const nextVisibility = patch.visibility ?? visibilityFromEntry(entry);
    const nextPlayers = patch.playerIds ?? page.system?.playerIds ?? [];
    if (patch.visibility !== undefined || patch.playerIds !== undefined) {
        updates.ownership = ownershipForVisibility(nextVisibility, nextPlayers);
    }
    if (Object.keys(updates).length > 0) await entry.update(updates);

    const sysPatch = {};
    for (const key of [
        'presentation',
        'theme',
        'contentType',
        'icon',
        'markerColor',
        'systemName',
        'tags',
        'commands',
        'pinned',
        'body',
        'annotations',
        'puzzles',
        'secrets',
        'device',
        'puzzleState',
        'legacyId',
    ]) {
        if (patch[key] !== undefined) sysPatch[`system.${key}`] = patch[key];
    }
    if (patch.visibility !== undefined) {
        sysPatch['system.visibility'] = nextVisibility;
        sysPatch['system.hidden'] = nextVisibility === 'hidden';
    }
    if (patch.playerIds !== undefined) sysPatch['system.playerIds'] = nextPlayers;
    if (patch.name !== undefined) sysPatch.name = String(patch.name).trim();
    if (Object.keys(sysPatch).length > 0) await page.update(sysPatch);
    return entry;
}

export async function deleteContent(entry) {
    if (!entry) return null;
    return entry.delete();
}
