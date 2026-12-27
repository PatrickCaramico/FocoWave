// FocoWave: interface, timer e login. As regras ficam em core.js e os textos em i18n.js.

// Configuração web do Firebase. É pública por natureza: o acesso é limitado
// pelos domínios autorizados no console do Firebase.
const FIREBASE_CONFIG = {
    apiKey: "AIzaSyA0HoubqUwunHQUzg8j3X07_tr0tZi4sR4",
    authDomain: "focowaze.firebaseapp.com",
    projectId: "focowaze",
    storageBucket: "focowaze.firebasestorage.app",
    messagingSenderId: "114293421188",
    appId: "1:114293421188:web:5ea2fe14a1867b58a3fed1"
};

// Bibliotecas externas: carregadas só quando usadas e conferidas pelo hash (SRI).
const LIBRARIES = {
    firebaseApp: {
        src: 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app-compat.js',
        integrity: 'sha384-+qAK62g9QN3/svEPVxD7iHwif8nebCQV1sf/iTpd2MAi6+M44jT/dtvLhVKmWuwg'
    },
    firebaseAuth: {
        src: 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth-compat.js',
        integrity: 'sha384-K+SxO5bp1Ly6lZn4IFTEJfX5qYj0HF1mKtpUWL7YolF8aUpkBaOIiYnzqd8CGtcT'
    },
    chart: {
        src: 'https://cdn.jsdelivr.net/npm/chart.js@4.6.4/dist/chart.umd.min.js',
        integrity: 'sha384-QNblkbyxBIEDBeWMlGbRmPym07awAt0w3j/IL6gBfgQ85NJYarUUYonyyUpT8zPS'
    }
};

const SOUNDS = [
    { id: 'none' }, // desliga todos
    { id: 'rain', file: 'chuva.mp3' },
    { id: 'cafe', file: 'cafeteria.mp3' },
    { id: 'noise', file: 'ruido.mp3' },
    { id: 'piano', file: 'piano.mp3' },
    { id: 'nature', file: 'natureza.mp3' },
    { id: 'weightless', file: 'Ansiedade.mp3' },
    { id: 'waves', file: 'Ocean.mp3' },
    { id: 'dreams', file: 'Sonhos_doce.mp3' }
];

const THEME_CLASSES = { dark: '', light: 'light-mode', forest: 'forest-theme', minimal: 'minimal-theme' };
const LOCKED_THEMES = ['forest', 'minimal'];
const MODES = ['focus', 'short', 'long'];
const MAX_SESSION_SECS = 11 * 3600;
const DEFAULT_VOLUME = 0.5;
const FADE_MS = 800;
const HEATMAP_WEEKS = 16;
const FAVICON = 'assets/images/Icone.ico';

// ----- Chaves do localStorage -----

// Preferências e timer: valem para o navegador.
const KEYS = {
    times: 'pomodoroTimes',
    focusH: 'pomodoroFocusH',
    focusM: 'pomodoroFocusM',
    oldSound: 'pomodoroSound', // até a V1.4: um som só
    mix: 'fw_mix',
    cycle: 'pomodoroCycle',
    theme: 'pomodoroTheme',
    autoStart: 'pomodoroAutoStart',
    cyclesLimit: 'pomodoroCyclesLimit',
    lang: 'pomodoroLang',
    mode: 'pomodoroCurrentMode',
    remaining: 'pomodoroCurrentTime',
    sessionSecs: 'pomodoroSessionSecs',
    target: 'pomodoroTargetTime',
    shortcuts: 'fw_shortcuts',
    notifAsked: 'fw_notif_asked',
    userMode: 'fw_mode', // 'guest', 'logged' ou 'redirect' (login por redirecionamento em andamento)
    userId: 'fw_uid'
};

// Dados pessoais: separados por conta (veja personalKey).
const PERSONAL = {
    favorites: 'fw_favorites',
    streakDate: 'fw_streak_date',
    streakCount: 'fw_streak_count',
    streakBest: 'fw_streak_best',
    goal: 'fw_goal',
    history: 'fw_daily_hist'
};

// O navegador pode bloquear o armazenamento; o timer continua funcionando sem ele.
const store = {
    get(key) {
        try { return localStorage.getItem(key); } catch { return null; }
    },
    set(key, value) {
        try { localStorage.setItem(key, value); } catch (e) { console.warn('FocoWave: não foi possível salvar.', e.message); }
    },
    remove(key) {
        try { localStorage.removeItem(key); } catch { /* sem armazenamento */ }
    }
};

const $ = (id) => document.getElementById(id);

const display = $('timer-display');
const btnStartPause = $('btn-start-pause');
const faviconElement = document.querySelector("link[rel~='icon']");
const autoStartToggle = $('auto-start-toggle');
const languageSelect = $('language-select');
const focusHourInput = $('focus-hour-input');
const focusMinInput = $('focus-min-input');
const shortInput = $('short-input');
const longInput = $('long-input');
const cyclesInput = $('cycles-input');
const timeInputs = document.querySelectorAll('.time-config input');
const soundList = $('sound-buttons');
const soundVolumes = $('sound-volumes');
const alertAudio = $('audio-alert');
const loginOverlay = $('login-overlay');
const loginStatus = $('login-status-message');
const btnUserMenu = $('btn-user-menu');
const userDropdown = $('user-dropdown');
const themeButtons = document.querySelectorAll('.theme-btn');
const btnDashboardToggle = $('btn-dashboard-toggle');
const btnDashboardHelp = $('btn-dashboard-help');
const dashboardBody = $('dashboard-body');
const helpPanel = $('dashboard-help-panel');
const goalInput = $('goal-input');
const goalUnit = $('goal-unit');
const shortcutsDialog = $('shortcuts-dialog');
const shortcutsToggle = $('shortcuts-enabled');
const notifPrompt = $('notif-prompt');

// ----- Estado -----

let currentMode = 'focus';
let currentTime = 0; // segundos restantes
let sessionSecs = 0; // duração planejada da etapa atual
let targetTime = null; // instante do fim, enquanto o timer roda
let timerInterval = null;
let isPaused = true;
let currentCycle = 0;
let soundMix = {}; // som ligado -> volume
let currentTheme = 'dark';
let currentLang = 'pt';
let currentUser = null;
let ownerId = store.get(KEYS.userId); // conta dona dos dados pessoais; null = visitante
let favoriteSounds = [];
let focusChart = null;
let greetingInterval = null;
let toastTimeout = null;

// ----- Textos -----

function t(key, ...args) {
    const text = Translations[currentLang][key];
    return typeof text === 'function' ? text(...args) : text;
}

function randomText(key) {
    const list = t(key);
    return list[Math.floor(Math.random() * list.length)];
}

function setLabel(element, text) {
    element.setAttribute('aria-label', text);
    element.title = text;
}

function updateLanguage(lang) {
    currentLang = lang;
    languageSelect.value = lang;
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : lang;
    document.body.classList.toggle('es-mode', lang === 'es');

    document.querySelectorAll('[data-lang-key]').forEach((el) => { el.textContent = t(el.dataset.langKey); });
    document.querySelectorAll('[data-lang-label]').forEach((el) => setLabel(el, t(el.dataset.langLabel)));
    $('login-subtitle-text').textContent = randomText('motivation');

    updateSoundButtons();
    renderSoundVolumes();
    updateThemeButtons();
    updateCycleDisplay();
    updateDisplay();
    updateDashboard();
    if (currentUser) renderGreeting();
}

function showToast(message, duration = 3000) {
    const toast = $('toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toast.classList.remove('show'), duration);
}

// ----- Tempos configurados -----

// Lê o campo dentro dos limites do próprio HTML (min, max e valor padrão).
function numberOf(input) {
    return Core.clampInt(input.value, Number(input.min), Number(input.max), Number(input.defaultValue));
}

function configuredSecs(mode) {
    if (mode === 'short') return numberOf(shortInput) * 60;
    if (mode === 'long') return numberOf(longInput) * 60;
    return Math.max(60, numberOf(focusHourInput) * 3600 + numberOf(focusMinInput) * 60);
}

// Mostra no campo o valor que está valendo de fato.
function normalizeInputs() {
    timeInputs.forEach((input) => { input.value = numberOf(input); });
    if (numberOf(focusHourInput) === 0 && numberOf(focusMinInput) === 0) focusMinInput.value = 1;
}

function saveSettings() {
    store.set(KEYS.focusH, numberOf(focusHourInput));
    store.set(KEYS.focusM, numberOf(focusMinInput));
    store.set(KEYS.times, JSON.stringify({ short: numberOf(shortInput), long: numberOf(longInput) }));
    store.set(KEYS.cyclesLimit, numberOf(cyclesInput));
    store.set(KEYS.mix, JSON.stringify(soundMix));
    store.set(KEYS.cycle, currentCycle);
    store.set(KEYS.theme, currentTheme);
    store.set(KEYS.autoStart, autoStartToggle.checked);
    store.set(KEYS.lang, currentLang);
    store.set(KEYS.mode, currentMode);
    store.set(KEYS.sessionSecs, sessionSecs);
    if (isPaused) store.set(KEYS.remaining, currentTime);
}

function loadSettings() {
    const oneOf = (value, options, fallback) => (options.includes(value) ? value : fallback);
    const breaks = Core.parseJson(store.get(KEYS.times), (value) => value !== null && typeof value === 'object', {});

    focusHourInput.value = store.get(KEYS.focusH) ?? focusHourInput.defaultValue;
    focusMinInput.value = store.get(KEYS.focusM) ?? focusMinInput.defaultValue;
    shortInput.value = breaks.short ?? shortInput.defaultValue;
    longInput.value = breaks.long ?? longInput.defaultValue;
    cyclesInput.value = store.get(KEYS.cyclesLimit) ?? cyclesInput.defaultValue;
    normalizeInputs();

    autoStartToggle.checked = store.get(KEYS.autoStart) === 'true';
    soundMix = loadSoundMix();
    shortcutsToggle.checked = store.get(KEYS.shortcuts) !== 'false';
    currentLang = oneOf(store.get(KEYS.lang), Object.keys(Translations), 'pt');
    currentMode = oneOf(store.get(KEYS.mode), MODES, 'focus');
    currentCycle = Core.clampInt(store.get(KEYS.cycle), 0, Number(cyclesInput.max), 0);
    sessionSecs = Core.clampInt(store.get(KEYS.sessionSecs), 1, MAX_SESSION_SECS, configuredSecs(currentMode));
    currentTime = Core.clampInt(store.get(KEYS.remaining), 1, sessionSecs, sessionSecs);
    applyTheme(oneOf(store.get(KEYS.theme), Object.keys(THEME_CLASSES), 'dark'));
}

// Retoma um timer que estava rodando quando a página foi fechada.
function resumeTimer() {
    const saved = Number(store.get(KEYS.target));
    if (!saved || saved > Date.now() + MAX_SESSION_SECS * 1000) {
        store.remove(KEYS.target);
        return;
    }
    targetTime = saved;
    isPaused = false;
    if (saved > Date.now()) startTimer(false);
    tick();
}

// ----- Timer -----

function updateCycleDisplay() {
    $('cycle-counter').textContent = t('cycle_count', currentCycle, numberOf(cyclesInput));
}

function updateDisplay() {
    display.textContent = Core.formatTime(currentTime);
    document.title = `${display.textContent} - FocoWave`;
    document.body.dataset.mode = currentMode;
    if (!isPaused) btnStartPause.textContent = t('btn_pause');
    else btnStartPause.textContent = t(currentMode === 'focus' ? 'btn_start_focus' : 'btn_start_pause');
}

function updateFavicon() {
    const color = currentMode === 'focus' ? '%2303DAC5' : '%23FFC107';
    faviconElement.href = isPaused
        ? FAVICON
        : `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="${color}"/></svg>`;
}

function switchMode(mode) {
    currentMode = mode;
    sessionSecs = configuredSecs(mode);
    currentTime = sessionSecs;
}

function startTimer(newTarget = true) {
    clearInterval(timerInterval);
    isPaused = false;
    if (newTarget) {
        targetTime = Date.now() + currentTime * 1000;
        store.set(KEYS.target, targetTime);
    }
    timerInterval = setInterval(tick, 1000);
    updateSound();
    updateFavicon();
    updateDisplay();
    saveSettings();
}

function stopTimer() {
    clearInterval(timerInterval);
    isPaused = true;
    targetTime = null;
    store.remove(KEYS.target);
    updateSound();
    updateFavicon();
    updateCycleDisplay();
    updateDisplay();
    saveSettings();
}

function resetTimer() {
    currentCycle = 0;
    switchMode('focus');
    stopTimer();
}

function tick() {
    currentTime = Math.max(0, Math.ceil((targetTime - Date.now()) / 1000));
    if (currentTime === 0) finishSession();
    else updateDisplay();
}

// Vai para a próxima etapa da sequência foco → pausa → foco.
function advanceMode() {
    if (currentMode !== 'focus') {
        switchMode('focus');
        return;
    }
    currentCycle++;
    if (currentCycle >= numberOf(cyclesInput)) {
        currentCycle = 0;
        switchMode('long');
    } else {
        switchMode('short');
    }
}

function finishSession() {
    const endedAt = new Date(targetTime); // pode ter terminado com a página fechada
    const endedMode = currentMode;

    alertAudio.play().catch(() => {}); // o navegador pode bloquear antes de um clique
    sendNotification(endedMode);
    if (endedMode === 'focus') {
        record(endedAt, { cycles: 1, focusSecs: sessionSecs });
        recordStreak(endedAt);
        offerNotifications();
    } else {
        record(endedAt, { pauseSecs: sessionSecs });
    }

    advanceMode();
    if (autoStartToggle.checked) {
        startTimer();
        updateCycleDisplay();
    } else {
        stopTimer();
    }
}

// Pular registra só o tempo que já passou: não conta como ciclo nem para a sequência.
function skipSession() {
    if (!isPaused) currentTime = Math.max(0, Math.ceil((targetTime - Date.now()) / 1000));
    const elapsed = sessionSecs - currentTime;
    if (elapsed > 0) record(new Date(), currentMode === 'focus' ? { focusSecs: elapsed } : { pauseSecs: elapsed });
    advanceMode();
    stopTimer();
}

function sendNotification(endedMode) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const next = endedMode === 'focus' ? 'pause' : 'focus';
    try {
        new Notification(t(`notif_title_${next}`), { body: t(`notif_body_${next}`), icon: FAVICON });
    } catch {
        // Alguns celulares não permitem notificações criadas pela página.
    }
}

// A pergunta aparece na página, uma vez só. O pedido do navegador vem depois do "sim".
function offerNotifications() {
    if (canAskNotifications() && !store.get(KEYS.notifAsked)) notifPrompt.classList.remove('hidden');
}

function canAskNotifications() {
    return 'Notification' in window && Notification.permission === 'default';
}

function closeNotifPrompt() {
    store.set(KEYS.notifAsked, 'true');
    notifPrompt.classList.add('hidden');
}

async function enableNotifications() {
    closeNotifPrompt();
    const permission = await Notification.requestPermission();
    showToast(t(permission === 'granted' ? 'notif_on' : 'notif_off'));
}

// ----- Sons -----

function loadSoundMix() {
    const known = SOUNDS.filter((sound) => sound.file).map((sound) => sound.id);
    const oldSound = store.get(KEYS.oldSound);
    if (store.get(KEYS.mix) === null && known.includes(oldSound)) return { [oldSound]: DEFAULT_VOLUME };
    return Core.parseMix(store.get(KEYS.mix), known);
}

// Um <audio> por som, criado no primeiro uso. level vai de 0 a 1 e faz a transição suave.
const players = new Map();
let fadeTimer = null;
let fadeAt = 0;

function getPlayer({ id, file }) {
    if (!players.has(id)) {
        const audio = new Audio(`assets/sound/${file}`);
        audio.loop = true;
        players.set(id, { audio, volume: 0, level: 0, isOn: false });
    }
    return players.get(id);
}

function updateSound() {
    const isPlaying = !isPaused && currentMode === 'focus';
    SOUNDS.filter((sound) => sound.file).forEach((sound) => {
        const isOn = isPlaying && sound.id in soundMix;
        if (!isOn && !players.has(sound.id)) return;
        const player = getPlayer(sound);
        if (sound.id in soundMix) player.volume = soundMix[sound.id];
        player.isOn = isOn;
        if (isOn && player.audio.paused) playSound(player);
        player.audio.volume = player.volume * player.level;
    });
    if (fadeTimer) return;
    fadeAt = performance.now();
    fadeTimer = setInterval(fadeSounds, 40);
}

function playSound(player) {
    player.level = 0;
    player.audio.volume = 0;
    player.audio.play().catch((e) => {
        if (e.name === 'NotAllowedError') {
            // Timer retomado ao abrir a página: o navegador só libera o som depois de uma interação.
            document.addEventListener('pointerdown', updateSound, { once: true });
        } else if (e.name !== 'AbortError') {
            console.warn('FocoWave: som não iniciado.', e.message);
        }
    });
}

// Mede o tempo real porque o navegador atrasa os intervalos em abas de fundo.
function fadeSounds() {
    const step = (performance.now() - fadeAt) / FADE_MS;
    fadeAt = performance.now();
    let isFading = false;
    players.forEach((player) => {
        const target = player.isOn ? 1 : 0;
        if (player.level !== target) {
            player.level = player.isOn ? Math.min(1, player.level + step) : Math.max(0, player.level - step);
            player.audio.volume = player.volume * player.level;
        }
        if (player.level !== target) isFading = true;
        else if (!player.isOn) player.audio.pause();
    });
    if (isFading) return;
    clearInterval(fadeTimer);
    fadeTimer = null;
}

function toggleSound(id) {
    if (id === 'none') {
        soundMix = {};
    } else if (id in soundMix) {
        const { [id]: _removed, ...rest } = soundMix;
        soundMix = rest;
    } else if (Object.keys(soundMix).length >= Core.MAX_SOUNDS) {
        showToast(t('sound_limit', Core.MAX_SOUNDS));
        return;
    } else {
        soundMix = { ...soundMix, [id]: DEFAULT_VOLUME };
    }
    updateSoundButtons();
    renderSoundVolumes();
    updateSound();
    saveSettings();
}

function renderSoundVolumes() {
    soundVolumes.replaceChildren(...Object.entries(soundMix).map(([id, volume]) => {
        const row = document.createElement('label');
        const name = document.createElement('span');
        const slider = document.createElement('input');
        name.textContent = t(`sound_${id}`);
        slider.type = 'range';
        slider.min = 0;
        slider.max = 1;
        slider.step = 0.05;
        slider.value = volume;
        slider.setAttribute('aria-label', t('volume', name.textContent));
        slider.addEventListener('input', () => {
            soundMix[id] = Number(slider.value);
            updateSound();
        });
        slider.addEventListener('change', saveSettings);
        row.append(name, slider);
        return row;
    }));
}

function createSoundButtons() {
    SOUNDS.forEach(({ id }) => {
        const item = document.createElement('div');
        item.className = 'sound-item';
        item.dataset.sound = id;

        const button = document.createElement('button');
        button.className = 'sound-btn';
        button.addEventListener('click', () => toggleSound(id));
        item.append(button);

        if (id !== 'none') {
            const star = document.createElement('button');
            star.className = 'fav-star';
            star.addEventListener('click', () => toggleFavorite(id));
            item.append(star);
        }
        soundList.append(item);
    });
}

function updateSoundButtons() {
    soundList.querySelectorAll('.sound-item').forEach((item) => {
        const id = item.dataset.sound;
        const name = t(`sound_${id}`);
        const isFavorite = favoriteSounds.includes(id);
        const isOn = id === 'none' ? Object.keys(soundMix).length === 0 : id in soundMix;
        const button = item.querySelector('.sound-btn');
        const star = item.querySelector('.fav-star');

        button.textContent = name;
        button.classList.toggle('active', isOn);
        button.classList.toggle('is-favorite', isFavorite);
        button.setAttribute('aria-pressed', isOn);
        if (star) {
            star.textContent = isFavorite ? '⭐' : '☆';
            star.setAttribute('aria-pressed', isFavorite);
            setLabel(star, t('favorite', name));
        }
    });
}

// "Nenhum" primeiro, depois os favoritos e o resto. A ordem do teclado acompanha a da tela.
function sortSounds() {
    const focused = document.activeElement;
    const rank = (item) => (item.dataset.sound === 'none' ? 0 : favoriteSounds.includes(item.dataset.sound) ? 1 : 2);
    const original = (item) => SOUNDS.findIndex((sound) => sound.id === item.dataset.sound);
    soundList.append(...[...soundList.children].sort((a, b) => rank(a) - rank(b) || original(a) - original(b)));
    if (soundList.contains(focused)) focused.focus();
}

function toggleFavorite(id) {
    const wasFavorite = favoriteSounds.includes(id);
    favoriteSounds = wasFavorite ? favoriteSounds.filter((item) => item !== id) : [...favoriteSounds, id];
    store.set(personalKey(PERSONAL.favorites), JSON.stringify(favoriteSounds));
    updateSoundButtons();
    sortSounds();
    showToast(t(wasFavorite ? 'favorite_removed' : 'favorite_added'));
}

// ----- Dados pessoais: favoritos, sequência e histórico -----

function personalKey(key) {
    return ownerId ? `${key}:${ownerId}` : key;
}

function loadPersonalData() {
    favoriteSounds = Core.parseJson(store.get(personalKey(PERSONAL.favorites)), Array.isArray, []);
    updateSoundButtons();
    sortSounds();
    updateDashboard();
}

function setOwner(userId) {
    ownerId = userId;
    if (userId) store.set(KEYS.userId, userId);
    else store.remove(KEYS.userId);
    loadPersonalData();
}

// Até a V1.3 os dados não tinham dono. Se o último uso foi com login, eles são dessa conta.
function adoptOldData(userId) {
    Object.values(PERSONAL).forEach((key) => {
        const value = store.get(key);
        const newKey = `${key}:${userId}`;
        if (value === null || store.get(newKey) !== null) return;
        store.set(newKey, value);
        store.remove(key);
    });
}

function getHistory() {
    return Core.parseHistory(store.get(personalKey(PERSONAL.history)));
}

function record(date, amounts) {
    const before = getHistory();
    const history = Core.addToHistory(before, date, amounts);
    store.set(personalKey(PERSONAL.history), JSON.stringify(history));
    updateDashboard();

    const reached = (days) => Core.goalProgress(getGoal(), Core.weekTotals(days, date)).reached;
    if (reached(history) && !reached(before)) showToast(t('goal_reached'), 5000);
}

function getGoal() {
    return Core.parseGoal(store.get(personalKey(PERSONAL.goal)));
}

function saveGoal() {
    store.set(personalKey(PERSONAL.goal), JSON.stringify({ unit: goalUnit.value, target: numberOf(goalInput) }));
    updateWeek(getHistory(), new Date());
}

// O recorde salvo cobre o que já saiu do histórico de um ano.
function getBestStreak(history) {
    const saved = Core.clampInt(store.get(personalKey(PERSONAL.streakBest)), 0, 100000, 0);
    return Math.max(saved, getStreak().count, Core.longestStreak(history));
}

function getStreak() {
    return {
        date: store.get(personalKey(PERSONAL.streakDate)) ?? '',
        count: Core.clampInt(store.get(personalKey(PERSONAL.streakCount)), 0, 100000, 0)
    };
}

function recordStreak(date) {
    const before = getStreak();
    const after = Core.advanceStreak(before, date);
    if (after === before) return;
    store.set(personalKey(PERSONAL.streakDate), after.date);
    store.set(personalKey(PERSONAL.streakCount), after.count);
    store.set(personalKey(PERSONAL.streakBest), getBestStreak(getHistory()));
    updateDashboard();
    if (after.count > 1 && !$('toast').classList.contains('show')) showToast(t('streak_toast', after.count));
}

// ----- Progresso -----

function updateDashboard() {
    const now = new Date();
    const history = getHistory();
    const today = history[Core.dayKey(now)] ?? { cycles: 0, focusSecs: 0, pauseSecs: 0 };
    const streak = Core.currentStreak(getStreak(), now);

    $('streak-count').textContent = streak;
    $('stat-streak-dash').textContent = streak;
    $('stat-cycles-today').textContent = today.cycles;
    $('stat-focus-time').textContent = Core.formatMinutes(today.focusSecs);
    $('focus-chart').setAttribute(
        'aria-label',
        `${t('chart_focus')}: ${Core.formatMinutes(today.focusSecs)}. ${t('chart_pause')}: ${Core.formatMinutes(today.pauseSecs)}.`
    );

    updateWeek(history, now);
    updateConsistency(history, now);

    if (!focusChart) return;
    const isLight = currentTheme === 'light' || currentTheme === 'minimal';
    focusChart.data.labels = [t('chart_focus'), t('chart_pause')];
    focusChart.data.datasets[0].data = [today.focusSecs, today.pauseSecs];
    focusChart.options.plugins.legend.labels.color = isLight ? '#666' : '#AAA';
    focusChart.update('none');
}

function updateWeek(history, now) {
    const goal = getGoal();
    const { done } = Core.goalProgress(goal, Core.weekTotals(history, now));
    const unit = t(`goal_${goal.unit}`);
    const bar = $('goal-bar');

    if (document.activeElement !== goalInput) goalInput.value = goal.target;
    goalUnit.value = goal.unit;
    bar.classList.toggle('hidden', goal.target === 0);
    bar.max = goal.target || 1;
    bar.value = Math.min(done, bar.max);
    $('goal-text').textContent = goal.target ? t('goal_progress', done, goal.target, unit) : t('goal_none', done, unit);
}

function updateConsistency(history, now) {
    const days = Core.heatmap(history, now, HEATMAP_WEEKS);
    const summary = t('heatmap_label', days.filter((day) => day.focusSecs > 0).length, HEATMAP_WEEKS);
    $('heatmap').setAttribute('aria-label', summary);
    $('heatmap-text').textContent = summary;
    $('heatmap').replaceChildren(...days.map(({ day, focusSecs, level }) => {
        const cell = document.createElement('i');
        cell.dataset.level = level;
        const [year, month, date] = day.split('-').map(Number);
        cell.title = `${new Date(year, month - 1, date).toLocaleDateString(document.documentElement.lang)}: ${Core.formatMinutes(focusSecs)}`;
        return cell;
    }));
    $('streak-best').textContent = t('streak_best', getBestStreak(history));
}

async function createChart() {
    try {
        await loadLibrary('chart');
    } catch {
        $('focus-chart').parentElement.classList.add('hidden'); // os números continuam visíveis
        return;
    }
    focusChart ??= new Chart($('focus-chart'), {
        type: 'doughnut',
        data: { labels: [], datasets: [{ data: [], backgroundColor: ['#03DAC5', '#BB86FC'], borderWidth: 0, hoverOffset: 4 }] },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom', labels: { font: { size: 11 }, padding: 12 } },
                tooltip: { callbacks: { label: (item) => ` ${item.label}: ${Core.formatMinutes(item.raw)}` } }
            }
        }
    });
    updateDashboard();
}

function toggleDashboard(open) {
    dashboardBody.classList.toggle('collapsed', !open);
    dashboardBody.inert = !open;
    btnDashboardToggle.textContent = open ? '▲' : '▼';
    btnDashboardToggle.setAttribute('aria-expanded', open);
    if (open && !focusChart) createChart();
    if (open) updateDashboard();
}

function toggleHelp(open) {
    if (open) toggleDashboard(true);
    helpPanel.classList.toggle('hidden', !open);
    btnDashboardHelp.setAttribute('aria-expanded', open);
}

// ----- Tema -----

function applyTheme(theme) {
    document.body.classList.remove(...Object.values(THEME_CLASSES).filter(Boolean));
    if (THEME_CLASSES[theme]) document.body.classList.add(THEME_CLASSES[theme]);
    currentTheme = theme;
    updateThemeButtons();
    updateDashboard();
}

function updateThemeButtons() {
    themeButtons.forEach((button) => {
        const name = t(`theme_${button.dataset.theme}`);
        const isActive = button.dataset.theme === currentTheme;
        button.classList.toggle('active', isActive);
        button.setAttribute('aria-pressed', isActive);
        setLabel(button, button.classList.contains('locked') ? t('theme_locked', name) : name);
    });
}

// ----- Menu do usuário -----

function toggleUserMenu(open) {
    userDropdown.classList.toggle('hidden', !open);
    $('btn-notif-enable').classList.toggle('hidden', !canAskNotifications());
    btnUserMenu.setAttribute('aria-expanded', open);
}

function renderGreeting() {
    const greet = randomText('greetings');
    $('user-greeting-text').textContent = greet(currentUser.displayName || t('user_fallback'));
}

function updateUserUI() {
    const user = currentUser;
    const photo = user?.photoURL;

    ['user-avatar-mini', 'user-avatar-welcome', 'dropdown-avatar'].forEach((id) => {
        $(id).classList.toggle('hidden', !photo);
        if (photo) $(id).src = photo;
        else $(id).removeAttribute('src');
    });
    $('user-icon-default').classList.toggle('hidden', Boolean(photo));
    $('dropdown-user-info').classList.toggle('hidden', !user);
    $('user-welcome').classList.toggle('hidden', !user);
    $('btn-logout-dropdown').classList.toggle('hidden', !user);
    $('btn-login-dropdown').classList.toggle('hidden', Boolean(user));
    $('dropdown-name').textContent = user ? user.displayName || t('user_fallback') : '';
    $('dropdown-email').textContent = user?.email ?? '';

    clearInterval(greetingInterval);
    if (user) {
        renderGreeting();
        greetingInterval = setInterval(renderGreeting, 15000);
    }

    themeButtons.forEach((button) => {
        button.classList.toggle('locked', !user && LOCKED_THEMES.includes(button.dataset.theme));
    });
    if (!user && LOCKED_THEMES.includes(currentTheme)) {
        applyTheme('dark');
        saveSettings();
    }
    updateThemeButtons();
}

// ----- Login -----

const libraryPromises = {};

function loadLibrary(name) {
    libraryPromises[name] ??= new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = LIBRARIES[name].src;
        script.integrity = LIBRARIES[name].integrity;
        script.crossOrigin = 'anonymous';
        script.onload = resolve;
        script.onerror = () => {
            script.remove();
            delete libraryPromises[name]; // permite tentar de novo
            reject(Object.assign(new Error(`Falha ao carregar ${script.src}`), { code: 'auth/network-request-failed' }));
        };
        document.head.append(script);
    });
    return libraryPromises[name];
}

let firebaseAuth = null;

async function loadFirebase() {
    await loadLibrary('firebaseApp');
    await loadLibrary('firebaseAuth');
    if (!firebaseAuth) {
        firebase.initializeApp(FIREBASE_CONFIG);
        firebaseAuth = firebase.auth();
        firebaseAuth.onAuthStateChanged((user) => (user ? signedIn(user) : signedOut()));
    }
    return firebaseAuth;
}

// Baixa o Firebase com antecedência, sem atrapalhar quem está offline.
function preloadFirebase() {
    loadFirebase().catch((e) => console.warn('FocoWave: login indisponível.', e.message));
}

function signedIn(user) {
    if (store.get(KEYS.userMode) === 'logged' && !store.get(KEYS.userId)) adoptOldData(user.uid);
    currentUser = user;
    store.set(KEYS.userMode, 'logged');
    setOwner(user.uid);
    updateUserUI();
    loginOverlay.close();
}

// Chamada também ao abrir a página sem conta; só age se havia um login.
function signedOut() {
    if (!currentUser && !['logged', 'redirect'].includes(store.get(KEYS.userMode))) return;
    currentUser = null;
    store.remove(KEYS.userMode);
    setOwner(null);
    updateUserUI();
    openLogin();
}

function continueAsGuest() {
    currentUser = null;
    store.set(KEYS.userMode, 'guest');
    setOwner(null);
    updateUserUI();
    loginOverlay.close();
}

function openLogin() {
    toggleUserMenu(false);
    showLoginStatus('');
    $('login-subtitle-text').textContent = randomText('motivation');
    if (!loginOverlay.open) loginOverlay.showModal();
    preloadFirebase(); // já carregado, o clique abre o popup sem ser bloqueado
}

function showLoginStatus(message, type = 'warning') {
    loginStatus.textContent = message;
    loginStatus.className = `login-status-message ${message ? type : 'hidden'}`;
}

async function loginWithGoogle() {
    showLoginStatus(t('login_loading'), 'success');
    try {
        const auth = await loadFirebase();
        const provider = new firebase.auth.GoogleAuthProvider();
        try {
            await auth.signInWithPopup(provider);
        } catch (e) {
            if (e.code !== 'auth/popup-blocked') throw e;
            const previousMode = store.get(KEYS.userMode);
            store.set(KEYS.userMode, 'redirect');
            try {
                await auth.signInWithRedirect(provider);
            } catch (redirectError) {
                if (previousMode) store.set(KEYS.userMode, previousMode);
                else store.remove(KEYS.userMode);
                throw redirectError;
            }
        }
    } catch (e) {
        // O código ajuda quem administra o projeto; veja "Login com Google" no README.
        console.error(`FocoWave: erro de login ${e.code} em ${location.hostname}`, e);
        const messages = {
            'auth/popup-closed-by-user': 'login_cancelled',
            'auth/cancelled-popup-request': 'login_cancelled',
            'auth/network-request-failed': 'login_network'
        };
        showLoginStatus(t(messages[e.code] ?? 'login_unavailable'));
    }
}

// ----- Eventos -----

btnStartPause.addEventListener('click', () => {
    if (isPaused) {
        startTimer();
        return;
    }
    tick();
    if (!isPaused) stopTimer();
});
$('btn-skip').addEventListener('click', skipSession);
$('btn-reset').addEventListener('click', resetTimer);
autoStartToggle.addEventListener('change', saveSettings);

timeInputs.forEach((input) => {
    input.addEventListener('input', () => {
        // Com o timer rodando, o novo tempo vale a partir da próxima etapa.
        if (isPaused && input.dataset.mode === currentMode) {
            switchMode(currentMode);
            updateDisplay();
        }
        updateCycleDisplay();
        saveSettings();
    });
    input.addEventListener('change', () => {
        normalizeInputs();
        saveSettings();
    });
});

languageSelect.addEventListener('change', () => {
    updateLanguage(languageSelect.value);
    saveSettings();
});

goalInput.addEventListener('input', saveGoal);
goalInput.addEventListener('change', () => { goalInput.value = numberOf(goalInput); });
goalUnit.addEventListener('change', saveGoal);

$('btn-notif-accept').addEventListener('click', enableNotifications);
$('btn-notif-decline').addEventListener('click', closeNotifPrompt);
$('btn-notif-enable').addEventListener('click', () => {
    toggleUserMenu(false);
    enableNotifications();
});

$('btn-shortcuts').addEventListener('click', () => shortcutsDialog.showModal());
shortcutsToggle.addEventListener('change', () => store.set(KEYS.shortcuts, shortcutsToggle.checked));

const SHORTCUTS = {
    ' ': () => btnStartPause.click(),
    r: resetTimer,
    s: skipSession,
    '?': () => shortcutsDialog.showModal()
};

document.addEventListener('keydown', (e) => {
    const action = SHORTCUTS[e.key.toLowerCase()];
    if (!action || !shortcutsToggle.checked || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (document.querySelector('dialog[open]') || e.target.closest('input, select, textarea')) return;
    if (e.key === ' ' && e.target.closest('button, a')) return; // o navegador já aciona o botão
    e.preventDefault();
    action();
});

btnUserMenu.addEventListener('click', () => toggleUserMenu(userDropdown.classList.contains('hidden')));
document.addEventListener('click', (e) => {
    if (!$('user-menu-area').contains(e.target)) toggleUserMenu(false);
});
document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
    if (!userDropdown.classList.contains('hidden')) {
        toggleUserMenu(false);
        btnUserMenu.focus();
    } else if (dashboardBody.contains(document.activeElement)) {
        toggleHelp(false);
        toggleDashboard(false);
        btnDashboardToggle.focus();
    }
});

themeButtons.forEach((button) => {
    button.addEventListener('click', () => {
        if (button.classList.contains('locked')) {
            showToast(t('theme_locked_toast'));
            return;
        }
        applyTheme(button.dataset.theme);
        saveSettings();
    });
});

$('btn-login-google').addEventListener('click', loginWithGoogle);
$('btn-continue-guest').addEventListener('click', continueAsGuest);
$('btn-login-dropdown').addEventListener('click', openLogin);
$('btn-logout-dropdown').addEventListener('click', async () => {
    resetTimer(); // o ciclo em andamento não pode cair na próxima conta
    await firebaseAuth.signOut();
});
// Esc na primeira visita equivale a continuar como visitante.
loginOverlay.addEventListener('cancel', () => {
    if (!store.get(KEYS.userMode)) continueAsGuest();
});

btnDashboardToggle.addEventListener('click', () => toggleDashboard(dashboardBody.inert));
btnDashboardHelp.addEventListener('click', () => toggleHelp(helpPanel.classList.contains('hidden')));
$('btn-close-help').addEventListener('click', () => {
    toggleHelp(false);
    btnDashboardHelp.focus();
});

// ----- Início -----

createSoundButtons();
loadSettings();
loadPersonalData();
updateLanguage(currentLang);
resumeTimer();

const savedUserMode = store.get(KEYS.userMode);
if (savedUserMode === 'guest') {
    setOwner(null);
    updateUserUI();
} else if (savedUserMode === 'logged' || savedUserMode === 'redirect') {
    preloadFirebase(); // a tela é atualizada em signedIn ou signedOut
} else {
    setOwner(null);
    updateUserUI();
    openLogin();
}
