process.env.TZ = 'America/Sao_Paulo';

const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../assets/js/core.js');
const textos = require('../assets/js/i18n.js');

const NONE = { date: '', count: 0 };

test('tempo passa a mostrar horas a partir de 60 minutos', () => {
    assert.equal(Core.formatTime(1500), '25:00');
    assert.equal(Core.formatTime(3599), '59:59');
    assert.equal(Core.formatTime(3900), '1:05:00');
    assert.equal(Core.formatTime(36000), '10:00:00');
    assert.equal(Core.formatTime(-5), '00:00');
    assert.equal(Core.formatMinutes(3540), '59min');
    assert.equal(Core.formatMinutes(5400), '1h30min');
});

test('campos vazios, inválidos ou extremos ficam nos limites', () => {
    assert.equal(Core.clampInt('', 1, 60, 5), 5);
    assert.equal(Core.clampInt('abc', 1, 60, 5), 5);
    assert.equal(Core.clampInt('-3', 1, 60, 5), 1);
    assert.equal(Core.clampInt('99999', 1, 60, 5), 60);
});

test('o dia é o local, não o UTC', () => {
    const late = new Date(2026, 2, 10, 23, 0);
    assert.equal(late.toISOString().slice(0, 10), '2026-03-11');
    assert.equal(Core.dayKey(late), '2026-03-10');
    assert.equal(Core.dayKey(new Date(2026, 0, 1), -1), '2025-12-31');
});

test('sessões às 23h e à 1h contam como dias consecutivos', () => {
    const first = Core.advanceStreak(NONE, new Date(2026, 2, 10, 23, 0));
    const second = Core.advanceStreak(first, new Date(2026, 2, 11, 1, 0));
    assert.deepEqual(second, { date: '2026-03-11', count: 2 });
});

test('sessões às 20h e às 22h contam como um dia só', () => {
    const first = Core.advanceStreak(NONE, new Date(2026, 2, 10, 20, 0));
    assert.equal(Core.advanceStreak(first, new Date(2026, 2, 10, 22, 0)).count, 1);
});

test('a sequência zera depois de um dia sem ciclo', () => {
    const streak = { date: '2026-03-10', count: 7 };
    assert.equal(Core.currentStreak(streak, new Date(2026, 2, 11, 9)), 7);
    assert.equal(Core.currentStreak(streak, new Date(2026, 2, 12, 9)), 0);
    assert.equal(Core.advanceStreak(streak, new Date(2026, 2, 12, 9)).count, 1);
});

test('histórico corrompido não trava nem perde os dias válidos', () => {
    assert.deepEqual(Core.parseHistory('{quebrado'), {});
    assert.deepEqual(Core.parseHistory('[1]'), {});
    assert.deepEqual(Core.parseHistory(null), {});
    assert.deepEqual(
        Core.parseHistory('{"2026-03-10":{"cycles":2,"focusSecs":"x"},"lixo":{"cycles":1},"2026-03-11":null}'),
        { '2026-03-10': { cycles: 2, focusSecs: 0, pauseSecs: 0 } },
    );
});

test('histórico soma no dia certo e descarta o que passou de um ano', () => {
    const old = { '2024-01-01': { cycles: 1, focusSecs: 1, pauseSecs: 0 }, '2026-03-10': { cycles: 1, focusSecs: 60, pauseSecs: 0 } };
    const result = Core.addToHistory(old, new Date(2026, 2, 10, 23), { cycles: 1, focusSecs: 30 });
    assert.deepEqual(result, { '2026-03-10': { cycles: 2, focusSecs: 90, pauseSecs: 0 } });
});

const day = (cycles, minutes = cycles * 25) => ({ cycles, focusSecs: minutes * 60, pauseSecs: 0 });

test('a semana começa na segunda-feira', () => {
    const history = { '2026-03-08': day(9), '2026-03-09': day(1), '2026-03-15': day(2) };
    assert.deepEqual(Core.weekTotals(history, new Date(2026, 2, 15, 23)), { cycles: 3, focusSecs: 4500 }); // domingo
    assert.deepEqual(Core.weekTotals(history, new Date(2026, 2, 16, 0)), { cycles: 0, focusSecs: 0 }); // segunda
});

test('a meta aceita ciclos ou minutos, e zero significa sem meta', () => {
    const totals = { cycles: 3, focusSecs: 4500 };
    assert.deepEqual(Core.goalProgress({ unit: 'cycles', target: 3 }, totals), { done: 3, reached: true });
    assert.deepEqual(Core.goalProgress({ unit: 'minutes', target: 76 }, totals), { done: 75, reached: false });
    assert.equal(Core.goalProgress({ unit: 'cycles', target: 0 }, totals).reached, false);
    assert.deepEqual(Core.parseGoal('{quebrado'), { unit: 'cycles', target: 0 });
    assert.deepEqual(Core.parseGoal('{"unit":"x","target":-5}'), { unit: 'cycles', target: 0 });
});

test('o recorde conta só dias seguidos com ciclo completo, inclusive na virada do mês', () => {
    const history = { '2026-02-27': day(1), '2026-02-28': day(1), '2026-03-01': day(1), '2026-03-02': day(0, 10), '2026-03-03': day(1) };
    assert.equal(Core.longestStreak(history), 3);
    assert.equal(Core.longestStreak({}), 0);
});

test('o gráfico de constância vai de uma segunda-feira até hoje', () => {
    const days = Core.heatmap({ '2026-03-11': day(0, 45) }, new Date(2026, 2, 11, 22), 2); // quarta
    assert.equal(days.length, 10);
    assert.equal(days[0].day, '2026-03-02');
    assert.deepEqual(days.at(-1), { day: '2026-03-11', focusSecs: 2700, level: 2 });
    const level = (minutes) => Core.heatmap({ '2026-03-11': day(0, minutes) }, new Date(2026, 2, 11), 1).at(-1).level;
    assert.deepEqual([0, 1, 30, 60, 120].map(level), [0, 1, 2, 3, 4]);
});

test('a mistura aceita até três sons conhecidos, com volume de 0 a 1', () => {
    const known = ['rain', 'cafe', 'piano', 'waves'];
    assert.deepEqual(Core.parseMix('{"rain":0.5,"x":1,"cafe":7,"piano":"1"}', known), { rain: 0.5, cafe: 1 });
    assert.equal(Object.keys(Core.parseMix('{"rain":1,"cafe":1,"piano":1,"waves":1}', known)).length, 3);
    assert.deepEqual(Core.parseMix(null, known), {});
});

test('os três idiomas têm exatamente os mesmos textos', () => {
    const keys = Object.keys(textos.pt).sort();
    for (const lang of ['en', 'es']) {
        assert.deepEqual(Object.keys(textos[lang]).sort(), keys);
        for (const key of keys) assert.equal(typeof textos[lang][key], typeof textos.pt[key], `${lang}.${key}`);
    }
});
