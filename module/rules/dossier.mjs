/**
 * Pure Dossier helpers for the fullscreen Grimorio Hub ("Dossie": NPCs, Factions, Locations, Clues).
 * Zero Foundry globals: 100% unit-testable in Node.
 */

export const DOSSIER_KINDS = Object.freeze(['npc', 'faction', 'location', 'clue']);
export const DOSSIER_VISIBILITIES = Object.freeze(['public', 'gmOnly']);

function normalizeText(value) {
    return String(value ?? '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Normalize a raw dossier entry into a safe, predictable record.
 * @param {object} raw
 */
export function normalizeDossierEntry(raw = {}) {
    const id = String(raw.id ?? '').trim() || `dossier-${Date.now()}`;
    const kind = DOSSIER_KINDS.includes(raw.kind) ? raw.kind : 'npc';
    const name = String(raw.name ?? '').trim() || 'Registro sem nome';
    const subtitle = String(raw.subtitle ?? '').trim();
    const faction = String(raw.faction ?? '').trim();
    const img = String(raw.img ?? '').trim();
    const visibility = DOSSIER_VISIBILITIES.includes(raw.visibility) ? raw.visibility : 'gmOnly';
    const summary = String(raw.summary ?? '').trim();
    const linkedActorId = String(raw.linkedActorId ?? '').trim();
    return {
        id,
        kind,
        name,
        subtitle,
        faction,
        img,
        visibility,
        summary,
        linkedActorId,
        updatedAt: Number.isFinite(Number(raw.updatedAt)) ? Number(raw.updatedAt) : Date.now(),
    };
}

/**
 * Filter dossier entries by user role, kind and free-text query.
 * Players NEVER see `gmOnly` entries.
 * @param {readonly object[]} entries
 * @param {{ isGM?: boolean, kind?: string, query?: string }} [options]
 */
export function filterDossierForUser(
    entries = [],
    { isGM = false, kind = 'all', query = '' } = {}
) {
    const needle = normalizeText(query);
    return entries
        .map((entry) => normalizeDossierEntry(entry))
        .filter((entry) => isGM || entry.visibility === 'public')
        .filter((entry) => kind === 'all' || entry.kind === kind)
        .filter((entry) => {
            if (!needle) return true;
            return (
                normalizeText(entry.name).includes(needle) ||
                normalizeText(entry.subtitle).includes(needle) ||
                normalizeText(entry.faction).includes(needle) ||
                normalizeText(entry.summary).includes(needle)
            );
        });
}

/** Insert or update a dossier entry by id, returning a new array. */
export function upsertDossierEntry(entries = [], draft = {}) {
    const entry = normalizeDossierEntry(draft);
    const list = entries.map((item) => normalizeDossierEntry(item));
    const idx = list.findIndex((item) => item.id === entry.id);
    if (idx === -1) return [entry, ...list];
    list[idx] = entry;
    return list;
}

/** Remove a dossier entry by id, returning a new array. */
export function deleteDossierEntry(entries = [], entryId) {
    return entries.map((item) => normalizeDossierEntry(item)).filter((item) => item.id !== entryId);
}
