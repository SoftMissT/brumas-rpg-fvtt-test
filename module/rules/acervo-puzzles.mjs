/**
 * Pure mechanical engines for all 10 official Portal Brumas puzzles
 * (+ `terminal` and `lights` bonus minigames), inline text locks (`[puzzle]...[/puzzle]`),
 * and Device (`Dispositivo`) interactive controls.
 *
 * Official 10 types:
 *  1. `word`       Palavra ou código (senha, PIN, múltiplas respostas, tentativas, dica)
 *  2. `sequence`   Sequência (runas/selos em ordem + embaralhar)
 *  3. `switches`   Interruptores (alavancas, velas, relés ON/OFF)
 *  4. `selection`  Seleção (marcar ingredientes/evidências corretas)
 *  5. `order`      Ordenar (cronologia, linhagem, ritual)
 *  6. `match`      Combinar (pares + pistas falsas de 1 lado; alias compatível: `symbols`)
 *  7. `rotate`     Girar (discos, anéis, fechaduras/cofre; alias compatível: `vault`)
 *  8. `assemble`   Montar (imagem cortada em peças 3x3)
 *  9. `connect`    Conectar (constelação/suspeitos/circuito com fundo de mapa)
 * 10. `route`      Rota (labirinto/trilha com caminhos falsos)
 * Bonus: `terminal`, `cipher`, `lights`
 */
export const ACERVO_PUZZLE_TYPES = Object.freeze([
    'none',
    'word',
    'sequence',
    'switches',
    'selection',
    'order',
    'match',
    'rotate',
    'assemble',
    'connect',
    'route',
    'terminal',
    'cipher',
    'lights',
    // Legacy aliases preserved for backward compatibility
    'symbols',
    'vault',
]);
export const ACERVO_PUZZLE_TYPE_LABELS = Object.freeze({
    none: 'BRUMAS.Acervo.PuzzleType.none',
    word: 'BRUMAS.Acervo.PuzzleType.word',
    sequence: 'BRUMAS.Acervo.PuzzleType.sequence',
    switches: 'BRUMAS.Acervo.PuzzleType.switches',
    selection: 'BRUMAS.Acervo.PuzzleType.selection',
    order: 'BRUMAS.Acervo.PuzzleType.order',
    match: 'BRUMAS.Acervo.PuzzleType.match',
    rotate: 'BRUMAS.Acervo.PuzzleType.rotate',
    assemble: 'BRUMAS.Acervo.PuzzleType.assemble',
    connect: 'BRUMAS.Acervo.PuzzleType.connect',
    route: 'BRUMAS.Acervo.PuzzleType.route',
    terminal: 'BRUMAS.Acervo.PuzzleType.terminal',
    cipher: 'BRUMAS.Acervo.PuzzleType.cipher',
    lights: 'BRUMAS.Acervo.PuzzleType.lights',
});
export function normalizePuzzleText(value, { ignoreAccents = true, ignoreCase = true } = {}) {
    let s = String(value ?? '').trim();
    if (ignoreAccents) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (ignoreCase) s = s.toLowerCase();
    return s;
}
/* 1. WORD / CODE (Palavra ou código  múltiplas respostas aceitas, uma por linha ou separadas por `|`) */
export function evaluateWordAnswer(attempt = '', acceptedRaw = '', options = {}) {
    const accepted = String(acceptedRaw ?? '')
        .split(/[\r\n|]+/)
        .map((s) => normalizePuzzleText(s, options))
        .filter(Boolean);
    const targets = accepted.length ? accepted : ['brumas'];
    const clean = normalizePuzzleText(attempt, options);
    return {
        solved: Boolean(clean) && targets.includes(clean),
        acceptedCount: targets.length,
    };
}
/* 2. SEQUENCE (Sequência  runas/selos em ordem) */
export function parseSequenceSteps(answer = '') {
    const items = String(answer ?? '')
        .split(/[,|\r\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    return items.length >= 2 ? items.slice(0, 8) : ['Lua', 'Sol', 'Corvo', 'Fogo'];
}
export function evaluateSequenceInput(inputSteps = [], targetSteps = []) {
    const attempt = Array.isArray(inputSteps) ? inputSteps : [];
    const target = Array.isArray(targetSteps) ? targetSteps : [];
    for (let i = 0; i < attempt.length; i++) {
        if (normalizePuzzleText(attempt[i]) !== normalizePuzzleText(target[i])) {
            return {
                validPrefix: false,
                solved: false,
                progress: i,
                total: target.length,
            };
        }
    }
    return {
        validPrefix: true,
        solved: target.length > 0 && attempt.length === target.length,
        progress: attempt.length,
        total: target.length,
    };
}
/* 3. SWITCHES (Interruptores  alavancas, velas, relés: "Vela 1:1, Vela 2:0, Vela 3:1") */
export function parseSwitchesConfig(answer = '') {
    const entries = String(answer ?? '')
        .split(/[,|\r\n]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((token, idx) => {
            const [rawLabel, rawVal] = token.split(':');
            const label = (rawLabel ?? '').trim() || `Alavanca ${idx + 1}`;
            const target =
                rawVal === undefined
                    ? idx % 2 === 0
                    : ['1', 'on', 'true', 'sim'].includes(rawVal.trim().toLowerCase());
            return {
                id: `sw-${idx}`,
                label,
                target,
            };
        });
    return entries.length >= 2
        ? entries.slice(0, 8)
        : [
              {
                  id: 'sw-0',
                  label: 'Vela Norte',
                  target: true,
              },
              {
                  id: 'sw-1',
                  label: 'Vela Leste',
                  target: false,
              },
              {
                  id: 'sw-2',
                  label: 'Vela Sul',
                  target: true,
              },
              {
                  id: 'sw-3',
                  label: 'Vela Oeste',
                  target: true,
              },
          ];
}
export function evaluateSwitches(state = [], config = []) {
    const solved =
        config.length > 0 &&
        config.every((item, idx) => Boolean(state[idx]) === Boolean(item.target));
    const matched = config.filter(
        (item, idx) => Boolean(state[idx]) === Boolean(item.target)
    ).length;
    return {
        solved,
        matched,
        total: config.length,
    };
}
/* 4. SELECTION (Seleção  marcar itens corretos prefixados com `*`, ex: "*Sal Negro, Cinzas, *Sangue, Água") */
export function parseSelectionConfig(answer = '') {
    const items = String(answer ?? '')
        .split(/[,|\r\n]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((token, idx) => {
            const correct = token.startsWith('*');
            const label = (correct ? token.slice(1) : token).trim();
            return {
                id: `sel-${idx}`,
                label,
                correct,
            };
        })
        .filter((i) => i.label);
    if (items.length >= 2 && items.some((i) => i.correct)) return items.slice(0, 12);
    return [
        {
            id: 'sel-0',
            label: 'Sal Negro',
            correct: true,
        },
        {
            id: 'sel-1',
            label: 'Cinza Comum',
            correct: false,
        },
        {
            id: 'sel-2',
            label: 'Pena de Corvo',
            correct: true,
        },
        {
            id: 'sel-3',
            label: 'Água Turva',
            correct: false,
        },
    ];
}
export function evaluateSelection(selectedIds = [], config = []) {
    const picked = new Set(Array.isArray(selectedIds) ? selectedIds : []);
    const expected = config.filter((i) => i.correct).map((i) => i.id);
    const solved =
        expected.length > 0 &&
        picked.size === expected.length &&
        expected.every((id) => picked.has(id));
    return {
        solved,
        expectedCount: expected.length,
        pickedCount: picked.size,
    };
}
/* 5. ORDER (Ordenar  cronologia, linhagem, ritual; garante estado inicial embaralhado != solução) */
export function parseOrderItems(answer = '') {
    const items = String(answer ?? '')
        .split(/[,|\r\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    return items.length >= 3
        ? items.slice(0, 8)
        : ['Alvorada', 'Eclipse', 'Crepúsculo', 'Meia-Noite'];
}
export function shuffleNotSolved(items = []) {
    const list = [...items];
    if (list.length < 2) return list;
    // Deterministic non-identity rotation so it NEVER starts solved
    const rotated = [...list.slice(1), list[0]];
    if (rotated.length >= 4) {
        [rotated[0], rotated[2]] = [rotated[2], rotated[0]];
    }
    return rotated;
}
export function evaluateOrder(current = [], target = []) {
    const solved =
        target.length > 0 &&
        current.length === target.length &&
        target.every(
            (item, idx) => normalizePuzzleText(current[idx]) === normalizePuzzleText(item)
        );
    const exact = target.filter(
        (item, idx) => normalizePuzzleText(current[idx]) === normalizePuzzleText(item)
    ).length;
    return {
        solved,
        exact,
        total: target.length,
    };
}
/* 6. MATCH (Combinar  suporta pistas falsas de 1 lado: "Brasão Falso |") */
export function parseMatchConfig(pairsText = '') {
    const left = [];
    const right = [];
    const pairs = [];
    const seenL = new Set();
    const seenR = new Set();
    for (const rawLine of String(pairsText ?? '').split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const [aRaw, bRaw] = line.split('|');
        const a = (aRaw ?? '').trim();
        const b = (bRaw ?? '').trim();
        if (a && !seenL.has(a)) {
            seenL.add(a);
            left.push(a);
        }
        if (b && !seenR.has(b)) {
            seenR.add(b);
            right.push(b);
        }
        if (a && b)
            pairs.push({
                a,
                b,
            });
    }
    if (!pairs.length) {
        return {
            left: ['Corvo', 'Lobo', 'Serpente (Falsa)'],
            right: ['Casa Valen', 'Casa Drax'],
            pairs: [
                {
                    a: 'Corvo',
                    b: 'Casa Valen',
                },
                {
                    a: 'Lobo',
                    b: 'Casa Drax',
                },
            ],
        };
    }
    return {
        left,
        right,
        pairs,
    };
}
/* 7. ROTATE / VAULT (Girar discos/anéis/cofre rotativo com feedback parcial) */
export function normalizeVaultCode(answer = '') {
    const cleaned = String(answer ?? '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 6);
    return cleaned.length >= 3 ? cleaned : '4729';
}
export function evaluateVaultGuess(guess = '', secret = '4729') {
    const target = normalizeVaultCode(secret);
    const attempt = String(guess ?? '')
        .toUpperCase()
        .slice(0, target.length);
    if (attempt.length !== target.length) {
        return {
            solved: false,
            exact: 0,
            misplaced: 0,
            length: target.length,
        };
    }
    let exact = 0;
    const remTarget = [];
    const remAttempt = [];
    for (let i = 0; i < target.length; i++) {
        if (attempt[i] === target[i]) {
            exact += 1;
        } else {
            remTarget.push(target[i]);
            remAttempt.push(attempt[i]);
        }
    }
    let misplaced = 0;
    for (const ch of remAttempt) {
        const idx = remTarget.indexOf(ch);
        if (idx !== -1) {
            misplaced += 1;
            remTarget.splice(idx, 1);
        }
    }
    return {
        solved: exact === target.length,
        exact,
        misplaced,
        length: target.length,
    };
}
/* 8. ASSEMBLE (Montar  quebra-cabeça de imagem 3x3) */
export function createAssembleOrder(size = 9) {
    const base = Array.from(
        {
            length: size,
        },
        (_, i) => i
    );
    // Deterministic scrambled permutation (never starts solved)
    return [4, 0, 7, 2, 8, 1, 6, 3, 5].slice(0, size);
}
export function isAssembleSolved(order = []) {
    return (
        Array.isArray(order) && order.length > 0 && order.every((tileIdx, pos) => tileIdx === pos)
    );
}
/* 10. ROUTE (Rota  labirinto/trilha com caminhos falsos em grade 4x4) */
export function parseRouteConfig(answer = '') {
    // Sequence of grid indices 0..15 from start to end; default diagonal/winding path
    const nums = String(answer ?? '')
        .split(/[,\s->]+/)
        .map((n) => Number(n))
        .filter((n) => Number.isInteger(n) && n >= 0 && n < 16);
    const path = nums.length >= 3 ? nums : [0, 1, 5, 6, 10, 14, 15];
    return {
        gridSize: 4,
        start: path[0],
        end: path[path.length - 1],
        solution: path,
    };
}
export function areAdjacentOnGrid(a, b, cols = 4) {
    const ra = Math.floor(a / cols);
    const ca = a % cols;
    const rb = Math.floor(b / cols);
    const cb = b % cols;
    return Math.abs(ra - rb) + Math.abs(ca - cb) === 1;
}
export function evaluateRoute(playerPath = [], solution = []) {
    if (!Array.isArray(playerPath) || playerPath.length !== solution.length) return false;
    return solution.every((cell, idx) => playerPath[idx] === cell);
}
/* BONUS: TERMINAL INTERATIVO */
export function evaluateTerminalCommand(rawInput = '', { answer = '', commands = [] } = {}) {
    const input = String(rawInput ?? '').trim();
    const clean = normalizePuzzleText(input);
    const secret = normalizePuzzleText(answer || 'brumas');
    if (!clean)
        return {
            action: 'noop',
            solved: false,
            lines: [],
        };
    if (clean === 'clear' || clean === 'cls')
        return {
            action: 'clear',
            solved: false,
            lines: [],
        };
    const customCmds = (Array.isArray(commands) ? commands : []).map((raw) => {
        const str = String(raw ?? '').trim();
        const eqIdx = str.indexOf('=');
        if (eqIdx > 0) {
            return {
                cmd: normalizePuzzleText(str.slice(0, eqIdx)),
                label: str.slice(0, eqIdx).trim(),
                output: str.slice(eqIdx + 1).trim(),
            };
        }
        return {
            cmd: normalizePuzzleText(str),
            label: str,
            output: `[OK] Comando "${str}" executado.`,
        };
    });
    if (clean === 'help' || clean === 'ajuda' || clean === '?') {
        const extra = customCmds.length ? `, ${customCmds.map((c) => c.label).join(', ')}` : '';
        return {
            action: 'output',
            solved: false,
            lines: [
                `Comandos disponíveis: ajuda, help, ls, status, clear, unlock <senha>${extra}`,
                'Dica: digite "unlock <senha>" ou insira a senha diretamente.',
            ],
        };
    }
    if (clean === 'ls' || clean === 'dir') {
        return {
            action: 'output',
            solved: false,
            lines: ['[ARQUIVO BLOQUEADO] registro_confidencial.enc (requer autenticação)'],
        };
    }
    if (clean === 'status') {
        return {
            action: 'output',
            solved: false,
            lines: [`STATUS: BLOQUEADO | Chave esperada: ${secret.length} caracteres.`],
        };
    }
    const customHit = customCmds.find((c) => c.cmd && c.cmd === clean);
    if (customHit) {
        return {
            action: 'output',
            solved: false,
            lines: [customHit.output],
        };
    }
    const candidate = clean.startsWith('unlock ') ? clean.slice(7).trim() : clean;
    if (candidate === secret) {
        return {
            action: 'unlock',
            solved: true,
            lines: ['[ACESSO CONCEDIDO] Descriptografando conteúdo do Acervo...'],
        };
    }
    let matching = 0;
    const minLen = Math.min(candidate.length, secret.length);
    for (let i = 0; i < minLen; i++) {
        if (candidate[i] === secret[i]) matching += 1;
    }
    return {
        action: 'deny',
        solved: false,
        lines: [
            `[ACESSO NEGADO] "${input}" incorreto (${matching}/${secret.length} posições corretas).`,
        ],
    };
}
/* BONUS: CIPHER (César) */
export function parseCipherConfig(answer = '') {
    const raw = String(answer ?? '').trim();
    const parts = raw.split('|');
    if (parts.length >= 2 && Number.isInteger(Number(parts[0].trim()))) {
        const shift = ((Number(parts[0].trim()) % 26) + 26) % 26 || 7;
        const plain = parts.slice(1).join('|').trim() || 'AS BRUMAS REVELAM A VERDADE';
        return {
            shift,
            plain,
            encoded: caesarShift(plain, shift),
        };
    }
    const plain = raw || 'AS BRUMAS REVELAM A VERDADE';
    const shift = 7;
    return {
        shift,
        plain,
        encoded: caesarShift(plain, shift),
    };
}
export function caesarShift(text = '', shift = 0) {
    const s = ((Number(shift) % 26) + 26) % 26;
    return String(text ?? '').replace(/[A-Za-z]/g, (ch) => {
        const base = ch >= 'a' ? 97 : 65;
        return String.fromCharCode(((ch.charCodeAt(0) - base + s) % 26) + base);
    });
}
/* BONUS: LIGHTS OUT 3x3 */
export function toggleLightsCell(board = [], index = 0) {
    const next = [...board];
    if (index < 0 || index >= 9) return next;
    const row = Math.floor(index / 3);
    const col = index % 3;
    const flip = (r, c) => {
        if (r >= 0 && r < 3 && c >= 0 && c < 3) {
            const idx = r * 3 + c;
            next[idx] = !next[idx];
        }
    };
    flip(row, col);
    flip(row - 1, col);
    flip(row + 1, col);
    flip(row, col - 1);
    flip(row, col + 1);
    return next;
}
export function createLightsBoard(seedText = '') {
    let board = Array(9).fill(true);
    const customMoves = String(seedText ?? '')
        .split(/[,\s]+/)
        .map((n) => Number(n))
        .filter((n) => Number.isInteger(n) && n >= 0 && n < 9);
    const moves = customMoves.length ? customMoves : [0, 4, 8, 2];
    for (const m of moves) {
        board = toggleLightsCell(board, m);
    }
    if (isLightsSolved(board)) board = toggleLightsCell(board, 4);
    return board;
}
export function isLightsSolved(board = []) {
    return Array.isArray(board) && board.length === 9 && board.every(Boolean);
}
/**
 * Parse inline `[puzzle id="..." title="..." prompt="..." answer="..." hint="..."]protected text[/puzzle]` blocks.
 * Returns transformed HTML with `<div class="brumas-inline-puzzle" ...>` containers and extracted metadata.
 */
export function parseInlinePuzzles(html = '') {
    const source = String(html ?? '');
    const found = [];
    const regex = /\[puzzle([^\]]*)\]([\s\S]*?)\[\/puzzle\]/gi;
    const rendered = source.replace(regex, (full, attrsRaw, body) => {
        const attrs = {};
        for (const m of String(attrsRaw ?? '').matchAll(/(\w+)="([^"]*)"/g)) {
            attrs[m[1].toLowerCase()] = m[2];
        }
        const id = attrs.id || `pz-${found.length + 1}`;
        const title = attrs.title || 'Trava no texto';
        const prompt = attrs.prompt || 'Digite a resposta para revelar este trecho.';
        const answer = attrs.answer || 'brumas';
        const hint = attrs.hint || '';
        const type = ACERVO_PUZZLE_TYPES.includes(attrs.type) ? attrs.type : 'word';
        found.push({
            id,
            title,
            prompt,
            answer,
            hint,
            type,
        });
        const esc = (s) =>
            String(s)
                .replace(/&/g, '&amp;')
                .replace(/"/g, '&quot;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');
        return `<div class="brumas-inline-puzzle" data-inline-puzzle="${esc(id)}" data-inline-type="${esc(type)}" data-inline-answer="${esc(answer)}" data-inline-hint="${esc(hint)}"><div class="brumas-inline-puzzle-head"><strong><i class="fa-solid fa-lock" aria-hidden="true"></i> ${esc(title)}</strong><p>${esc(prompt)}</p></div><div class="brumas-inline-puzzle-controls"><input type="text" data-inline-input placeholder="Sua resposta..."><button type="button" class="brumas-btn brumas-btn--sm" data-inline-submit>Confirmar</button></div><p class="brumas-pz-feedback" data-inline-feedback aria-live="polite"></p><div class="brumas-inline-puzzle-body" data-inline-body hidden>${body}</div></div>`;
    });
    return {
        html: rendered,
        puzzles: found,
    };
}
/**
 * Parse Device (`Dispositivo`) hotspot controls: one per line `"x, y | Label | puzzleId | icon"`.
 */
export function parseDeviceControls(text = '') {
    const controls = [];
    for (const rawLine of String(text ?? '').split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const parts = line.split('|').map((s) => s.trim());
        const [xRaw, yRaw] = (parts[0] ?? '').split(',');
        const x = Math.max(5, Math.min(95, Number(xRaw) || 50));
        const y = Math.max(5, Math.min(95, Number(yRaw) || 50));
        const label = parts[1] || `Controle ${controls.length + 1}`;
        const targetPuzzleId = parts[2] || '';
        const icon = parts[3] || 'fa-gear';
        controls.push({
            id: `dev-${controls.length + 1}`,
            x,
            y,
            label,
            targetPuzzleId,
            icon,
        });
    }
    return controls;
}
