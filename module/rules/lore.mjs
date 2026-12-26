/**
 * Lore do Mundo (Grimório, aba Lore): entradas de Diário (JournalEntry) dentro de uma pasta do mundo marcada
 * com a flag do sistema (`flags.brumas-rpg.role = 'lore'`). Lógica pura, sem globais do Foundry: a sheet do
 * Grimório faz as chamadas ao Foundry e passa aqui apenas dados simples.
 */
import { SYSTEM_ID } from '../config.mjs';

export const LORE_ROLE = 'lore';
export const LORE_VISIBILITIES = Object.freeze(['public', 'gmOnly']);
/** Níveis de CONST.DOCUMENT_OWNERSHIP_LEVELS do Foundry, espelhados aqui para os testes rodarem sem o Foundry. */
export const OWNERSHIP = Object.freeze({ NONE: 0, LIMITED: 1, OBSERVER: 2, OWNER: 3 });

const MAX_NAME_LENGTH = 80;
/** Never valid in an image path: markup, quotes, backslashes, control characters and colons (scheme or drive). */
const UNSAFE_IMAGE_CHARS = /[<>"\\:\u0000-\u001f\u007f]/;

/**
 * Pasta de Lore: pasta de JournalEntry com a flag do sistema. Aceita o Document do Foundry ou dados simples.
 * @param {{ type?: string, flags?: Record<string, any> } | null | undefined} folder
 * @returns {boolean}
 */
export function isLoreFolder(folder) {
    return folder?.type === 'JournalEntry' && folder?.flags?.[SYSTEM_ID]?.role === LORE_ROLE;
}

/** Flags gravadas na pasta de Lore ao criá-la. */
export function loreFolderFlags() {
    return { [SYSTEM_ID]: { role: LORE_ROLE } };
}

/**
 * Visibilidade de uma entrada -> `ownership.default` do JournalEntry.
 * Público = OBSERVER (todos veem a entrada); só Mestre = NONE (ninguém além do GM).
 * @param {'public' | 'gmOnly'} visibility
 * @returns {number}
 */
export function ownershipDefaultFor(visibility) {
    return visibility === 'public' ? OWNERSHIP.OBSERVER : OWNERSHIP.NONE;
}

/**
 * `ownership.default` -> visibilidade. Qualquer nível >= OBSERVER é público; LIMITED e NONE são só Mestre
 * (com LIMITED o jogador vê o nome, mas a lista de Lore só mostra o que ele pode observar).
 * @param {number} level
 * @returns {'public' | 'gmOnly'}
 */
export function visibilityFromOwnership(level) {
    return Number(level) >= OWNERSHIP.OBSERVER ? 'public' : 'gmOnly';
}

/** @param {'public' | 'gmOnly'} current */
export function nextVisibility(current) {
    return current === 'public' ? 'gmOnly' : 'public';
}

/**
 * Valida o caminho ou URL de imagem digitado pelo Mestre. Vazio é válido (sem imagem). URL só http(s).
 * Caminho do Foundry (inclusive codificado, como `My%20Map.webp`, ou com vírgula, apóstrofo, `+`, `&`) é aceito;
 * são recusados `..`, `:` (esquema ou letra de unidade) e marcação ou caracteres de controle.
 * @param {unknown} input
 * @returns {{ src: string } | null} null quando inválido.
 */
export function parseLoreImage(input) {
    const text = String(input ?? '').trim();
    if (!text) return { src: '' };
    if (/^https?:\/\//i.test(text)) {
        try {
            return { src: new URL(text).href };
        } catch {
            return null;
        }
    }
    if (text.includes('..') || UNSAFE_IMAGE_CHARS.test(text)) return null;
    return { src: text };
}

/**
 * Normaliza o formulário "Nova entrada de Lore".
 * @param {{ name?: unknown, visibility?: unknown, image?: unknown }} raw
 * @returns {{ ok: true, draft: { name: string, visibility: 'public' | 'gmOnly', src: string } } | { ok: false, error: 'name' | 'image' }}
 */
export function normalizeLoreDraft(raw = {}) {
    const name = String(raw.name ?? '').trim().slice(0, MAX_NAME_LENGTH);
    if (!name) return { ok: false, error: 'name' };
    const image = parseLoreImage(raw.image);
    if (!image) return { ok: false, error: 'image' };
    const visibility = LORE_VISIBILITIES.includes(raw.visibility) ? raw.visibility : 'gmOnly';
    return { ok: true, draft: { name, visibility, src: image.src } };
}

/**
 * Dados do JournalEntry a criar. Sempre uma página de texto (sort 0, para a folha abrir nela); uma página de
 * imagem (sort 100) só quando há caminho, porque o JournalEntry da v14 não tem campo de imagem próprio.
 * @param {{ draft: { name: string, visibility: string, src: string }, folderId: string, textPageName: string }} args
 */
export function buildLoreEntryData({ draft, folderId, textPageName }) {
    const pages = [
        { name: textPageName || draft.name, type: 'text', text: { content: '' }, sort: 0 },
    ];
    if (draft.src) pages.push({ name: draft.name, type: 'image', src: draft.src, sort: 100 });
    return {
        name: draft.name,
        folder: folderId,
        ownership: { default: ownershipDefaultFor(draft.visibility) },
        pages,
    };
}

/**
 * Entrada de Diário -> linha da lista. `entry.pages` traz `observable` (o usuário pode observar a página);
 * páginas que ele não vê não contam e não viram miniatura, para não vazar conteúdo oculto.
 * @param {{
 *   id?: string, name?: string, ownership?: { default?: number },
 *   pages?: Array<{ type?: string, src?: string | null, sort?: number, observable?: boolean }>
 * }} entry
 */
export function toLoreRow(entry = {}) {
    const pages = (entry.pages ?? [])
        .filter((page) => page && page.observable !== false)
        .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
    const visibility = visibilityFromOwnership(entry.ownership?.default);
    const firstImage = pages.find((page) => page.type === 'image' && page.src);
    return {
        id: entry.id ?? '',
        name: String(entry.name ?? ''),
        visibility,
        isGmOnly: visibility === 'gmOnly',
        pagesCount: pages.length,
        img: firstImage?.src ?? '',
    };
}

/** Minúsculas e sem acento, para busca tolerante (igual à busca do Dossiê). */
function normalizeSearch(value) {
    return String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

/**
 * Filtra as linhas pelo nome (busca do Grimório, sem diferenciar acento nem caixa).
 * @param {Array<{ name: string }>} rows
 * @param {string} query
 */
export function filterLoreRows(rows = [], query = '') {
    const needle = normalizeSearch(query);
    if (!needle) return rows;
    return rows.filter((row) => normalizeSearch(row.name).includes(needle));
}

/**
 * Ordena por nome, respeitando o idioma do mundo.
 * @param {Array<{ name: string }>} rows
 * @param {string} [lang]
 */
export function sortLoreRows(rows = [], lang = 'pt-BR') {
    return [...rows].sort((a, b) => a.name.localeCompare(b.name, lang));
}
