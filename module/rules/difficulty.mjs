/**
 * Tabela de Dificuldade Atribuída (referência oficial do Brumas RPG).
 *
 * Cada célula é a chance (%) de obter PELO MENOS `difficulty` sucessos rolando `dice` d12,
 * em que um sucesso é qualquer resultado de 8 a 12 (p = 5/12). Gerada por código para nunca
 * divergir da regra: P(X >= k) com X ~ Binomial(n, 5/12).
 */

/** Chance de sucesso de um único d12 (faces 8, 9, 10, 11 e 12). */
export const D12_SUCCESS_CHANCE = 5 / 12;
/** Quantidade de dados exibida na tabela (colunas 1 a 13). */
export const DIFFICULTY_MAX_DICE = 13;

/** Os 9 níveis de Dificuldade Atribuída, na ordem da tabela oficial. */
export const DIFFICULTY_LEVELS = Object.freeze([
    { value: 1, key: 'easy' },
    { value: 2, key: 'moderate' },
    { value: 3, key: 'hard' },
    { value: 4, key: 'heroic' },
    { value: 5, key: 'enhanced' },
    { value: 6, key: 'superhuman' },
    { value: 7, key: 'legendary' },
    { value: 8, key: 'supernatural' },
    { value: 9, key: 'epic' },
]);

function binomial(n, k) {
    if (k < 0 || k > n) return 0;
    let result = 1;
    for (let i = 1; i <= k; i += 1) result = (result * (n - k + i)) / i;
    return result;
}

/**
 * Chance (0..1) de obter pelo menos `successes` sucessos com `dice` d12.
 * @param {number} dice
 * @param {number} successes
 * @param {number} [p]
 * @returns {number}
 */
export function successChance(dice, successes, p = D12_SUCCESS_CHANCE) {
    const n = Math.max(0, Math.trunc(dice));
    const k = Math.max(0, Math.trunc(successes));
    if (k === 0) return 1;
    if (k > n) return 0;
    let total = 0;
    for (let i = k; i <= n; i += 1) total += binomial(n, i) * p ** i * (1 - p) ** (n - i);
    return total;
}

/** Faixas de leitura rápida para o Mestre decidir se vale pedir o teste. */
export const ODDS_BANDS = Object.freeze([
    { min: 0, key: 'impossible' },
    { min: 0.001, key: 'desperate' },
    { min: 0.2, key: 'risky' },
    { min: 0.5, key: 'balanced' },
    { min: 0.8, key: 'likely' },
    { min: 0.95, key: 'almostSure' },
]);

/**
 * Responde "quão provável é?" para uma Dificuldade Atribuída e a quantidade de dados do jogador.
 * @param {{ dice: number, difficulty: number }} args
 * @returns {{ chance: number, percent: number, band: string }} chance em 0..1, percent truncado em 1 casa.
 */
export function describeOdds({ dice, difficulty }) {
    const chance = successChance(dice, difficulty);
    const percent = Math.floor(chance * 1000 + 1e-9) / 10;
    let band = ODDS_BANDS[0].key;
    for (const candidate of ODDS_BANDS) if (chance >= candidate.min) band = candidate.key;
    return { chance, percent, band };
}

/**
 * Normaliza os textos personalizados pelo Mestre (nome e descrição de cada nível 1..9).
 * Entrada inválida ou vazia volta ao padrão; nunca lança e nunca devolve HTML (o template escapa).
 * @param {unknown} stored valor salvo no setting do mundo
 * @returns {Record<number, { name: string, description: string }>}
 */
export function normalizeCustomLevels(stored) {
    const out = {};
    const source = stored && typeof stored === 'object' ? stored : {};
    for (const level of DIFFICULTY_LEVELS) {
        const entry = source[level.value] ?? source[String(level.value)] ?? {};
        const name = typeof entry.name === 'string' ? entry.name.trim().slice(0, 40) : '';
        const description =
            typeof entry.description === 'string' ? entry.description.trim().slice(0, 160) : '';
        out[level.value] = { name, description };
    }
    return out;
}

/**
 * Monta a tabela pronta para o template: uma linha por nível, uma célula por quantidade de dados.
 * Células impossíveis (menos dados que sucessos exigidos) vêm com `percent: null`.
 * @param {{ maxDice?: number }} [options]
 */
export function buildDifficultyTable({ maxDice = DIFFICULTY_MAX_DICE } = {}) {
    const diceColumns = Array.from({ length: maxDice }, (_, i) => i + 1);
    const rows = DIFFICULTY_LEVELS.map((level) => ({
        ...level,
        cells: diceColumns.map((dice) => {
            if (dice < level.value) return { dice, percent: null, label: '' };
            // A tabela oficial trunca para 1 casa (41,67% aparece como 41.6), não arredonda.
            const percent = Math.floor(successChance(dice, level.value) * 1000 + 1e-9) / 10;
            // Abaixo de 0,1% a tabela oficial deixa a célula vazia (ex.: D8 com 8 dados = 0,09%).
            if (percent === 0) return { dice, percent: null, label: '' };
            return { dice, percent, label: percent.toFixed(1) };
        }),
    }));
    return { diceColumns, rows };
}
