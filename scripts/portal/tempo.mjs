/**
 * Portal Brumas — 7. Tempo no Palco
 * Relógio da história visível para toda a mesa, sincronizado via `game.time.advance(±1800)` e `updateWorldTime`.
 */
const SYSTEM_ID = 'brumas-rpg';
const CLOCK_ID = 'brumas-portal-clock';
export function formatStoryTime(worldTimeSeconds = 0, baseEpochMs = Date.UTC(1895, 0, 1, 8, 0, 0)) {
    const dt = new Date(baseEpochMs + Number(worldTimeSeconds || 0) * 1000);
    const pad = (n) => String(n).padStart(2, '0');
    return {
        year: dt.getUTCFullYear(),
        month: dt.getUTCMonth() + 1,
        day: dt.getUTCDate(),
        hour: dt.getUTCHours(),
        minute: dt.getUTCMinutes(),
        dateText: `${pad(dt.getUTCDate())}/${pad(dt.getUTCMonth() + 1)}/${dt.getUTCFullYear()}`,
        timeText: `${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())}`,
    };
}
export function computeAdvanceDeltaSeconds(
    target,
    currentWorldTime = 0,
    baseEpochMs = Date.UTC(1895, 0, 1, 8, 0, 0)
) {
    const targetMs = Date.UTC(
        Number(target.year) || 1895,
        Math.max(0, (Number(target.month) || 1) - 1),
        Math.max(1, Number(target.day) || 1),
        Math.max(0, Math.min(23, Number(target.hour) || 0)),
        Math.max(0, Math.min(59, Number(target.minute) || 0)),
        0
    );
    const currentMs = baseEpochMs + Number(currentWorldTime || 0) * 1000;
    return Math.round((targetMs - currentMs) / 1000);
}
export function registerTempoSettings() {
    game.settings?.register?.(SYSTEM_ID, 'portalShowClock', {
        name: 'Tempo no Palco: Exibir mostrador de tempo',
        hint: 'Mostra o relógio da história na mesa para todos os jogadores.',
        scope: 'world',
        config: true,
        type: Boolean,
        default: false,
        onChange: () => renderStageClock(),
    });
    game.settings?.register?.(SYSTEM_ID, 'portalClockSize', {
        name: 'Tempo no Palco: Tamanho do mostrador',
        scope: 'world',
        config: true,
        type: String,
        choices: {
            compact: 'Compacto',
            normal: 'Normal',
            large: 'Grande',
        },
        default: 'normal',
        onChange: () => renderStageClock(),
    });
}
export function renderStageClock() {
    if (typeof document === 'undefined' || !game?.ready) return;
    const enabled = Boolean(game.settings?.get?.(SYSTEM_ID, 'portalShowClock'));
    let el = document.getElementById(CLOCK_ID);
    if (!enabled) {
        el?.remove();
        return;
    }
    const size = game.settings?.get?.(SYSTEM_ID, 'portalClockSize') || 'normal';
    const isGM = Boolean(game.user?.isGM);
    const formatted = formatStoryTime(game.time?.worldTime ?? 0);
    if (!el) {
        el = document.createElement('aside');
        el.id = CLOCK_ID;
        document.body.appendChild(el);
    }
    el.className = `brumas brumas-portal-clock brumas-portal-clock--${size}`;
    el.innerHTML = `
      ${isGM ? '<button type="button" class="brumas-clock-step" data-clock-step="-1800" title="-30 minutos">−</button>' : ''}
      <button type="button" class="brumas-clock-readout" data-clock-edit ${isGM ? '' : 'disabled'}>
        <span class="brumas-clock-time">${formatted.timeText}</span>
        <span class="brumas-clock-date">${formatted.dateText}</span>
      </button>
      ${isGM ? '<button type="button" class="brumas-clock-step" data-clock-step="1800" title="+30 minutos">+</button>' : ''}
    `;
    if (isGM) {
        for (const btn of el.querySelectorAll('[data-clock-step]')) {
            btn.addEventListener('click', () => {
                const delta = Number(btn.dataset.clockStep);
                game.time?.advance?.(delta);
            });
        }
        el.querySelector('[data-clock-edit]')?.addEventListener('click', () =>
            openClockEditDialog()
        );
    }
}
export async function openClockEditDialog() {
    if (!game.user?.isGM) return;
    const cur = formatStoryTime(game.time?.worldTime ?? 0);
    const content = `
      <div class="brumas-portal-form">
        <div class="brumas-portal-row">
          <label>Dia <input type="number" name="day" min="1" max="31" value="${cur.day}"></label>
          <label>Mês <input type="number" name="month" min="1" max="12" value="${cur.month}"></label>
          <label>Ano <input type="number" name="year" value="${cur.year}"></label>
        </div>
        <div class="brumas-portal-row">
          <label>Hora <input type="number" name="hour" min="0" max="23" value="${cur.hour}"></label>
          <label>Minuto <input type="number" name="minute" min="0" max="59" value="${cur.minute}"></label>
        </div>
      </div>
    `;
    const result = await foundry.applications.api.DialogV2.wait({
        classes: ['brumas', 'brumas-dialog'],
        window: {
            title: 'Tempo no Palco — Editar Data e Hora',
        },
        position: {
            width: 380,
        },
        content,
        buttons: [
            {
                action: 'save',
                label: 'Aplicar',
                default: true,
                callback: (_ev, btn) =>
                    new foundry.applications.ux.FormDataExtended(btn.form).object,
            },
            {
                action: 'cancel',
                label: 'Cancelar',
            },
        ],
        rejectClose: false,
    });
    if (!result || result === 'cancel') return;
    const delta = computeAdvanceDeltaSeconds(result, game.time?.worldTime ?? 0);
    if (delta !== 0) await game.time?.advance?.(delta);
}
export function initTempo() {
    registerTempoSettings();
    Hooks.on('ready', () => renderStageClock());
    Hooks.on('updateWorldTime', () => renderStageClock());
}
