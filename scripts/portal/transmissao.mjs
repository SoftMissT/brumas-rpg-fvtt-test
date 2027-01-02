/**
 * Portal Brumas — 6. OBS e Espectadores (`Users + /stream`)
 * Baseado em usuários de transmissão do Foundry (trocar senha corta o acesso antigo).
 * Filtra conteúdos e efeitos sem a chave `obsVisible: true`.
 */

const SYSTEM_ID = 'brumas-rpg';

export function isContentAllowedOnStream(entry, { isStream = false } = {}) {
    if (!isStream) return true;
    return Boolean(entry?.obsVisible);
}

export function isCurrentUserStream() {
    if (typeof window !== 'undefined' && window.location?.pathname?.includes('/stream')) {
        return true;
    }
    const streamIds = game.settings?.get?.(SYSTEM_ID, 'portalStreamUserIds') ?? [];
    return Array.isArray(streamIds) && Boolean(game.user?.id) && streamIds.includes(game.user.id);
}

export function registerTransmissaoSettings() {
    game.settings?.register?.(SYSTEM_ID, 'portalStreamUserIds', {
        scope: 'world',
        config: false,
        type: Array,
        default: [],
    });
}

export async function openStreamConfigDialog() {
    if (!game.user?.isGM) return null;
    const streamIds = new Set(game.settings.get(SYSTEM_ID, 'portalStreamUserIds') ?? []);
    const nonGmUsers = game.users.filter((u) => !u.isGM);
    const streamUrl = `${window.location.origin}/stream`;

    const content = `
      <div class="brumas-portal-form">
        <p class="brumas-acervo-hint">No Foundry, o acesso OBS/Espectador usa <strong>usuário + senha</strong> (trocar a senha do usuário corta o acesso antigo na hora). Use <strong>1920×1080</strong> na fonte Navegador do OBS.</p>
        <label>Endereço /stream do Foundry
          <input type="text" readonly value="${foundry.utils.escapeHTML(streamUrl)}">
        </label>
        <strong>Usuários marcados como OBS / Espectadores (só veem conteúdos com "Mostrar no OBS"):</strong>
        ${nonGmUsers
            .map(
                (u) =>
                    `<label class="brumas-acervo-player"><input type="checkbox" name="su_${u.id}" value="${u.id}"${streamIds.has(u.id) ? ' checked' : ''}><span>${foundry.utils.escapeHTML(u.name)}</span></label>`
            )
            .join('') || '<p class="brumas-acervo-hint">Crie um usuário de transmissão na aba Usuários do Foundry.</p>'}
      </div>
    `;

    const data = await foundry.applications.api.DialogV2.wait({
        classes: ['brumas', 'brumas-dialog'],
        window: { title: 'OBS e Espectadores', icon: 'fa-solid fa-tower-broadcast' },
        position: { width: 460 },
        content,
        buttons: [
            {
                action: 'save',
                label: 'Salvar',
                default: true,
                callback: (_ev, btn) => new foundry.applications.ux.FormDataExtended(btn.form).object,
            },
            { action: 'cancel', label: 'Cancelar' },
        ],
        rejectClose: false,
    });
    if (!data || data === 'cancel') return null;
    const nextIds = Object.entries(data)
        .filter(([k, v]) => k.startsWith('su_') && v)
        .map(([, v]) => v);
    await game.settings.set(SYSTEM_ID, 'portalStreamUserIds', nextIds);
    ui.notifications?.info('Usuários de OBS / Espectadores atualizados.');
    return nextIds;
}

export function initTransmissao() {
    registerTransmissaoSettings();
    Hooks.on('ready', () => {
        if (isCurrentUserStream()) {
            document.body?.classList.add('brumas-stream-mode');
        }
    });
}
