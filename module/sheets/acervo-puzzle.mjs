/**
 * Interactive Puzzle & Minigame runtime for Acervo Narrativo.
 * Supports all 10 official Portal Brumas puzzle types:
 *  1. word       — Palavra ou código (tentativas + dica após N erros)
 *  2. sequence   — Sequência (runas/selos em ordem + embaralhar)
 *  3. switches   — Interruptores (alavancas/velas ON/OFF)
 *  4. selection  — Seleção (marcar ingredientes/evidências corretas)
 *  5. order      — Ordenar (cronologia/linhagem/ritual)
 *  6. match      — Combinar (pares + pistas falsas de 1 lado)
 *  7. rotate     — Girar (discos/anéis/cofre rotativo)
 *  8. assemble   — Montar (imagem cortada em peças 3x3)
 *  9. connect    — Conectar (constelação/circuito com fundo de mapa; alias: symbols)
 * 10. route      — Rota (labirinto/trilha 4x4 com caminhos falsos)
 * Plus bonus: terminal, cipher, lights + inline text puzzles + Device hotspots.
 */
import {
    connectAcervoNodes,
    emptyAcervoPuzzleState,
    isAcervoPuzzleSolved,
    parseAcervoPairs,
} from '../rules/acervo.mjs';
import {
    areAdjacentOnGrid,
    caesarShift,
    createAssembleOrder,
    createLightsBoard,
    evaluateOrder,
    evaluateRoute,
    evaluateSelection,
    evaluateSequenceInput,
    evaluateSwitches,
    evaluateTerminalCommand,
    evaluateVaultGuess,
    evaluateWordAnswer,
    isAssembleSolved,
    isLightsSolved,
    normalizeVaultCode,
    parseCipherConfig,
    parseMatchConfig,
    parseOrderItems,
    parseRouteConfig,
    parseSelectionConfig,
    parseSequenceSteps,
    parseSwitchesConfig,
    shuffleNotSolved,
    toggleLightsCell,
} from '../rules/acervo-puzzles.mjs';

const SVG_NS = 'http://www.w3.org/2000/svg';

function unlockAcervoContent(root, solvedLabel) {
    root.classList.add('is-solved');
    const status = root.querySelector('[data-acervo-status]');
    if (status) status.textContent = solvedLabel || 'Decifrado!';
    const content = root.closest('.brumas-acervo')?.querySelector('[data-acervo-content]') ?? null;
    if (content) {
        content.removeAttribute('hidden');
        content.classList.add('is-revealed');
    }
}

export function mountAcervoPuzzle(root) {
    if (!root || root.dataset.acervoMounted) return;
    root.dataset.acervoMounted = 'true';
    const type = root.dataset.acervoPuzzleType || 'symbols';
    const solvedLabel = root.dataset.acervoSolvedLabel ?? 'Decifrado!';
    const answer = root.dataset.acervoAnswer ?? '';
    const hint = root.dataset.acervoHint ?? '';
    const maxAttempts = Number(root.dataset.acervoMaxAttempts ?? 0) || 0;
    const hintAfter = Number(root.dataset.acervoHintAfter ?? 2) || 2;
    const imageUrl = root.dataset.acervoImage ?? '';

    if (type === 'symbols' || type === 'connect') return mountSymbolsPuzzle(root, solvedLabel);
    if (type === 'word') return mountWordPuzzle(root, { answer, hint, maxAttempts, hintAfter, solvedLabel });
    if (type === 'sequence') return mountSequencePuzzle(root, answer, solvedLabel);
    if (type === 'switches') return mountSwitchesPuzzle(root, answer, solvedLabel);
    if (type === 'selection') return mountSelectionPuzzle(root, answer, solvedLabel);
    if (type === 'order') return mountOrderPuzzle(root, answer, solvedLabel);
    if (type === 'match') return mountMatchPuzzle(root, root.dataset.acervoPairs || answer, solvedLabel);
    if (type === 'rotate' || type === 'vault') return mountVaultPuzzle(root, answer, solvedLabel);
    if (type === 'assemble') return mountAssemblePuzzle(root, imageUrl, solvedLabel);
    if (type === 'route') return mountRoutePuzzle(root, answer, imageUrl, solvedLabel);
    if (type === 'terminal') return mountTerminalPuzzle(root, answer, solvedLabel);
    if (type === 'cipher') return mountCipherPuzzle(root, answer, solvedLabel);
    if (type === 'lights') return mountLightsPuzzle(root, answer, solvedLabel);
}

/** Mount inline `[puzzle]...[/puzzle]` locks inside the enriched HTML content. */
export function mountInlinePuzzles(container) {
    if (!container) return;
    for (const box of container.querySelectorAll('[data-inline-puzzle]')) {
        if (box.dataset.inlineMounted) continue;
        box.dataset.inlineMounted = 'true';
        const answer = box.dataset.inlineAnswer ?? '';
        const hint = box.dataset.inlineHint ?? '';
        const input = box.querySelector('[data-inline-input]');
        const btn = box.querySelector('[data-inline-submit]');
        const fb = box.querySelector('[data-inline-feedback]');
        const body = box.querySelector('[data-inline-body]');
        let errors = 0;

        const check = () => {
            const res = evaluateWordAnswer(input?.value ?? '', answer);
            if (res.solved) {
                box.classList.add('is-solved');
                if (fb) {
                    fb.textContent = 'Trecho desbloqueado!';
                    fb.classList.add('is-ok');
                }
                if (body) body.removeAttribute('hidden');
                if (input) input.disabled = true;
                if (btn) btn.disabled = true;
            } else {
                errors += 1;
                const hintSuffix = hint && errors >= 2 ? ` Dica: ${hint}` : '';
                if (fb) {
                    fb.textContent = `Resposta incorreta (${errors}).${hintSuffix}`;
                    fb.classList.remove('is-ok');
                }
            }
        };

        btn?.addEventListener('click', check);
        input?.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter') {
                ev.preventDefault();
                check();
            }
        });
    }
}

/** Mount Device (`Dispositivo`) interactive hotspot controls over the content image. */
export function mountDeviceControls(container) {
    if (!container) return;
    for (const btn of container.querySelectorAll('[data-device-target]')) {
        if (btn.dataset.deviceMounted) continue;
        btn.dataset.deviceMounted = 'true';
        btn.addEventListener('click', () => {
            const targetId = btn.dataset.deviceTarget;
            if (!targetId) return;
            const inline = container.querySelector(`[data-inline-puzzle="${CSS.escape(targetId)}"]`);
            if (inline) {
                inline.scrollIntoView({ behavior: 'smooth', block: 'center' });
                inline.classList.add('is-highlighted');
                setTimeout(() => inline.classList.remove('is-highlighted'), 1200);
                inline.querySelector('[data-inline-input]')?.focus();
            }
        });
    }
}

/* 1. WORD / CODE (Palavra ou código) */
function mountWordPuzzle(root, { answer, hint, maxAttempts, hintAfter, solvedLabel }) {
    const stage = root.querySelector('[data-acervo-stage]');
    if (!stage) return;
    let errors = 0;

    stage.innerHTML = `
      <div class="brumas-pz-word">
        <div class="brumas-pz-term-input-row">
          <input type="text" class="brumas-pz-word-input" data-word-input placeholder="Digite a palavra ou código..." autocomplete="off">
          <button type="button" class="brumas-btn brumas-btn--primary brumas-btn--sm" data-word-submit>Confirmar</button>
        </div>
        <p class="brumas-pz-feedback" data-word-feedback aria-live="polite">${maxAttempts > 0 ? `Tentativas restantes: ${maxAttempts}` : 'Sem limite de tentativas.'}</p>
      </div>
    `;

    const input = stage.querySelector('[data-word-input]');
    const btn = stage.querySelector('[data-word-submit]');
    const fb = stage.querySelector('[data-word-feedback]');

    const check = () => {
        if (maxAttempts > 0 && errors >= maxAttempts) return;
        const res = evaluateWordAnswer(input.value, answer);
        if (res.solved) {
            fb.textContent = 'Código aceito!';
            fb.classList.add('is-ok');
            input.disabled = true;
            btn.disabled = true;
            unlockAcervoContent(root, solvedLabel);
            return;
        }
        errors += 1;
        const left = maxAttempts > 0 ? Math.max(0, maxAttempts - errors) : null;
        if (left === 0) {
            fb.textContent = 'Tentativas esgotadas. Fale com o Narrador para reiniciar.';
            input.disabled = true;
            btn.disabled = true;
        } else {
            const hintText = hint && errors >= hintAfter ? ` · Dica: ${hint}` : '';
            const remText = left !== null ? ` (${left} restante${left === 1 ? '' : 's'})` : '';
            fb.textContent = `Resposta incorreta${remText}.${hintText}`;
        }
        fb.classList.remove('is-ok');
    };

    btn.addEventListener('click', check);
    input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
            ev.preventDefault();
            check();
        }
    });
}

/* 3. SWITCHES (Interruptores) */
function mountSwitchesPuzzle(root, answer, solvedLabel) {
    const stage = root.querySelector('[data-acervo-stage]');
    if (!stage) return;
    const cfg = parseSwitchesConfig(answer);
    const state = cfg.map((item) => !item.target);

    stage.innerHTML = `
      <div class="brumas-pz-switches">
        <div class="brumas-pz-switch-grid" data-sw-grid></div>
        <p class="brumas-pz-feedback" data-sw-fb aria-live="polite">Acione os interruptores até encontrar a combinação correta.</p>
      </div>
    `;

    const grid = stage.querySelector('[data-sw-grid]');
    const fb = stage.querySelector('[data-sw-fb]');

    const paint = () => {
        grid.innerHTML = cfg
            .map(
                (item, idx) => `
              <button type="button" class="brumas-pz-switch${state[idx] ? ' is-on' : ''}" data-sw-idx="${idx}" aria-pressed="${state[idx]}">
                <span class="brumas-pz-switch-led"></span>
                <span>${item.label}</span>
                <small>${state[idx] ? 'LIGADO' : 'DESLIGADO'}</small>
              </button>
            `
            )
            .join('');
        const res = evaluateSwitches(state, cfg);
        if (res.solved) {
            fb.textContent = 'Todos os interruptores alinhados!';
            fb.classList.add('is-ok');
            unlockAcervoContent(root, solvedLabel);
        } else {
            fb.textContent = `${res.matched}/${res.total} mecanismos na posição certa.`;
            fb.classList.remove('is-ok');
        }
    };

    grid.addEventListener('click', (ev) => {
        if (root.classList.contains('is-solved')) return;
        const btn = ev.target.closest('[data-sw-idx]');
        if (!btn) return;
        const idx = Number(btn.dataset.swIdx);
        state[idx] = !state[idx];
        paint();
    });

    paint();
}

/* 4. SELECTION (Seleção) */
function mountSelectionPuzzle(root, answer, solvedLabel) {
    const stage = root.querySelector('[data-acervo-stage]');
    if (!stage) return;
    const cfg = parseSelectionConfig(answer);
    const picked = new Set();

    stage.innerHTML = `
      <div class="brumas-pz-selection">
        <div class="brumas-pz-sel-grid" data-sel-grid></div>
        <button type="button" class="brumas-btn brumas-btn--primary brumas-btn--sm" data-sel-submit>Confirmar Seleção</button>
        <p class="brumas-pz-feedback" data-sel-fb aria-live="polite">Selecione apenas os elementos corretos.</p>
      </div>
    `;

    const grid = stage.querySelector('[data-sel-grid]');
    const fb = stage.querySelector('[data-sel-fb]');
    const submitBtn = stage.querySelector('[data-sel-submit]');

    const paint = () => {
        grid.innerHTML = cfg
            .map(
                (item) =>
                    `<button type="button" class="brumas-pz-sel-item${picked.has(item.id) ? ' is-picked' : ''}" data-sel-id="${item.id}" aria-pressed="${picked.has(item.id)}">${item.label}</button>`
            )
            .join('');
    };

    grid.addEventListener('click', (ev) => {
        if (root.classList.contains('is-solved')) return;
        const btn = ev.target.closest('[data-sel-id]');
        if (!btn) return;
        const id = btn.dataset.selId;
        if (picked.has(id)) picked.delete(id);
        else picked.add(id);
        paint();
    });

    submitBtn.addEventListener('click', () => {
        const res = evaluateSelection([...picked], cfg);
        if (res.solved) {
            fb.textContent = 'Seleção exata confirmada!';
            fb.classList.add('is-ok');
            submitBtn.disabled = true;
            unlockAcervoContent(root, solvedLabel);
        } else {
            fb.textContent = `Seleção incorreta (${res.pickedCount} marcados; esperado ${res.expectedCount} corretos).`;
            fb.classList.remove('is-ok');
        }
    });

    paint();
}

/* 5. ORDER (Ordenar) */
function mountOrderPuzzle(root, answer, solvedLabel) {
    const stage = root.querySelector('[data-acervo-stage]');
    if (!stage) return;
    const target = parseOrderItems(answer);
    const current = shuffleNotSolved(target);

    stage.innerHTML = `
      <div class="brumas-pz-order">
        <ol class="brumas-pz-order-list" data-ord-list></ol>
        <button type="button" class="brumas-btn brumas-btn--primary brumas-btn--sm" data-ord-submit>Confirmar Ordem</button>
        <p class="brumas-pz-feedback" data-ord-fb aria-live="polite">Organize os itens na sequência correta.</p>
      </div>
    `;

    const listEl = stage.querySelector('[data-ord-list]');
    const fb = stage.querySelector('[data-ord-fb]');
    const submitBtn = stage.querySelector('[data-ord-submit]');

    const paint = () => {
        listEl.innerHTML = current
            .map(
                (label, idx) => `
              <li class="brumas-pz-order-row">
                <span class="brumas-pz-order-num">${idx + 1}.</span>
                <span class="brumas-pz-order-label">${label}</span>
                <span class="brumas-pz-order-btns">
                  <button type="button" class="brumas-pz-dial-btn" data-ord-move="${idx}:-1" ${idx === 0 ? 'disabled' : ''}>▲</button>
                  <button type="button" class="brumas-pz-dial-btn" data-ord-move="${idx}:1" ${idx === current.length - 1 ? 'disabled' : ''}>▼</button>
                </span>
              </li>
            `
            )
            .join('');
    };

    listEl.addEventListener('click', (ev) => {
        if (root.classList.contains('is-solved')) return;
        const btn = ev.target.closest('[data-ord-move]');
        if (!btn) return;
        const [idxStr, deltaStr] = btn.dataset.ordMove.split(':');
        const idx = Number(idxStr);
        const nextIdx = idx + Number(deltaStr);
        if (nextIdx < 0 || nextIdx >= current.length) return;
        [current[idx], current[nextIdx]] = [current[nextIdx], current[idx]];
        paint();
    });

    submitBtn.addEventListener('click', () => {
        const res = evaluateOrder(current, target);
        if (res.solved) {
            fb.textContent = 'Ordem perfeita!';
            fb.classList.add('is-ok');
            submitBtn.disabled = true;
            unlockAcervoContent(root, solvedLabel);
        } else {
            fb.textContent = `${res.exact}/${res.total} itens já estão na posição correta.`;
            fb.classList.remove('is-ok');
        }
    });

    paint();
}

/* 6. MATCH (Combinar com pistas falsas de 1 lado) */
function mountMatchPuzzle(root, pairsText, solvedLabel) {
    const stage = root.querySelector('[data-acervo-stage]');
    if (!stage) return;
    const cfg = parseMatchConfig(pairsText);
    let selectedLeft = null;
    const linked = new Map();

    stage.innerHTML = `
      <div class="brumas-pz-match">
        <div class="brumas-pz-match-cols">
          <div class="brumas-pz-match-col" data-match-left></div>
          <div class="brumas-pz-match-col" data-match-right></div>
        </div>
        <p class="brumas-pz-feedback" data-match-fb aria-live="polite">Selecione um item da esquerda e ligue ao par correto da direita.</p>
      </div>
    `;

    const leftEl = stage.querySelector('[data-match-left]');
    const rightEl = stage.querySelector('[data-match-right]');
    const fb = stage.querySelector('[data-match-fb]');

    const paint = () => {
        leftEl.innerHTML = cfg.left
            .map(
                (a) =>
                    `<button type="button" class="brumas-pz-sel-item${selectedLeft === a ? ' is-picked' : ''}${linked.has(a) ? ' is-linked' : ''}" data-ml="${a}">${a}${linked.has(a) ? ` → ${linked.get(a)}` : ''}</button>`
            )
            .join('');
        rightEl.innerHTML = cfg.right
            .map(
                (b) =>
                    `<button type="button" class="brumas-pz-sel-item${[...linked.values()].includes(b) ? ' is-linked' : ''}" data-mr="${b}">${b}</button>`
            )
            .join('');

        const solved =
            linked.size === cfg.pairs.length &&
            cfg.pairs.every((p) => linked.get(p.a) === p.b);
        if (solved) {
            fb.textContent = 'Todos os pares combinados!';
            fb.classList.add('is-ok');
            unlockAcervoContent(root, solvedLabel);
        }
    };

    leftEl.addEventListener('click', (ev) => {
        if (root.classList.contains('is-solved')) return;
        const btn = ev.target.closest('[data-ml]');
        if (!btn) return;
        const a = btn.dataset.ml;
        if (linked.has(a)) {
            linked.delete(a);
            selectedLeft = null;
        } else {
            selectedLeft = selectedLeft === a ? null : a;
        }
        paint();
    });

    rightEl.addEventListener('click', (ev) => {
        if (root.classList.contains('is-solved') || !selectedLeft) return;
        const btn = ev.target.closest('[data-mr]');
        if (!btn) return;
        linked.set(selectedLeft, btn.dataset.mr);
        selectedLeft = null;
        paint();
    });

    paint();
}

/* 8. ASSEMBLE (Montar imagem cortada em 3x3) */
function mountAssemblePuzzle(root, imageUrl, solvedLabel) {
    const stage = root.querySelector('[data-acervo-stage]');
    if (!stage) return;
    const img = imageUrl || 'systems/brumas-rpg/assets/cards/back-occult.jpg';
    const order = createAssembleOrder(9);
    let selectedPos = null;
    let swaps = 0;

    stage.innerHTML = `
      <div class="brumas-pz-assemble">
        <div class="brumas-pz-assemble-grid" data-asm-grid></div>
        <p class="brumas-pz-feedback" data-asm-fb aria-live="polite">Clique em duas peças para trocar de lugar até remontar a figura.</p>
      </div>
    `;

    const grid = stage.querySelector('[data-asm-grid]');
    const fb = stage.querySelector('[data-asm-fb]');

    const paint = () => {
        grid.innerHTML = order
            .map((tileIdx, pos) => {
                const row = Math.floor(tileIdx / 3);
                const col = tileIdx % 3;
                const bx = col * 50;
                const by = row * 50;
                return `<button type="button" class="brumas-pz-asm-tile${selectedPos === pos ? ' is-picked' : ''}" data-asm-pos="${pos}" style="background-image:url('${img}');background-position:${bx}% ${by}%" aria-label="Peça ${pos + 1}"></button>`;
            })
            .join('');
        if (isAssembleSolved(order)) {
            fb.textContent = `Figura remontada em ${swaps} troca(s)!`;
            fb.classList.add('is-ok');
            unlockAcervoContent(root, solvedLabel);
        }
    };

    grid.addEventListener('click', (ev) => {
        if (root.classList.contains('is-solved')) return;
        const btn = ev.target.closest('[data-asm-pos]');
        if (!btn) return;
        const pos = Number(btn.dataset.asmPos);
        if (selectedPos === null) {
            selectedPos = pos;
        } else if (selectedPos === pos) {
            selectedPos = null;
        } else {
            [order[selectedPos], order[pos]] = [order[pos], order[selectedPos]];
            selectedPos = null;
            swaps += 1;
        }
        paint();
    });

    paint();
}

/* 10. ROUTE (Rota — labirinto/trilha 4x4 sobre mapa opcional) */
function mountRoutePuzzle(root, answer, imageUrl, solvedLabel) {
    const stage = root.querySelector('[data-acervo-stage]');
    if (!stage) return;
    const cfg = parseRouteConfig(answer);
    let path = [cfg.start];

    stage.innerHTML = `
      <div class="brumas-pz-route">
        <div class="brumas-pz-route-grid" data-route-grid${imageUrl ? ` style="background-image:url('${imageUrl}')"` : ''}></div>
        <div class="brumas-pz-seq-bar">
          <button type="button" class="brumas-btn brumas-btn--sm" data-route-reset>Reiniciar Rota</button>
          <span class="brumas-pz-seq-progress" data-route-steps>Passos: 1</span>
        </div>
        <p class="brumas-pz-feedback" data-route-fb aria-live="polite">Trace o caminho da Origem (S) até o Destino (E) clicando em casas vizinhas.</p>
      </div>
    `;

    const grid = stage.querySelector('[data-route-grid]');
    const stepsEl = stage.querySelector('[data-route-steps]');
    const fb = stage.querySelector('[data-route-fb]');
    const resetBtn = stage.querySelector('[data-route-reset]');

    const paint = () => {
        const current = path[path.length - 1];
        grid.innerHTML = Array.from({ length: 16 }, (_, idx) => {
            const inPath = path.includes(idx);
            const isStart = idx === cfg.start;
            const isEnd = idx === cfg.end;
            const label = isStart ? 'S' : isEnd ? 'E' : inPath ? '•' : '';
            return `<button type="button" class="brumas-pz-route-cell${inPath ? ' is-visited' : ''}${idx === current ? ' is-current' : ''}${isStart ? ' is-start' : ''}${isEnd ? ' is-end' : ''}" data-route-idx="${idx}">${label}</button>`;
        }).join('');
        stepsEl.textContent = `Passos: ${path.length}`;
        if (evaluateRoute(path, cfg.solution)) {
            fb.textContent = 'Rota secreta desvendada!';
            fb.classList.add('is-ok');
            unlockAcervoContent(root, solvedLabel);
        }
    };

    grid.addEventListener('click', (ev) => {
        if (root.classList.contains('is-solved')) return;
        const btn = ev.target.closest('[data-route-idx]');
        if (!btn) return;
        const idx = Number(btn.dataset.routeIdx);
        const last = path[path.length - 1];
        if (path.length > 1 && idx === path[path.length - 2]) {
            path.pop();
            paint();
            return;
        }
        if (!path.includes(idx) && areAdjacentOnGrid(last, idx, 4)) {
            path.push(idx);
            if (idx === cfg.end && !evaluateRoute(path, cfg.solution)) {
                fb.textContent = 'Você chegou ao destino, mas por um caminho falso — reinicie e tente outra rota!';
            }
            paint();
        }
    });

    resetBtn.addEventListener('click', () => {
        path = [cfg.start];
        fb.textContent = 'Trace o caminho da Origem (S) até o Destino (E) clicando em casas vizinhas.';
        fb.classList.remove('is-ok');
        paint();
    });

    paint();
}

/* 9. SYMBOLS / CONNECT (Ligar os Símbolos / Constelação / Circuito) */
function mountSymbolsPuzzle(root, solvedLabel) {
    const solution = parseAcervoPairs(root.dataset.acervoPairs ?? '').edges;
    const buttons = [...root.querySelectorAll('[data-acervo-node]')];
    const lines = root.querySelector('.brumas-acervo-lines');
    const status = root.querySelector('[data-acervo-status]');
    const reset = root.querySelector('[data-acervo-reset]');
    const content = root.closest('.brumas-acervo')?.querySelector('[data-acervo-content]') ?? null;
    const contentLocked = Boolean(content?.hasAttribute('hidden'));
    const coords = new Map(
        buttons.map((button) => [
            button.dataset.acervoNode,
            { x: Number(button.dataset.acervoX), y: Number(button.dataset.acervoY) },
        ])
    );
    let state = emptyAcervoPuzzleState();

    const paint = () => {
        const solved = isAcervoPuzzleSolved(state, solution);
        for (const button of buttons) {
            const id = button.dataset.acervoNode;
            const selected = state.selected === id;
            button.classList.toggle('is-selected', selected);
            button.setAttribute('aria-pressed', selected ? 'true' : 'false');
            button.classList.toggle(
                'is-linked',
                state.edges.some((edge) => edge.a === id || edge.b === id)
            );
        }
        if (lines) {
            lines.replaceChildren(
                ...state.edges.flatMap((edge) => {
                    const a = coords.get(edge.a);
                    const b = coords.get(edge.b);
                    if (!a || !b) return [];
                    const line = document.createElementNS(SVG_NS, 'line');
                    line.setAttribute('x1', String(a.x));
                    line.setAttribute('y1', String(a.y));
                    line.setAttribute('x2', String(b.x));
                    line.setAttribute('y2', String(b.y));
                    line.setAttribute('class', 'brumas-acervo-line');
                    return [line];
                })
            );
        }
        root.classList.toggle('is-solved', solved);
        if (status) status.textContent = solved ? solvedLabel : '';
        if (content && contentLocked) {
            content.toggleAttribute('hidden', !solved);
            content.classList.toggle('is-revealed', solved);
        }
    };

    for (const button of buttons) {
        button.addEventListener('click', () => {
            state = connectAcervoNodes(state, button.dataset.acervoNode);
            paint();
        });
    }
    reset?.addEventListener('click', () => {
        state = emptyAcervoPuzzleState();
        paint();
    });
    paint();
}

/* BONUS: TERMINAL INTERATIVO */
function mountTerminalPuzzle(root, answer, solvedLabel) {
    const stage = root.querySelector('[data-acervo-stage]');
    if (!stage) return;
    let commands = [];
    try {
        commands = JSON.parse(root.dataset.acervoCommands || '[]');
    } catch {
        commands = [];
    }

    stage.innerHTML = `
      <div class="brumas-pz-terminal">
        <div class="brumas-pz-term-log" data-term-log>
          <p class="brumas-pz-term-line brumas-pz-term-line--sys">BRUMAS-OS v4.2 // TERMINAL DE ACESSO RESTRITO</p>
          <p class="brumas-pz-term-line">Digite <code>ajuda</code> para comandos ou insira a senha de desbloqueio.</p>
        </div>
        <div class="brumas-pz-term-input-row">
          <span class="brumas-pz-term-prompt">&gt;</span>
          <input type="text" class="brumas-pz-term-input" data-term-input placeholder="ajuda / unlock <senha>" autocomplete="off">
          <button type="button" class="brumas-btn brumas-btn--sm" data-term-run>Executar</button>
        </div>
      </div>
    `;

    const log = stage.querySelector('[data-term-log]');
    const input = stage.querySelector('[data-term-input]');
    const runBtn = stage.querySelector('[data-term-run]');

    const appendLine = (text, cls = '') => {
        const p = document.createElement('p');
        p.className = `brumas-pz-term-line ${cls}`.trim();
        p.textContent = text;
        log.appendChild(p);
        log.scrollTop = log.scrollHeight;
    };

    const submit = () => {
        const raw = input.value;
        if (!raw.trim()) return;
        appendLine(`> ${raw}`, 'brumas-pz-term-line--cmd');
        input.value = '';
        const res = evaluateTerminalCommand(raw, { answer, commands });
        if (res.action === 'clear') {
            log.innerHTML = '';
            return;
        }
        for (const line of res.lines) {
            appendLine(
                line,
                res.solved
                    ? 'brumas-pz-term-line--ok'
                    : res.action === 'deny'
                      ? 'brumas-pz-term-line--err'
                      : ''
            );
        }
        if (res.solved) {
            input.disabled = true;
            runBtn.disabled = true;
            unlockAcervoContent(root, solvedLabel);
        }
    };

    runBtn.addEventListener('click', submit);
    input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
            ev.preventDefault();
            submit();
        }
    });
}

/* 7. ROTATE / VAULT (Girar discos / Cofre Rotativo) */
function mountVaultPuzzle(root, answer, solvedLabel) {
    const stage = root.querySelector('[data-acervo-stage]');
    if (!stage) return;
    const secret = normalizeVaultCode(answer);
    const isNumeric = /^[0-9]+$/.test(secret);
    const alphabet = isNumeric ? '0123456789' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const dials = Array(secret.length).fill(0);
    let attempts = 0;

    stage.innerHTML = `
      <div class="brumas-pz-vault">
        <div class="brumas-pz-dials" data-vault-dials></div>
        <div class="brumas-pz-vault-actions">
          <button type="button" class="brumas-btn brumas-btn--primary brumas-btn--sm" data-vault-test>
            <i class="fa-solid fa-unlock-keyhole" aria-hidden="true"></i> Testar Combinação
          </button>
        </div>
        <p class="brumas-pz-feedback" data-vault-feedback aria-live="polite">Gire os tambores e teste a combinação (${secret.length} posições).</p>
      </div>
    `;

    const dialsEl = stage.querySelector('[data-vault-dials]');
    const fb = stage.querySelector('[data-vault-feedback]');
    const testBtn = stage.querySelector('[data-vault-test]');

    const renderDials = () => {
        dialsEl.innerHTML = dials
            .map(
                (val, idx) => `
              <div class="brumas-pz-dial" data-dial-idx="${idx}">
                <button type="button" class="brumas-pz-dial-btn" data-dial-step="1" aria-label="Subir tambor ${idx + 1}">▲</button>
                <span class="brumas-pz-dial-val">${alphabet[val]}</span>
                <button type="button" class="brumas-pz-dial-btn" data-dial-step="-1" aria-label="Descer tambor ${idx + 1}">▼</button>
              </div>
            `
            )
            .join('');
    };

    dialsEl.addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-dial-step]');
        if (!btn) return;
        const idx = Number(btn.closest('[data-dial-idx]').dataset.dialIdx);
        const step = Number(btn.dataset.dialStep);
        dials[idx] = (dials[idx] + step + alphabet.length) % alphabet.length;
        renderDials();
    });

    testBtn.addEventListener('click', () => {
        attempts += 1;
        const guess = dials.map((i) => alphabet[i]).join('');
        const res = evaluateVaultGuess(guess, secret);
        if (res.solved) {
            fb.textContent = `Cofre aberto em ${attempts} tentativa(s)!`;
            fb.classList.add('is-ok');
            testBtn.disabled = true;
            unlockAcervoContent(root, solvedLabel);
        } else {
            fb.textContent = `Tentativa #${attempts} (${guess}): ${res.exact} na posição exata, ${res.misplaced} em outra posição.`;
            fb.classList.remove('is-ok');
        }
    });

    renderDials();
}

/* BONUS: DISCO DE CIFRA DE CÉSAR */
function mountCipherPuzzle(root, answer, solvedLabel) {
    const stage = root.querySelector('[data-acervo-stage]');
    if (!stage) return;
    const cfg = parseCipherConfig(answer);
    let offset = 0;

    stage.innerHTML = `
      <div class="brumas-pz-cipher">
        <div class="brumas-pz-cipher-box" data-cipher-preview></div>
        <div class="brumas-pz-cipher-controls">
          <button type="button" class="brumas-btn brumas-btn--sm" data-cipher-step="-1">−</button>
          <input type="range" min="0" max="25" value="0" data-cipher-range aria-label="Deslocamento da cifra">
          <button type="button" class="brumas-btn brumas-btn--sm" data-cipher-step="1">+</button>
          <span class="brumas-pz-cipher-shift" data-cipher-shift>Chave: 0</span>
        </div>
        <button type="button" class="brumas-btn brumas-btn--primary brumas-btn--sm" data-cipher-confirm>
          <i class="fa-solid fa-key" aria-hidden="true"></i> Confirmar Decifração
        </button>
        <p class="brumas-pz-feedback" data-cipher-feedback aria-live="polite"></p>
      </div>
    `;

    const preview = stage.querySelector('[data-cipher-preview]');
    const range = stage.querySelector('[data-cipher-range]');
    const shiftEl = stage.querySelector('[data-cipher-shift]');
    const fb = stage.querySelector('[data-cipher-feedback]');
    const confirmBtn = stage.querySelector('[data-cipher-confirm]');

    const paint = () => {
        preview.textContent = caesarShift(cfg.encoded, -offset);
        range.value = String(offset);
        shiftEl.textContent = `Chave: ${offset}`;
    };

    stage.addEventListener('click', (ev) => {
        const stepBtn = ev.target.closest('[data-cipher-step]');
        if (!stepBtn) return;
        offset = (offset + Number(stepBtn.dataset.cipherStep) + 26) % 26;
        paint();
    });
    range.addEventListener('input', () => {
        offset = Number(range.value) || 0;
        paint();
    });
    confirmBtn.addEventListener('click', () => {
        if (offset === cfg.shift) {
            fb.textContent = 'Cifra alinhada com sucesso!';
            fb.classList.add('is-ok');
            confirmBtn.disabled = true;
            unlockAcervoContent(root, solvedLabel);
        } else {
            fb.textContent = 'O texto ainda parece embaralhado — tente outro deslocamento.';
            fb.classList.remove('is-ok');
        }
    });

    paint();
}

/* 2. SEQUENCE (Sequência / Simon Says com embaralhar) */
function mountSequencePuzzle(root, answer, solvedLabel) {
    const stage = root.querySelector('[data-acervo-stage]');
    if (!stage) return;
    const target = parseSequenceSteps(answer);
    const uniquePads = shuffleNotSolved([...new Set(target)]);
    let input = [];
    let playing = false;

    stage.innerHTML = `
      <div class="brumas-pz-sequence">
        <div class="brumas-pz-seq-pads" data-seq-pads>
          ${uniquePads
              .map(
                  (label) =>
                      `<button type="button" class="brumas-pz-seq-pad" data-seq-pad="${label}">${label}</button>`
              )
              .join('')}
        </div>
        <div class="brumas-pz-seq-bar">
          <button type="button" class="brumas-btn brumas-btn--sm" data-seq-play>
            <i class="fa-solid fa-play" aria-hidden="true"></i> Mostrar Pulso Arcano
          </button>
          <span class="brumas-pz-seq-progress" data-seq-progress>0 / ${target.length}</span>
        </div>
        <p class="brumas-pz-feedback" data-seq-feedback aria-live="polite">Observe a ordem dos pulsos e repita o selo.</p>
      </div>
    `;

    const pads = [...stage.querySelectorAll('[data-seq-pad]')];
    const playBtn = stage.querySelector('[data-seq-play]');
    const prog = stage.querySelector('[data-seq-progress]');
    const fb = stage.querySelector('[data-seq-feedback]');

    const flashPad = (label, ms = 420) =>
        new Promise((resolve) => {
            const btn = pads.find((p) => p.dataset.seqPad === label);
            if (!btn) return resolve();
            btn.classList.add('is-lit');
            setTimeout(() => {
                btn.classList.remove('is-lit');
                setTimeout(resolve, 140);
            }, ms);
        });

    playBtn.addEventListener('click', async () => {
        if (playing) return;
        playing = true;
        input = [];
        prog.textContent = `0 / ${target.length}`;
        fb.textContent = 'Memorize a sequência...';
        for (const step of target) {
            await flashPad(step, 460);
        }
        fb.textContent = 'Sua vez! Repita a sequência na ordem exata.';
        playing = false;
    });

    for (const pad of pads) {
        pad.addEventListener('click', () => {
            if (playing || root.classList.contains('is-solved')) return;
            const val = pad.dataset.seqPad;
            pad.classList.add('is-lit');
            setTimeout(() => pad.classList.remove('is-lit'), 220);
            input.push(val);
            const res = evaluateSequenceInput(input, target);
            if (!res.validPrefix) {
                input = [];
                prog.textContent = `0 / ${target.length}`;
                fb.textContent = 'Selo rompido! Sequência incorreta — tente novamente.';
                fb.classList.remove('is-ok');
                return;
            }
            prog.textContent = `${res.progress} / ${res.total}`;
            if (res.solved) {
                fb.textContent = 'Sequência arcana completada!';
                fb.classList.add('is-ok');
                unlockAcervoContent(root, solvedLabel);
            } else {
                fb.textContent = `Correto (${res.progress}/${res.total})...`;
            }
        });
    }
}

/* BONUS: LIGHTS OUT 3x3 */
function mountLightsPuzzle(root, answer, solvedLabel) {
    const stage = root.querySelector('[data-acervo-stage]');
    if (!stage) return;
    let board = createLightsBoard(answer);
    let moves = 0;

    stage.innerHTML = `
      <div class="brumas-pz-lights">
        <div class="brumas-pz-lights-grid" data-lights-grid></div>
        <div class="brumas-pz-seq-bar">
          <button type="button" class="brumas-btn brumas-btn--sm" data-lights-reset>
            <i class="fa-solid fa-rotate-left" aria-hidden="true"></i> Reiniciar Selos
          </button>
          <span class="brumas-pz-seq-progress" data-lights-moves>Jogadas: 0</span>
        </div>
        <p class="brumas-pz-feedback" data-lights-feedback aria-live="polite">Acenda todos os 9 selos (cada clique inverte o selo e seus vizinhos).</p>
      </div>
    `;

    const grid = stage.querySelector('[data-lights-grid]');
    const movesEl = stage.querySelector('[data-lights-moves]');
    const fb = stage.querySelector('[data-lights-feedback]');
    const resetBtn = stage.querySelector('[data-lights-reset]');

    const paint = () => {
        grid.innerHTML = board
            .map(
                (lit, idx) =>
                    `<button type="button" class="brumas-pz-light-cell${lit ? ' is-lit' : ''}" data-light-idx="${idx}" aria-pressed="${lit}">✦</button>`
            )
            .join('');
        movesEl.textContent = `Jogadas: ${moves}`;
        if (isLightsSolved(board)) {
            fb.textContent = `Todos os 9 selos acesos em ${moves} jogada(s)!`;
            fb.classList.add('is-ok');
            unlockAcervoContent(root, solvedLabel);
        }
    };

    grid.addEventListener('click', (ev) => {
        if (root.classList.contains('is-solved')) return;
        const cell = ev.target.closest('[data-light-idx]');
        if (!cell) return;
        board = toggleLightsCell(board, Number(cell.dataset.lightIdx));
        moves += 1;
        paint();
    });

    resetBtn.addEventListener('click', () => {
        board = createLightsBoard(answer);
        moves = 0;
        fb.textContent = 'Acenda todos os 9 selos (cada clique inverte o selo e seus vizinhos).';
        fb.classList.remove('is-ok');
        paint();
    });

    paint();
}
