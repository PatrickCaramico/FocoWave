// Regras puras do FocoWave: tempo, datas, sequência e histórico.
// Funciona no navegador (window.Core) e no Node (testes).
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.Core = factory();
})(typeof self !== 'undefined' ? self : this, () => {
    const HISTORY_DAYS = 366;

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

    return { formatTime, formatMinutes, clampInt, dayKey, parseJson, parseHistory, addToHistory, advanceStreak, currentStreak };
});
