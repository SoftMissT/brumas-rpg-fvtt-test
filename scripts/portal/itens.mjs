/**
 * Portal Brumas — 2. Itens dos Personagens e Trocas
 * Entrega rápida pelo GM (+ Novo item salvo no mundo/Acervo) e Negociação atômica entre jogadores (`modifyBatch`).
 */
import { queryActiveGM, registerPortalQueryHandler } from './gm-authority.mjs';

export function isItemTradable(item) {
    if (!item) return false;
    return item.type !== 'power';
}

export function canCharactersTrade({ sceneOpen = true, sameScene = true, inMists = false } = {}) {
    if (!sceneOpen) return { allowed: false, reason: 'no_scene' };
    if (!sameScene) return { allowed: false, reason: 'different_scene' };
    if (inMists) return { allowed: false, reason: 'in_mists' };
    return { allowed: true, reason: null };
}

export function updateTradeOffer(state, side, itemIds = []) {
    const next = {
        offerA: side === 'A' ? [...itemIds] : [...(state.offerA ?? [])],
        offerB: side === 'B' ? [...itemIds] : [...(state.offerB ?? [])],
        // Regra oficial: mudar oferta desfaz a confirmação do outro jogador.
        confirmedA: side === 'A' ? Boolean(state.confirmedA) : false,
        confirmedB: side === 'B' ? Boolean(state.confirmedB) : false,
    };
    if (side === 'A') next.confirmedB = false;
    if (side === 'B') next.confirmedA = false;
    return next;
}

export async function openItemDeliveryDialog() {
    if (!game.user?.isGM) {
        ui.notifications?.warn('Apenas o Narrador pode entregar itens por esta janela.');
        return null;
    }
    const chars = game.actors.filter((a) => a.type === 'character');
    const worldItems = game.items.contents;

    const content = `
      <div class="brumas-portal-form">
        <label>Personagem destinatário
          <select name="actorId">
            ${chars.map((a) => `<option value="${a.id}">${foundry.utils.escapeHTML(a.name)}</option>`).join('')}
          </select>
        </label>
        <label>Item existente no mundo
          <select name="itemId">
            <option value="">— Criar item novo abaixo —</option>
            ${worldItems.map((it) => `<option value="${it.id}">${foundry.utils.escapeHTML(it.name)} (${it.type})</option>`).join('')}
          </select>
        </label>
        <hr>
        <label>+ Novo item (nome)
          <input type="text" name="newName" placeholder="Ex: Lampião a óleo">
        </label>
        <label>Tipo do novo item
          <select name="newType">
            <option value="equipment">Equipamento</option>
            <option value="power">Poder</option>
            <option value="knowledge">Conhecimento</option>
          </select>
        </label>
      </div>
    `;

    const data = await foundry.applications.api.DialogV2.wait({
        classes: ['brumas', 'brumas-dialog'],
        window: { title: 'Itens dos Personagens — Entregar', icon: 'fa-solid fa-box-open' },
        position: { width: 420 },
        content,
        buttons: [
            {
                action: 'deliver',
                label: 'Entregar',
                default: true,
                callback: (_ev, btn) => new foundry.applications.ux.FormDataExtended(btn.form).object,
            },
            { action: 'cancel', label: 'Cancelar' },
        ],
        rejectClose: false,
    });
    if (!data || data === 'cancel') return null;
    const res = await queryActiveGM('itens.deliver', data);
    if (res?.ok) ui.notifications?.info(`Item "${res.itemName}" entregue!`);
    return res;
}

export async function openTradeDialog(actorA, actorB) {
    const a = actorA || game.user?.character;
    const b = actorB || Array.from(game.user?.targets ?? [])[0]?.actor;
    if (!a || !b || a.id === b.id || a.type !== 'character' || b.type !== 'character') {
        ui.notifications?.warn('Selecione ou marque como alvo outro personagem jogador para negociar.');
        return null;
    }
    const tradableA = a.items.filter(isItemTradable);
    const tradableB = b.items.filter(isItemTradable);

    const content = `
      <div class="brumas-portal-form">
        <p class="brumas-acervo-hint">Poderes não podem ser trocados. A troca é executada em lote único pelo Narrador.</p>
        <div class="brumas-portal-row">
          <div>
            <strong>${foundry.utils.escapeHTML(a.name)} oferece:</strong>
            ${tradableA.map((i) => `<label class="brumas-acervo-player"><input type="checkbox" name="a_${i.id}" value="${i.id}"><span>${foundry.utils.escapeHTML(i.name)}</span></label>`).join('') || '<p>Sem itens</p>'}
          </div>
          <div>
            <strong>${foundry.utils.escapeHTML(b.name)} oferece:</strong>
            ${tradableB.map((i) => `<label class="brumas-acervo-player"><input type="checkbox" name="b_${i.id}" value="${i.id}"><span>${foundry.utils.escapeHTML(i.name)}</span></label>`).join('') || '<p>Sem itens</p>'}
          </div>
        </div>
      </div>
    `;

    const data = await foundry.applications.api.DialogV2.wait({
        classes: ['brumas', 'brumas-dialog'],
        window: { title: `Negociar: ${a.name} ⇄ ${b.name}`, icon: 'fa-solid fa-handshake' },
        position: { width: 480 },
        content,
        buttons: [
            {
                action: 'confirm',
                label: 'Confirmar Troca',
                default: true,
                callback: (_ev, btn) => new foundry.applications.ux.FormDataExtended(btn.form).object,
            },
            { action: 'cancel', label: 'Cancelar' },
        ],
        rejectClose: false,
    });
    if (!data || data === 'cancel') return null;
    const offerA = Object.entries(data).filter(([k, v]) => k.startsWith('a_') && v).map(([, v]) => v);
    const offerB = Object.entries(data).filter(([k, v]) => k.startsWith('b_') && v).map(([, v]) => v);
    const res = await queryActiveGM('itens.tradeCommit', {
        actorAId: a.id,
        actorBId: b.id,
        offerA,
        offerB,
    });
    if (res?.ok) ui.notifications?.info('Troca concluída com sucesso!');
    else if (res?.error) ui.notifications?.warn(`Troca bloqueada: ${res.error}`);
    return res;
}

export function initItens() {
    registerPortalQueryHandler('itens.deliver', async ({ actorId, itemId, newName, newType }) => {
        const actor = game.actors?.get(actorId);
        if (!actor) return { ok: false, error: 'actor_not_found' };
        let itemDoc = itemId ? game.items?.get(itemId) : null;
        if (!itemDoc && newName) {
            itemDoc = await foundry.documents.Item.implementation.create({
                name: String(newName).trim(),
                type: ['equipment', 'power', 'knowledge'].includes(newType) ? newType : 'equipment',
            });
        }
        if (!itemDoc) return { ok: false, error: 'item_required' };
        await actor.createEmbeddedDocuments('Item', [itemDoc.toObject()]);
        return { ok: true, itemName: itemDoc.name };
    });

    registerPortalQueryHandler('itens.tradeCommit', async ({ actorAId, actorBId, offerA = [], offerB = [] }) => {
        const a = game.actors?.get(actorAId);
        const b = game.actors?.get(actorBId);
        if (!a || !b) return { ok: false, error: 'actor_not_found' };
        const itemsA = offerA.map((id) => a.items.get(id)).filter(isItemTradable);
        const itemsB = offerB.map((id) => b.items.get(id)).filter(isItemTradable);
        if (!itemsA.length && !itemsB.length) return { ok: false, error: 'empty_trade' };

        // Atomic batch via foundry.documents.modifyBatch when available (Foundry v14)
        const ops = [];
        if (itemsA.length) {
            ops.push({ action: 'create', documentName: 'Item', parent: b, data: itemsA.map((i) => i.toObject()) });
            ops.push({ action: 'delete', documentName: 'Item', parent: a, ids: itemsA.map((i) => i.id) });
        }
        if (itemsB.length) {
            ops.push({ action: 'create', documentName: 'Item', parent: a, data: itemsB.map((i) => i.toObject()) });
            ops.push({ action: 'delete', documentName: 'Item', parent: b, ids: itemsB.map((i) => i.id) });
        }
        if (typeof foundry.documents?.modifyBatch === 'function') {
            await foundry.documents.modifyBatch(ops);
        } else {
            if (itemsA.length) {
                await b.createEmbeddedDocuments('Item', itemsA.map((i) => i.toObject()));
                await a.deleteEmbeddedDocuments('Item', itemsA.map((i) => i.id));
            }
            if (itemsB.length) {
                await a.createEmbeddedDocuments('Item', itemsB.map((i) => i.toObject()));
                await b.deleteEmbeddedDocuments('Item', itemsB.map((i) => i.id));
            }
        }
        await foundry.documents.ChatMessage.implementation.create({
            flavor: `Troca concluída: ${a.name} ⇄ ${b.name}`,
            content: `<div class="brumas-chat"><p><strong>${foundry.utils.escapeHTML(a.name)}</strong> enviou: ${itemsA.map((i) => foundry.utils.escapeHTML(i.name)).join(', ') || '—'}</p><p><strong>${foundry.utils.escapeHTML(b.name)}</strong> enviou: ${itemsB.map((i) => foundry.utils.escapeHTML(i.name)).join(', ') || '—'}</p></div>`,
        });
        return { ok: true };
    });
}
