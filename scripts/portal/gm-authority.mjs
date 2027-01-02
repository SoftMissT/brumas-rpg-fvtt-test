/**
 * Portal Brumas — GM Authority (`CONFIG.queries` + `User#query`, Foundry v14).
 * Toda gravação sensível iniciada por jogador (voto de XP, troca atômica de itens) passa pelo activeGM.
 */

const QUERY_KEY = 'brumas-rpg.portal';
const handlers = new Map();

export function registerPortalQueryHandler(action, fn) {
    handlers.set(action, fn);
}

export function initGmAuthority() {
    if (typeof CONFIG === 'undefined') return;
    CONFIG.queries = CONFIG.queries ?? {};
    CONFIG.queries[QUERY_KEY] = async (payload = {}, options = {}) => {
        if (!game.user?.isGM) {
            return { ok: false, error: 'gm_required' };
        }
        const fn = handlers.get(payload.action);
        if (!fn) return { ok: false, error: `unknown_action:${payload.action}` };
        return fn(payload.data ?? {}, { senderId: options?.sender?.id ?? payload.senderId ?? null });
    };
}

export async function queryActiveGM(action, data = {}) {
    const activeGM = game.users?.activeGM ?? game.users?.find((u) => u.isGM && u.active);
    if (!activeGM) {
        ui.notifications?.warn('Nenhum Narrador online para processar esta ação.');
        return { ok: false, error: 'no_active_gm' };
    }
    const payload = { action, data, senderId: game.user?.id ?? null };
    if (activeGM.id === game.user?.id) {
        const fn = handlers.get(action);
        return fn ? fn(data, { senderId: game.user.id }) : { ok: false, error: 'unknown_action' };
    }
    if (typeof activeGM.query === 'function') {
        return activeGM.query(QUERY_KEY, payload);
    }
    return { ok: false, error: 'query_api_unavailable' };
}
