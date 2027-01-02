/**
 * Portal Brumas — 5. Voz Discord (cliente Foundry — SOMENTE WebSocket local no GM).
 * Regra CARDINAL: o token do bot NUNCA fica em setting do Foundry; vive exclusivamente
 * no serviço ponte Node (`tools/discord-voice-bridge/`).
 */

const SYSTEM_ID = 'brumas-rpg';
let ws = null;

export function resolveActorForDiscordUser(voiceMap = {}, discordUserId = '') {
    if (!discordUserId) return null;
    return voiceMap?.[String(discordUserId)] ?? null;
}

export function registerVozSettings() {
    game.settings?.register?.(SYSTEM_ID, 'portalVoiceBridgeUrl', {
        name: 'Voz Discord: Endereço WebSocket da Ponte Node (só GM)',
        hint: 'Ex: ws://127.0.0.1:4789 — rode tools/discord-voice-bridge/ localmente. Nunca cole o token do bot aqui.',
        scope: 'client',
        config: true,
        type: String,
        default: 'ws://127.0.0.1:4789',
    });
    game.settings?.register?.(SYSTEM_ID, 'portalDiscordVoiceMap', {
        scope: 'world',
        config: false,
        type: Object,
        default: {},
    });
}

function applySpeakingHighlight(actorId, speaking) {
    if (typeof document === 'undefined' || !actorId) return;
    const targets = document.querySelectorAll(
        `[data-actor-id="${CSS.escape(actorId)}"], #BrumasActorSheet-Actor-${CSS.escape(actorId)}`
    );
    for (const el of targets) {
        el.classList.toggle('brumas-voice-speaking', Boolean(speaking));
    }
}

export function connectVoiceBridge() {
    if (!game.user?.isGM) return false;
    const url = game.settings.get(SYSTEM_ID, 'portalVoiceBridgeUrl') || 'ws://127.0.0.1:4789';
    try {
        ws?.close?.();
        ws = new WebSocket(url);
        ws.addEventListener('open', () => {
            ui.notifications?.info('Ponte de Voz Discord conectada.');
        });
        ws.addEventListener('message', (ev) => {
            try {
                const msg = JSON.parse(String(ev.data ?? '{}'));
                if (msg.type === 'speaking' && msg.discordUserId) {
                    const map = game.settings.get(SYSTEM_ID, 'portalDiscordVoiceMap') ?? {};
                    const actorId = resolveActorForDiscordUser(map, msg.discordUserId);
                    if (!actorId) return;
                    applySpeakingHighlight(actorId, msg.speaking);
                    game.socket?.emit('system.brumas-rpg', {
                        type: 'portalVoiceSpeaking',
                        actorId,
                        speaking: Boolean(msg.speaking),
                    });
                }
            } catch {
                // Ignore malformed messages
            }
        });
        ws.addEventListener('error', () => {
            ui.notifications?.warn('Não foi possível conectar à ponte de Voz Discord (verifique tools/discord-voice-bridge).');
        });
        return true;
    } catch {
        return false;
    }
}

export async function openDiscordVoiceDialog() {
    if (!game.user?.isGM) return null;
    const map = game.settings.get(SYSTEM_ID, 'portalDiscordVoiceMap') ?? {};
    const chars = game.actors.filter((a) => a.type === 'character');
    const url = game.settings.get(SYSTEM_ID, 'portalVoiceBridgeUrl') || 'ws://127.0.0.1:4789';
    const reverse = new Map(Object.entries(map).map(([dId, aId]) => [aId, dId]));

    const content = `
      <div class="brumas-portal-form">
        <p class="brumas-acervo-hint">O token do bot fica seguro apenas no serviço Node (<code>tools/discord-voice-bridge</code>). Aqui você vincula cada Discord User ID ao personagem.</p>
        <label>WebSocket da Ponte
          <input type="text" name="bridgeUrl" value="${foundry.utils.escapeHTML(url)}">
        </label>
        ${chars
            .map(
                (a) =>
                    `<label>${foundry.utils.escapeHTML(a.name)} — Discord User ID
                      <input type="text" name="map_${a.id}" value="${foundry.utils.escapeHTML(reverse.get(a.id) ?? '')}" placeholder="Ex: 123456789012345678">
                    </label>`
            )
            .join('')}
      </div>
    `;

    const data = await foundry.applications.api.DialogV2.wait({
        classes: ['brumas', 'brumas-dialog'],
        window: { title: 'Voz Discord — Vincular Personagens', icon: 'fa-brands fa-discord' },
        position: { width: 440 },
        content,
        buttons: [
            {
                action: 'connect',
                label: 'Salvar e Conectar',
                default: true,
                callback: (_ev, btn) => new foundry.applications.ux.FormDataExtended(btn.form).object,
            },
            { action: 'cancel', label: 'Cancelar' },
        ],
        rejectClose: false,
    });
    if (!data || data === 'cancel') return null;
    await game.settings.set(SYSTEM_ID, 'portalVoiceBridgeUrl', String(data.bridgeUrl || 'ws://127.0.0.1:4789').trim());
    const nextMap = {};
    for (const [k, v] of Object.entries(data)) {
        if (!k.startsWith('map_')) continue;
        const discordId = String(v ?? '').trim();
        if (discordId) nextMap[discordId] = k.slice(4);
    }
    await game.settings.set(SYSTEM_ID, 'portalDiscordVoiceMap', nextMap);
    connectVoiceBridge();
    return nextMap;
}

export function initVoz() {
    registerVozSettings();
    Hooks.on('ready', () => {
        game.socket?.on('system.brumas-rpg', (payload) => {
            if (payload?.type === 'portalVoiceSpeaking' && payload.actorId) {
                applySpeakingHighlight(payload.actorId, payload.speaking);
            }
        });
    });
}
