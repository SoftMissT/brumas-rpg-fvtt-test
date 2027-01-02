/**
 * VisibilityService: maps the 4 Acervo visibilities (hidden, gmOnly, public, selected)
 * to Foundry JournalEntry ownership + `hidden` flag, resolving selected characters to owner user IDs.
 */

export const ACERVO_VISIBILITIES = Object.freeze(['hidden', 'gmOnly', 'public', 'selected']);
export const OWNERSHIP_NONE = 0;
export const OWNERSHIP_OBSERVER = 2;
export const OWNERSHIP_OWNER = 3;

export function ownershipForVisibility(visibility = 'gmOnly', playerIds = []) {
    if (visibility === 'public') {
        return { default: OWNERSHIP_OBSERVER };
    }
    if (visibility === 'selected') {
        const ownership = { default: OWNERSHIP_NONE };
        for (const uid of playerIds) {
            if (typeof uid === 'string' && uid.trim()) {
                ownership[uid.trim()] = OWNERSHIP_OBSERVER;
            }
        }
        return ownership;
    }
    // hidden and gmOnly both block non-GM ownership
    return { default: OWNERSHIP_NONE };
}

export function visibilityFromEntry(entry) {
    const page = entry?.pages?.contents?.[0] ?? entry?.pages?.[0] ?? null;
    const sys = page?.system ?? {};
    if (sys.hidden || sys.visibility === 'hidden') return 'hidden';
    const def = entry?.ownership?.default ?? OWNERSHIP_NONE;
    if (def >= OWNERSHIP_OBSERVER) return 'public';
    const hasSpecificUser = Object.entries(entry?.ownership ?? {}).some(
        ([k, lvl]) => k !== 'default' && Number(lvl) >= OWNERSHIP_OBSERVER
    );
    if (sys.visibility === 'selected' || hasSpecificUser) return 'selected';
    return 'gmOnly';
}

export function userIdsFromCharacters(actors = [], users = []) {
    const userSet = new Set();
    const nonGmUsers = users.filter((u) => u && !u.isGM);
    for (const actor of actors) {
        if (!actor) continue;
        for (const user of nonGmUsers) {
            const level = actor.ownership?.[user.id] ?? actor.ownership?.default ?? 0;
            if (level >= OWNERSHIP_OWNER) userSet.add(user.id);
        }
    }
    return [...userSet];
}

export function canViewContent(entry, user) {
    if (!entry || !user) return false;
    const page = entry.pages?.contents?.[0] ?? entry.pages?.[0] ?? null;
    const sys = page?.system ?? {};
    if (sys.hidden) return false;
    if (user.isGM) return true;
    const vis = visibilityFromEntry(entry);
    if (vis === 'hidden' || vis === 'gmOnly') return false;
    if (vis === 'public') return true;
    const level = entry.ownership?.[user.id] ?? entry.ownership?.default ?? 0;
    return level >= OWNERSHIP_OBSERVER;
}
