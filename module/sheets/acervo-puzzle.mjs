/**
 * Interactive Puzzle & Minigame runtime for Acervo Narrativo.
 * Supports all 6 modes:
 *  - `symbols`  (Ligar os Símbolos)
 *  - `terminal` (Console/Terminal interativo com comandos + senha)
 *  - `vault`    (Cofre rotativo com feedback parcial)
 *  - `cipher`   (Disco de Cifra de César ao vivo)
 *  - `sequence` (Memória / Sequência Arcana estilo Simon Says)
 *  - `lights`   (Minigame Lights Out 3x3)
 */
import {
    connectAcervoNodes,
    emptyAcervoPuzzleState,
    isAcervoPuzzleSolved,
    parseAcervoPairs,
} from '../rules/acervo.mjs';
import {
    caesarShift,
    createLightsBoard,
    evaluateSequenceInput,
    evaluateTerminalCommand,
    evaluateVaultGuess,
    isLightsSolved,
    normalizeVaultCode,
    parseCipherConfig,
    parseSequenceSteps,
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
    if (type === 'symbols') return mountSymbolsPuzzle(root, solvedLabel);
    if (type === 'terminal') return mountTerminalPuzzle(root, answer, solvedLabel);
    if (type === 'vault') return mountVaultPuzzle(root, answer, solvedLabel);
    if (type === 'cipher') return mountCipherPuzzle(root, answer, solvedLabel);
    if (type === 'sequence') return mountSequencePuzzle(root, answer, solvedLabel);
    if (type === 'lights') return mountLightsPuzzle(root, answer, solvedLabel);
}
/* 1. SYMBOLS (Ligar os Símbolos) */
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
            {
                x: Number(button.dataset.acervoX),
                y: Number(button.dataset.acervoY),
            },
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
/* 2. TERMINAL INTERATIVO */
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
          <p class="brumas-pz-term-line">Digite <code>help</code> para comandos ou insira a senha de desbloqueio.</p>
        </div>
        <div class="brumas-pz-term-input-row">
          <span class="brumas-pz-term-prompt">&gt;</span>
          <input type="text" class="brumas-pz-term-input" data-term-input placeholder="help / unlock <senha>" autocomplete="off">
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
        const res = evaluateTerminalCommand(raw, {
            answer,
            commands,
        });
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
/* 3. COFRE ROTATIVO (VAULT) */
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
/* 4. DISCO DE CIFRA DE CÉSAR (CIPHER) */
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
        const decoded = caesarShift(cfg.encoded, -offset);
        preview.textContent = decoded;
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
/* 5. SEQUÊNCIA ARCANA / SIMON SAYS (SEQUENCE) */
function mountSequencePuzzle(root, answer, solvedLabel) {
    const stage = root.querySelector('[data-acervo-stage]');
    if (!stage) return;
    const target = parseSequenceSteps(answer);
    const uniquePads = [...new Set(target)];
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
/* 6. MINIGAME LIGHTS OUT 3x3 (LIGHTS) */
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
