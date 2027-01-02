/**
 * Portal Brumas — 4. Teste de Conflito (Wizard de 4 Etapas)
 * 1. Talento -> 2. Perícia + Atributo -> 3. Conhecimento & Vantagem (até +3d12) -> 4. Rolar / Gastar 1 Bônus.
 */
export function validateConflictWizard({
    talent,
    skill,
    advantageDice = 0,
    maxTotalDice = 20,
    baseDice = 1,
} = {}) {
    const adv = Math.max(0, Math.min(3, Math.floor(Number(advantageDice) || 0)));
    const total = Math.max(0, Number(baseDice) || 0) + adv;
    const valid = Boolean(talent) && Boolean(skill) && total >= 1 && total <= maxTotalDice;
    return {
        valid,
        advantageDice: adv,
        totalDice: total,
    };
}
export async function openConflictWizard(actor) {
    const target = actor || game.user?.character || canvas?.tokens?.controlled?.[0]?.actor;
    if (!target || target.type !== 'character') {
        ui.notifications?.warn('Selecione um personagem jogador para abrir o Teste de Conflito.');
        return null;
    }
    const config = CONFIG.BRUMAS;
    const i18n = game.i18n;
    const talents = Object.entries(config.talents ?? {}).map(([k, v]) => ({
        key: k,
        label: i18n.localize(v.label),
        level: Number(target.system?.talents?.[k]?.value ?? 1),
    }));
    const skills = Object.entries(config.skills ?? {}).map(([k, v]) => ({
        key: k,
        label: i18n.localize(v.label),
    }));
    const pbAvail = Number(target.system?.resources?.pb?.value ?? 0);
    const content = `
      <div class="brumas-portal-form" data-conflict-wiz>
        <div class="brumas-portal-steps">
          <span class="is-active">1. Talento</span>
          <span>2. Perícia</span>
          <span>3. Vantagem (+3d12)</span>
          <span>4. Rolar</span>
        </div>
        <label>1. Talento (dados base)
          <select name="talent">
            ${talents.map((t) => `<option value="${t.key}">${t.label} (${t.level}d12)</option>`).join('')}
          </select>
        </label>
        <label>2. Perícia
          <select name="skill">
            ${skills.map((s) => `<option value="${s.key}">${s.label}</option>`).join('')}
          </select>
        </label>
        <div class="brumas-portal-row">
          <label>3. Dados de Vantagem (0–3)
            <input type="number" name="advantageDice" min="0" max="3" value="0">
          </label>
          <label>Dificuldade (Sucessos)
            <input type="number" name="difficulty" min="1" max="12" value="1">
          </label>
        </div>
        <label class="brumas-acervo-player">
          <input type="checkbox" name="spendBonus" ${pbAvail < 1 ? 'disabled' : ''}>
          <span>4. Gastar 1 Ponto de Bônus para somar o atributo (${pbAvail} PB disponível)</span>
        </label>
      </div>
    `;
    const choice = await foundry.applications.api.DialogV2.wait({
        classes: ['brumas', 'brumas-dialog'],
        window: {
            title: `Teste de Conflito — ${target.name}`,
            icon: 'fa-solid fa-dice-d20',
        },
        position: {
            width: 440,
        },
        content,
        buttons: [
            {
                action: 'roll',
                label: 'Rolar d12',
                icon: 'fa-solid fa-dice-d20',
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
    if (!choice || choice === 'cancel') return null;
    return target.rollConflict({
        talent: choice.talent,
        skill: choice.skill,
        advantageDice: Math.max(0, Math.min(3, Number(choice.advantageDice) || 0)),
        difficulty: Math.max(1, Number(choice.difficulty) || 1),
        bonusPoints: choice.spendBonus ? 1 : 0,
    });
}
