/**
 * Full Brumas RPG Rulebook chapters for the fullscreen Grimorio Hub ("Livro de Regras").
 * Compiled from docs/SISTEMA/*.md via tools/build-codex.mjs.
 * Zero Foundry globals: importable from both the app and Node unit tests.
 */
import { CODEX_MANUAL_CHAPTERS } from './codex-manual.mjs';

export const CODEX_CHAPTERS = CODEX_MANUAL_CHAPTERS;

function normalizeQuery(text) {
    return String(text ?? '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Filter codex chapters by free-text query across titles, parts, summaries and full text
 * (case- and accent-insensitive).
 * @param {string} [query]
 */
export function filterCodexChapters(query = '') {
    const needle = normalizeQuery(query);
    if (!needle) return [...CODEX_CHAPTERS];
    return CODEX_CHAPTERS.filter(
        (ch) =>
            normalizeQuery(ch.title).includes(needle) ||
            normalizeQuery(ch.kicker).includes(needle) ||
            normalizeQuery(ch.summary).includes(needle) ||
            String(ch.searchText ?? '').includes(needle) ||
            (ch.bullets ?? []).some((b) => normalizeQuery(b).includes(needle))
    );
}

/**
 * Group filtered chapters by manual part preserving official reading order.
 * @param {Array<object>} chapters
 * @param {string|null} activeId
 */
export function groupCodexByPart(chapters = [], activeId = null) {
    const groups = [];
    const byPart = new Map();
    for (const ch of chapters) {
        const part = ch.part || ch.kicker || 'Manual';
        if (!byPart.has(part)) {
            const bucket = { part, chapters: [] };
            byPart.set(part, bucket);
            groups.push(bucket);
        }
        byPart.get(part).chapters.push({
            ...ch,
            active: ch.id === activeId,
        });
    }
    return groups;
}
