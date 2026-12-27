// Regras puras do FocoWave: tempo, datas, sequência, histórico, metas e sons.
// Funciona no navegador (window.Core) e no Node (testes).
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.Core = factory();
})(typeof self !== 'undefined' ? self : this, () => {
    const HISTORY_DAYS = 366;
    const MAX_SOUNDS = 3;
    const HEAT_MINUTES = [1, 30, 60, 120]; // mínimo de foco no dia para cada nível de cor

    const pad = (n) => String(n).padStart(2, '0');

    // 65 -> "01:05"; 3900 -> "1:05:00"
    function formatTime(totalSeconds) {
        const total = Math.max(0, Math.floor(totalSeconds));
        const hours = Math.floor(total / 3600);
        const rest = `${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`;
        return hours ? `${hours}:${rest}` : rest;
    }

    // 59 min -> "59min"; 90 min -> "1h30min"
    function formatMinutes(totalSeconds) {
        const minutes = Math.floor(totalSeconds / 60);
        return minutes < 60 ? `${minutes}min` : `${Math.floor(minutes / 60)}h${pad(minutes % 60)}min`;
    }

    // Inteiro dentro dos limites; vazio ou inválido vira o valor padrão.
    function clampInt(value, min, max, fallback) {
        const number = Number.parseInt(value, 10);
        return Number.isNaN(number) ? fallback : Math.min(max, Math.max(min, number));
    }

    // Data local (AAAA-MM-DD). toISOString() usa UTC e adianta o dia à noite no Brasil.
    function dayKey(date, offsetDays = 0) {
        const day = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offsetDays);
        return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
    }

    function parseJson(text, isValid, fallback) {
        try {
            const value = JSON.parse(text);
            return isValid(value) ? value : fallback;
        } catch {
            return fallback;
        }
    }

    const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

    function parseHistory(text) {
        const history = {};
        const amount = (value) => (Number.isFinite(value) && value > 0 ? value : 0);
        for (const [day, item] of Object.entries(parseJson(text, isObject, {}))) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !isObject(item)) continue;
            history[day] = {
                cycles: amount(item.cycles),
                focusSecs: amount(item.focusSecs),
                pauseSecs: amount(item.pauseSecs),
            };
        }
        return history;
    }

    // Soma no dia de "date" e descarta os dias antigos.
    function addToHistory(history, date, { cycles = 0, focusSecs = 0, pauseSecs = 0 }) {
        const today = dayKey(date);
        const oldest = dayKey(date, 1 - HISTORY_DAYS);
        const result = Object.fromEntries(Object.entries(history).filter(([day]) => day >= oldest));
        const current = result[today] ?? { cycles: 0, focusSecs: 0, pauseSecs: 0 };
        result[today] = {
            cycles: current.cycles + cycles,
            focusSecs: current.focusSecs + focusSecs,
            pauseSecs: current.pauseSecs + pauseSecs,
        };
        return result;
    }

    // streak = { date: último dia com ciclo completo, count }
    function advanceStreak(streak, date) {
        const today = dayKey(date);
        if (streak.date === today) return streak;
        return { date: today, count: streak.date === dayKey(date, -1) ? streak.count + 1 : 1 };
    }

    // A sequência só vale se houve ciclo hoje ou ontem.
    function currentStreak(streak, date) {
        return streak.date === dayKey(date) || streak.date === dayKey(date, -1) ? streak.count : 0;
    }

    // Maior quantidade de dias seguidos com ciclo completo.
    function longestStreak(history) {
        let best = 0;
        let run = 0;
        let previous = null;
        for (const day of Object.keys(history).filter((key) => history[key].cycles > 0).sort()) {
            const [year, month, date] = day.split('-').map(Number);
            run = previous === dayKey(new Date(year, month - 1, date), -1) ? run + 1 : 1;
            best = Math.max(best, run);
            previous = day;
        }
        return best;
    }

    // Quantos dias se passaram desde a segunda-feira.
    const daysSinceMonday = (date) => (date.getDay() + 6) % 7;

    // Soma da semana de "date", que começa na segunda-feira.
    function weekTotals(history, date) {
        const totals = { cycles: 0, focusSecs: 0 };
        for (let offset = -daysSinceMonday(date); offset <= 0; offset++) {
            const day = history[dayKey(date, offset)];
            totals.cycles += day?.cycles ?? 0;
            totals.focusSecs += day?.focusSecs ?? 0;
        }
        return totals;
    }

    // Dias das últimas semanas, da segunda-feira mais antiga até hoje.
    function heatmap(history, date, weeks) {
        const days = [];
        for (let offset = -daysSinceMonday(date) - 7 * (weeks - 1); offset <= 0; offset++) {
            const day = dayKey(date, offset);
            const focusSecs = history[day]?.focusSecs ?? 0;
            days.push({ day, focusSecs, level: HEAT_MINUTES.filter((minutes) => focusSecs >= minutes * 60).length });
        }
        return days;
    }

    // goal = { unit: 'cycles' ou 'minutes', target }; target 0 = sem meta
    function parseGoal(text) {
        const goal = parseJson(text, isObject, {});
        return { unit: goal.unit === 'minutes' ? 'minutes' : 'cycles', target: clampInt(goal.target, 0, 9999, 0) };
    }

    function goalProgress(goal, totals) {
        const done = goal.unit === 'minutes' ? Math.floor(totals.focusSecs / 60) : totals.cycles;
        return { done, reached: goal.target > 0 && done >= goal.target };
    }

    // mix = { som: volume de 0 a 1 }, com no máximo MAX_SOUNDS sons conhecidos
    function parseMix(text, knownSounds) {
        const valid = Object.entries(parseJson(text, isObject, {}))
            .filter(([id, volume]) => knownSounds.includes(id) && Number.isFinite(volume))
            .slice(0, MAX_SOUNDS);
        return Object.fromEntries(valid.map(([id, volume]) => [id, Math.min(1, Math.max(0, volume))]));
    }

    return { MAX_SOUNDS, longestStreak, weekTotals, heatmap, parseGoal, goalProgress, parseMix, formatTime, formatMinutes, clampInt, dayKey, parseJson, parseHistory, addToHistory, advanceStreak, currentStreak };
});
