/**
 * Portal Brumas — 3. Rolagens Livres
 * Qualquer dado (até 20), modificador, prévia min/max, presets salvos; sem gerar moedas nem cartas.
 */
const SYSTEM_ID = 'brumas-rpg';
const PRESETS_SETTING = 'portalFreeRollPresets';
export const FREE_ROLL_DICE = Object.freeze([4, 6, 8, 10, 12, 20, 100]);
export function computeFreeRollBounds({ count = 1, faces = 20, modifier = 0 } = {}) {
    const qty = Math.max(1, Math.min(20, Math.floor(Number(count) || 1)));
    const die = FREE_ROLL_DICE.includes(Number(faces)) ? Number(faces) : 20;
    const mod = Math.max(-99, Math.min(99, Math.trunc(Number(modifier) || 0)));
    const min = qty + mod;
    const max = qty * die + mod;
    const sign = mod > 0 ? ` + ${mod}` : mod < 0 ? ` - ${Math.abs(mod)}` : '';
    return {
        count: qty,
        faces: die,
        modifier: mod,
        min,
        max,
        formula: `${qty}d${die}${sign}`,
    };
}
export function registerRolagensSettings() {
    game.settings?.register?.(SYSTEM_ID, PRESETS_SETTING, {
        scope: 'client',
        config: false,
        type: Array,
        default: [],
    });
    game.settings?.register?.(SYSTEM_ID, 'portalHideFreeRollOthers', {
        name: 'Rolagens Livres: Ocultar rolagens de outros jogadores',
        hint: 'Quando ligado, rolagens livres são sussurradas apenas para quem rolou e para o Narrador.',
        scope: 'world',
        config: true,
        type: Boolean,
        default: false,
    });
}

function getPresets() {
    const list = game.settings?.get?.(SYSTEM_ID, PRESETS_SETTING);
    return Array.isArray(list) ? list : [];
}
async function savePreset(preset) {
    const list = [...getPresets().filter((p) => p.name !== preset.name), preset].slice(0, 20);
    await game.settings?.set?.(SYSTEM_ID, PRESETS_SETTING, list);
}
export async function executeFreeRoll(params = {}) {
    const bounds = computeFreeRollBounds(params);
    const roll = new foundry.dice.Roll(bounds.formula);
    await roll.evaluate();
    const hideOthers = Boolean(game.settings?.get?.(SYSTEM_ID, 'portalHideFreeRollOthers'));
    const whisper = hideOthers
        ? [game.user.id, ...game.users.filter((u) => u.isGM).map((u) => u.id)]
        : [];
    return roll.toMessage({
        speaker: foundry.documents.ChatMessage.implementation.getSpeaker(),
        flavor: `Rolagem Livre (${bounds.formula}) · Min ${bounds.min} / Máx ${bounds.max}`,
        whisper,
    });
}
export async function openFreeRollDialog() {
    const presets = getPresets();
    const presetsHtml = presets.length
        ? `<div class="brumas-portal-presets">${presets
              .map(
                  (p, i) =>
                      `<button type="button" class="brumas-btn brumas-btn--xs" data-preset-idx="${i}">${foundry.utils.escapeHTML(p.name)} (${p.count}d${p.faces}${p.modifier >= 0 ? `+${p.modifier}` : p.modifier})</button>`
              )
              .join('')}</div>`
        : '';
    const content = `
      <div class="brumas-portal-form" data-freeroll-root>
        ${presetsHtml}
        <label>Quantidade (1–20)
          <input type="number" name="count" min="1" max="20" value="2" data-fr-field>
        </label>
        <label>Dado
          <select name="faces" data-fr-field>
            ${FREE_ROLL_DICE.map((d) => `<option value="${d}"${d === 20 ? ' selected' : ''}>d${d}</option>`).join('')}
          </select>
        </label>
        <label>Modificador
          <input type="number" name="modifier" min="-99" max="99" value="0" data-fr-field>
        </label>
        <p class="brumas-portal-bounds" data-fr-bounds>Mínimo: 2 · Máximo: 40 (2d20)</p>
        <label>Nome do Preset (opcional)
          <input type="text" name="presetName" placeholder="Ex: Ataque d20" maxlength="40">
        </label>
        <p class="brumas-acervo-hint">Rolagens livres não geram Moedas do Destino nem Cartas de Ação Extra.</p>
      </div>
    `;
    const dlg = new foundry.applications.api.DialogV2({
        classes: ['brumas', 'brumas-dialog'],
        window: {
            title: 'Rolagens Livres',
            icon: 'fa-solid fa-dice',
        },
        position: {
            width: 400,
        },
        content,
        buttons: [
            {
                action: 'savePreset',
                label: 'Salvar como novo preset',
                icon: 'fa-solid fa-bookmark',
                callback: async (_ev, btn) => {
                    const data = new foundry.applications.ux.FormDataExtended(btn.form).object;
                    const bounds = computeFreeRollBounds(data);
                    const name = String(data.presetName || '').trim() || bounds.formula;
                    await savePreset({
                        name,
                        count: bounds.count,
                        faces: bounds.faces,
                        modifier: bounds.modifier,
                    });
                    ui.notifications?.info(`Preset "${name}" salvo.`);
                    return 'saved';
                },
            },
            {
                action: 'roll',
                label: 'Rolar',
                icon: 'fa-solid fa-dice-d20',
                default: true,
                callback: async (_ev, btn) => {
                    const data = new foundry.applications.ux.FormDataExtended(btn.form).object;
                    await executeFreeRoll(data);
                    return 'rolled';
                },
            },
        ],
        render: (_ev, app) => {
            const root = app.element?.querySelector('[data-freeroll-root]');
            if (!root) return;
            const updateBounds = () => {
                const count = root.querySelector('[name="count"]')?.value;
                const faces = root.querySelector('[name="faces"]')?.value;
                const modifier = root.querySelector('[name="modifier"]')?.value;
                const b = computeFreeRollBounds({
                    count,
                    faces,
                    modifier,
                });
                const out = root.querySelector('[data-fr-bounds]');
                if (out) out.textContent = `Mínimo: ${b.min} · Máximo: ${b.max} (${b.formula})`;
            };
            root.addEventListener('input', updateBounds);
            root.addEventListener('change', updateBounds);
            for (const btn of root.querySelectorAll('[data-preset-idx]')) {
                btn.addEventListener('click', () => {
                    const p = presets[Number(btn.dataset.presetIdx)];
                    if (!p) return;
                    root.querySelector('[name="count"]').value = p.count;
                    root.querySelector('[name="faces"]').value = p.faces;
                    root.querySelector('[name="modifier"]').value = p.modifier;
                    updateBounds();
                });
            }
            updateBounds();
        },
    });
    return dlg.render(true);
}
export function initRolagens() {
    registerRolagensSettings();
    Hooks.on('renderChatLog', (_app, html) => {
        const el = html instanceof HTMLElement ? html : html?.[0];
        if (!el || el.querySelector('.brumas-free-roll-trigger')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'brumas-free-roll-trigger';
        btn.innerHTML = '<i class="fa-solid fa-dice" aria-hidden="true"></i> Rolagens Livres';
        btn.addEventListener('click', () => openFreeRollDialog());
        const form = el.querySelector('#chat-form, .chat-form, footer');
        if (form?.parentElement) form.parentElement.insertBefore(btn, form);
        else el.appendChild(btn);
    });
}
