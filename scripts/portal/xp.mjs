/**
 * Portal Brumas — 1. XP de Sessão e Votação
 * Checklist do Narrador (+30/+40/+40/+40 + extras) + Votação anônima dos jogadores em 4 categorias.
 */
import { queryActiveGM, registerPortalQueryHandler } from './gm-authority.mjs';

const SYSTEM_ID = 'brumas-rpg';

export const XP_CHECKLIST_ITEMS = Object.freeze([
    { key: 'participation', label: 'XP por Participação', value: 30, icon: 'fa-users' },
    { key: 'roleplay', label: 'XP por Interpretação', value: 40, icon: 'fa-comments' },
    { key: 'contribution', label: 'XP por Contribuição', value: 40, icon: 'fa-lightbulb' },
    { key: 'mechanics', label: 'XP por Destaque Mecânico', value: 40, icon: 'fa-bolt' },
]);

export function sumXpChecklist(selectedKeys = [], extraPoints = 0) {
    const set = new Set(Array.isArray(selectedKeys) ? selectedKeys : []);
    let total = 0;
    for (const item of XP_CHECKLIST_ITEMS) {
        if (set.has(item.key)) total += item.value;
    }
    return Math.max(0, total + Math.max(0, Math.floor(Number(extraPoints) || 0)));
}

/**
 * Pure validator for a player's anonymous vote across the 4 categories.
 * Disallows voting for one's own character (`voterActorId`).
 */
export function validateXpVote(votes = {}, voterActorId = '') {
    const clean = {};
    for (const cat of XP_CHECKLIST_ITEMS) {
        const picked = String(votes[cat.key] ?? '').trim();
        if (!picked) return { valid: false, reason: 'incomplete', missing: cat.key };
        if (voterActorId && picked === voterActorId) {
            return { valid: false, reason: 'self_vote', category: cat.key };
        }
        clean[cat.key] = picked;
    }
    return { valid: true, votes: clean };
}

/**
 * Tally all votes per category. Ties award XP to ALL tied top candidates.
 */
export function tallyXpVotes(ballotsByUser = {}, awardPerCategory = 40) {
    const winnersByCategory = {};
    const xpByActor = {};

    for (const cat of XP_CHECKLIST_ITEMS) {
        const counts = new Map();
        for (const ballot of Object.values(ballotsByUser)) {
            const actorId = ballot?.[cat.key];
            if (!actorId) continue;
            counts.set(actorId, (counts.get(actorId) ?? 0) + 1);
        }
        let best = 0;
        for (const n of counts.values()) best = Math.max(best, n);
        const winners = best > 0 ? [...counts.entries()].filter(([, n]) => n === best).map(([id]) => id) : [];
        winnersByCategory[cat.key] = { winners, votes: best };
        for (const actorId of winners) {
            xpByActor[actorId] = (xpByActor[actorId] ?? 0) + awardPerCategory;
        }
    }
    return { winnersByCategory, xpByActor };
}

export function registerXpSettings() {
    game.settings?.register?.(SYSTEM_ID, 'portalXpEnabled', {
        name: 'XP de Personagens: Ligar avaliação XP',
        hint: 'Exibe o checklist de XP de Sessão e a votação dos jogadores.',
        scope: 'world',
        config: true,
        type: Boolean,
        default: true,
    });
    game.settings?.register?.(SYSTEM_ID, 'portalXpVoteState', {
        scope: 'world',
        config: false,
        type: Object,
        default: { active: false, eligibleUserIds: [], ballots: {} },
    });
}

async function applyXpToActor(actorId, amount) {
    const actor = game.actors?.get(actorId);
    if (!actor || amount <= 0) return false;
    const current = Number(actor.system?.xp?.value ?? actor.system?.progression?.xp ?? 0);
    const path = actor.system?.xp && 'value' in actor.system.xp ? 'system.xp.value' : 'system.progression.xp';
    await actor.update({ [path]: current + amount });
    return true;
}

export async function finalizeXpVoteSession() {
    if (!game.user?.isGM) return null;
    const state = game.settings.get(SYSTEM_ID, 'portalXpVoteState') ?? { active: false, ballots: {} };
    const { winnersByCategory, xpByActor } = tallyXpVotes(state.ballots, 40);
    for (const [actorId, xp] of Object.entries(xpByActor)) {
        await applyXpToActor(actorId, xp);
    }
    await game.settings.set(SYSTEM_ID, 'portalXpVoteState', {
        active: false,
        eligibleUserIds: [],
        ballots: {},
    });

    const lines = XP_CHECKLIST_ITEMS.map((cat) => {
        const res = winnersByCategory[cat.key];
        const names = res.winners.map((id) => game.actors?.get(id)?.name ?? id).join(', ') || '—';
        return `<li><strong>${cat.label}:</strong> ${foundry.utils.escapeHTML(names)} (+40 XP)</li>`;
    }).join('');

    await foundry.documents.ChatMessage.implementation.create({
        flavor: 'Resultado da Votação de XP de Sessão',
        content: `<div class="brumas-chat"><ul>${lines}</ul></div>`,
    });
    return { winnersByCategory, xpByActor };
}

export async function startXpVoteSession() {
    if (!game.user?.isGM) return null;
    if (!game.settings.get(SYSTEM_ID, 'portalXpEnabled')) {
        ui.notifications?.warn('Ative "Ligar avaliação XP" em Configurações primeiro.');
        return null;
    }
    const eligible = game.users.filter((u) => !u.isGM && u.active).map((u) => u.id);
    await game.settings.set(SYSTEM_ID, 'portalXpVoteState', {
        active: true,
        eligibleUserIds: eligible,
        ballots: {},
    });
    game.socket?.emit('system.brumas-rpg', { type: 'portalXpVoteOpen' });
    ui.notifications?.info(`Votação de XP iniciada (${eligible.length} jogador(es) ativo(s)).`);
    return true;
}

export async function openXpChecklistDialog(actor) {
    if (!game.user?.isGM) return null;
    if (!game.settings.get(SYSTEM_ID, 'portalXpEnabled')) {
        ui.notifications?.warn('Avaliação de XP está desligada nas Configurações.');
        return null;
    }
    const target = actor || canvas?.tokens?.controlled?.[0]?.actor;
    if (!target || target.type !== 'character') {
        ui.notifications?.warn('Selecione um personagem jogador.');
        return null;
    }
    const content = `
      <div class="brumas-portal-form">
        ${XP_CHECKLIST_ITEMS.map(
            (i) =>
                `<label class="brumas-acervo-player"><input type="checkbox" name="cat_${i.key}" value="${i.key}"><span>${i.label} (+${i.value})</span></label>`
        ).join('')}
        <label>Pontos extras
          <input type="number" name="extra" min="0" max="500" value="0">
        </label>
      </div>
    `;
    const data = await foundry.applications.api.DialogV2.wait({
        classes: ['brumas', 'brumas-dialog'],
        window: { title: `XP de Sessão — ${target.name}`, icon: 'fa-solid fa-star' },
        position: { width: 380 },
        content,
        buttons: [
            {
                action: 'apply',
                label: 'Aplicar',
                default: true,
                callback: (_ev, btn) => new foundry.applications.ux.FormDataExtended(btn.form).object,
            },
            { action: 'cancel', label: 'Cancelar' },
        ],
        rejectClose: false,
    });
    if (!data || data === 'cancel') return null;
    const keys = XP_CHECKLIST_ITEMS.filter((i) => Boolean(data[`cat_${i.key}`])).map((i) => i.key);
    const total = sumXpChecklist(keys, data.extra);
    if (total > 0) {
        await queryActiveGM('xp.award', { actorId: target.id, amount: total });
        ui.notifications?.info(`+${total} XP aplicado em ${target.name}.`);
    }
    return total;
}

export async function openXpVoteDialog() {
    if (!game.settings.get(SYSTEM_ID, 'portalXpEnabled')) return null;
    const state = game.settings.get(SYSTEM_ID, 'portalXpVoteState') ?? { active: false, ballots: {} };
    if (!state.active) {
        ui.notifications?.info('Nenhuma votação de XP ativa no momento.');
        return null;
    }
    const myActorId = game.user?.character?.id ?? '';
    const candidates = game.actors.filter((a) => a.type === 'character' && a.id !== myActorId);
    const missingNames = (state.eligibleUserIds ?? [])
        .filter((uid) => !state.ballots?.[uid])
        .map((uid) => game.users.get(uid)?.name ?? uid);

    const content = `
      <div class="brumas-portal-form">
        <p class="brumas-acervo-hint">Voto anônimo — não é permitido votar no próprio personagem.</p>
        ${XP_CHECKLIST_ITEMS.map(
            (cat) => `
            <label>${cat.label}
              <select name="${cat.key}">
                ${candidates.map((c) => `<option value="${c.id}">${foundry.utils.escapeHTML(c.name)}</option>`).join('')}
              </select>
            </label>`
        ).join('')}
        ${missingNames.length ? `<p class="brumas-acervo-hint">Aguardando voto de: ${foundry.utils.escapeHTML(missingNames.join(', '))}</p>` : ''}
      </div>
    `;

    const buttons = [
        {
            action: 'submit',
            label: 'Enviar Votos',
            default: true,
            callback: (_ev, btn) => new foundry.applications.ux.FormDataExtended(btn.form).object,
        },
    ];
    if (game.user?.isGM) {
        buttons.push({
            action: 'finalize',
            label: 'Encerrar Votação (GM)',
            callback: () => 'finalize',
        });
    }

    const res = await foundry.applications.api.DialogV2.wait({
        classes: ['brumas', 'brumas-dialog'],
        window: { title: 'Votação de XP de Sessão', icon: 'fa-solid fa-trophy' },
        position: { width: 420 },
        content,
        buttons,
        rejectClose: false,
    });
    if (res === 'finalize' && game.user?.isGM) return finalizeXpVoteSession();
    if (!res || typeof res !== 'object') return null;

    const reply = await queryActiveGM('xp.vote', { votes: res, voterActorId: myActorId });
    if (reply?.ok) ui.notifications?.info('Voto registrado com sucesso!');
    else if (reply?.error) ui.notifications?.warn(`Voto recusado: ${reply.error}`);
    return reply;
}

export function initXp() {
    registerXpSettings();
    registerPortalQueryHandler('xp.award', async ({ actorId, amount }) => {
        const ok = await applyXpToActor(actorId, Number(amount) || 0);
        return { ok };
    });
    registerPortalQueryHandler('xp.vote', async ({ votes, voterActorId }, { senderId }) => {
        const state = foundry.utils.deepClone(
            game.settings.get(SYSTEM_ID, 'portalXpVoteState') ?? { active: false, eligibleUserIds: [], ballots: {} }
        );
        if (!state.active) return { ok: false, error: 'vote_not_active' };
        const check = validateXpVote(votes, voterActorId);
        if (!check.valid) return { ok: false, error: check.reason };
        state.ballots[senderId] = check.votes;
        await game.settings.set(SYSTEM_ID, 'portalXpVoteState', state);
        const allVoted =
            state.eligibleUserIds.length > 0 &&
            state.eligibleUserIds.every((uid) => Boolean(state.ballots[uid]));
        if (allVoted) await finalizeXpVoteSession();
        return { ok: true, allVoted };
    });
}
