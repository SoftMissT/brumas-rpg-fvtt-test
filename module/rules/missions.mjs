/**
 * Pure Mission Board helpers for the fullscreen Grimório Hub ("Missões").
 * Zero Foundry globals: 100% unit-testable in Node.
 */
export const MISSION_STATUSES = Object.freeze(['active', 'completed', 'archived']);
export const MISSION_VISIBILITIES = Object.freeze(['public', 'gmOnly']);
/**
 * Normalize a raw mission entry into a safe, predictable record.
 * @param {object} raw
 */
export function normalizeMission(raw = {}) {
    const id = String(raw.id ?? '').trim() || `mission-${Date.now()}`;
    const title = String(raw.title ?? '').trim() || 'Nova Missão';
    const status = MISSION_STATUSES.includes(raw.status) ? raw.status : 'active';
    const visibility = MISSION_VISIBILITIES.includes(raw.visibility) ? raw.visibility : 'public';
    const summary = String(raw.summary ?? '').trim();
    const reward = String(raw.reward ?? '').trim();
    const rawObjectives = Array.isArray(raw.objectives) ? raw.objectives : [];
    const objectives = rawObjectives
        .map((obj) => {
            if (typeof obj === 'string') {
                const text = obj.trim();
                return text
                    ? {
                          text,
                          done: false,
                      }
                    : null;
            }
            const text = String(obj?.text ?? '').trim();
            return text
                ? {
                      text,
                      done: Boolean(obj.done),
                  }
                : null;
        })
        .filter(Boolean);
    return {
        id,
        title,
        status,
        visibility,
        summary,
        reward,
        objectives,
        updatedAt: Number.isFinite(Number(raw.updatedAt)) ? Number(raw.updatedAt) : Date.now(),
    };
}
/**
 * Filter missions according to user role and optional status filter.
 * Players NEVER see `gmOnly` missions.
 * @param {readonly object[]} missions
 * @param {{ isGM?: boolean, status?: string }} options
 */
export function filterMissionsForUser(missions = [], { isGM = false, status = 'all' } = {}) {
    return missions
        .map((m) => normalizeMission(m))
        .filter((m) => isGM || m.visibility === 'public')
        .filter((m) => status === 'all' || m.status === status);
}
/** Insert or replace a mission by id, returning a new array. */
export function upsertMission(missions = [], draft = {}) {
    const entry = normalizeMission(draft);
    const list = missions.map((m) => normalizeMission(m));
    const idx = list.findIndex((m) => m.id === entry.id);
    if (idx === -1) return [entry, ...list];
    list[idx] = entry;
    return list;
}
/** Toggle a single objective checkbox on a mission by id + objective index. */
export function toggleMissionObjective(missions = [], missionId, objectiveIndex) {
    return missions.map((raw) => {
        const mission = normalizeMission(raw);
        if (mission.id !== missionId) return mission;
        const objectives = mission.objectives.map((obj, idx) =>
            idx === objectiveIndex
                ? {
                      ...obj,
                      done: !obj.done,
                  }
                : obj
        );
        return {
            ...mission,
            objectives,
            updatedAt: Date.now(),
        };
    });
}
/** Remove a mission by id, returning a new array. */
export function deleteMission(missions = [], missionId) {
    return missions.map((m) => normalizeMission(m)).filter((m) => m.id !== missionId);
}
