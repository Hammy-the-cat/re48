const STORAGE_KEY = "re48-settings";
const LOG_KEY = "re48-daily-log";
const SMOKE_KEY = "re48-smoke-events";

const defaultStart = new Date();
defaultStart.setHours(defaultStart.getHours() - 6);

const state = {
  settings: loadSettings(),
  rescueInterval: null,
  rescueLeft: 180
};

const els = {
  settingsToggle: document.getElementById("settingsToggle"),
  settingsPanel: document.getElementById("settingsPanel"),
  closeSettings: document.getElementById("closeSettings"),
  saveSettings: document.getElementById("saveSettings"),
  quitStart: document.getElementById("quitStart"),
  dailyCigs: document.getElementById("dailyCigs"),
  packPrice: document.getElementById("packPrice"),
  scoreValue: document.getElementById("scoreValue"),
  scoreStage: document.getElementById("scoreStage"),
  scoreRing: document.getElementById("scoreRing"),
  nextGain: document.getElementById("nextGain"),
  hourlyGain: document.getElementById("hourlyGain"),
  quitTime: document.getElementById("quitTime"),
  mainMessage: document.getElementById("mainMessage"),
  cravingButton: document.getElementById("cravingButton"),
  smokedButton: document.getElementById("smokedButton"),
  rescuePanel: document.getElementById("rescuePanel"),
  rescueTimer: document.getElementById("rescueTimer"),
  rescueText: document.getElementById("rescueText"),
  skinMetric: document.getElementById("skinMetric"),
  mouthMetric: document.getElementById("mouthMetric"),
  voiceMetric: document.getElementById("voiceMetric"),
  breathMetric: document.getElementById("breathMetric"),
  complexionLog: document.getElementById("complexionLog"),
  voiceLog: document.getElementById("voiceLog"),
  fatigueLog: document.getElementById("fatigueLog"),
  todayDate: document.getElementById("todayDate"),
  avoidedCount: document.getElementById("avoidedCount"),
  savedMoney: document.getElementById("savedMoney"),
  todaySmoked: document.getElementById("todaySmoked")
};

function loadSettings() {
  const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
  return stored || {
    quitStart: defaultStart.toISOString(),
    dailyCigs: 15,
    packPrice: 600
  };
}

function saveSettings() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.settings));
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function loadDailyLog() {
  const allLogs = JSON.parse(localStorage.getItem(LOG_KEY) || "{}");
  return allLogs[todayKey()] || { complexion: 3, voice: 3, fatigue: 3 };
}

function saveDailyLog() {
  const allLogs = JSON.parse(localStorage.getItem(LOG_KEY) || "{}");
  allLogs[todayKey()] = {
    complexion: Number(els.complexionLog.value),
    voice: Number(els.voiceLog.value),
    fatigue: Number(els.fatigueLog.value)
  };
  localStorage.setItem(LOG_KEY, JSON.stringify(allLogs));
}

function loadSmokeEvents() {
  return JSON.parse(localStorage.getItem(SMOKE_KEY) || "[]");
}

function saveSmokeEvents(events) {
  localStorage.setItem(SMOKE_KEY, JSON.stringify(events));
}

function hoursSinceQuit(now = new Date()) {
  const start = new Date(state.settings.quitStart);
  return Math.max(0, (now - start) / 36e5);
}

function todaySmokeCount() {
  return loadSmokeEvents().filter((event) => event.slice(0, 10) === todayKey()).length;
}

function computeScore(now = new Date()) {
  const hours = hoursSinceQuit(now);
  const log = loadDailyLog();
  const smokedToday = todaySmokeCount();
  const habitPressure = Math.min(8, state.settings.dailyCigs * 0.12);
  const timeRecovery = 100 * (1 - Math.exp(-hours / 720));
  const earlyBoost = Math.min(10, hours * 0.22);
  const logBoost = ((log.complexion + log.voice + log.fatigue) - 9) * 0.7;
  const penalty = smokedToday * 1.5;
  const score = clamp(26 + habitPressure + timeRecovery + earlyBoost + logBoost - penalty, 0, 100);

  return {
    score,
    hours,
    smokedToday,
    skin: clamp(score + 8 * (1 - Math.exp(-hours / 72)) + (log.complexion - 3) * 2, 0, 100),
    mouth: clamp(score + 5 * (1 - Math.exp(-hours / 168)) - smokedToday, 0, 100),
    voice: clamp(score + 7 * (1 - Math.exp(-hours / 240)) + (log.voice - 3) * 2, 0, 100),
    breath: clamp(score + 12 * (1 - Math.exp(-hours / 720)), 0, 100),
    hourlyGain: Math.max(0.01, 100 * Math.exp(-hours / 720) / 720 + 0.01)
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function stageFor(score) {
  if (score < 40) return "リセット開始";
  if (score < 55) return "血流回復中";
  if (score < 70) return "顔色改善期";
  if (score < 82) return "若返り実感期";
  if (score < 94) return "見た目年齢回復期";
  return "維持・深化期";
}

function messageFor(data) {
  const hour = new Date().getHours();
  if (data.smokedToday > 0) {
    return "スコアは少し下がりました。でも回復は止まっていません。次の1本を止めれば、また若返り側に戻れます。";
  }
  if (hour < 10) return "朝の1本を止めることは、今日の顔色と声を守ることです。";
  if (hour < 16) return "吸わない時間が、肌の血流と授業中の声を回復側に戻しています。";
  if (hour < 20) return "放課後の疲れに煙を足さない。ここで吸わない選択が、明日の疲れ顔を減らします。";
  return "今日の終わりに老ける習慣を足さない。眠る前の血流と肌を守っています。";
}

function formatDuration(hours) {
  const totalMinutes = Math.floor(hours * 60);
  const days = Math.floor(totalMinutes / 1440);
  const restMinutes = totalMinutes % 1440;
  const h = Math.floor(restMinutes / 60);
  const m = restMinutes % 60;
  if (days > 0) return `${days}日 ${h}時間`;
  if (h > 0) return `${h}時間 ${m}分`;
  return `${m}分`;
}

function updateUI() {
  const data = computeScore();
  const circumference = 2 * Math.PI * 96;
  const offset = circumference * (1 - data.score / 100);
  const nextGainMinutes = Math.max(1, Math.ceil(0.1 / data.hourlyGain * 60));
  const avoided = Math.max(0, Math.floor((data.hours / 24) * state.settings.dailyCigs) - loadSmokeEvents().length);
  const pricePerCig = state.settings.packPrice / 20;

  els.scoreValue.textContent = data.score.toFixed(1);
  els.scoreStage.textContent = stageFor(data.score);
  els.scoreRing.style.strokeDasharray = circumference.toFixed(2);
  els.scoreRing.style.strokeDashoffset = offset.toFixed(2);
  els.nextGain.textContent = `${nextGainMinutes}分`;
  els.hourlyGain.textContent = `+${data.hourlyGain.toFixed(2)} / 時間`;
  els.quitTime.textContent = formatDuration(data.hours);
  els.mainMessage.textContent = messageFor(data);
  els.skinMetric.textContent = Math.round(data.skin);
  els.mouthMetric.textContent = Math.round(data.mouth);
  els.voiceMetric.textContent = Math.round(data.voice);
  els.breathMetric.textContent = Math.round(data.breath);
  els.avoidedCount.textContent = `${avoided}本`;
  els.savedMoney.textContent = `${Math.round(avoided * pricePerCig).toLocaleString("ja-JP")}円`;
  els.todaySmoked.textContent = `${data.smokedToday}本`;
}

function openSettings() {
  els.quitStart.value = toLocalInputValue(new Date(state.settings.quitStart));
  els.dailyCigs.value = state.settings.dailyCigs;
  els.packPrice.value = state.settings.packPrice;
  els.settingsPanel.classList.remove("hidden");
}

function toLocalInputValue(date) {
  const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return offsetDate.toISOString().slice(0, 16);
}

function startRescue() {
  state.rescueLeft = 180;
  els.rescuePanel.classList.remove("hidden");
  renderRescueTime();
  clearInterval(state.rescueInterval);
  state.rescueInterval = setInterval(() => {
    state.rescueLeft -= 1;
    renderRescueTime();
    if (state.rescueLeft <= 0) {
      clearInterval(state.rescueInterval);
      els.rescueText.textContent = "3分完了。いまの選択で若返りスコアを守りました。水をもう一口飲んで、次の行動に移りましょう。";
      updateUI();
    }
  }, 1000);
}

function renderRescueTime() {
  const minutes = String(Math.floor(state.rescueLeft / 60)).padStart(2, "0");
  const seconds = String(state.rescueLeft % 60).padStart(2, "0");
  els.rescueTimer.textContent = `${minutes}:${seconds}`;
}

function recordSmoke() {
  const events = loadSmokeEvents();
  events.push(new Date().toISOString());
  saveSmokeEvents(events);
  updateUI();
}

function bindEvents() {
  els.settingsToggle.addEventListener("click", openSettings);
  els.closeSettings.addEventListener("click", () => els.settingsPanel.classList.add("hidden"));
  els.saveSettings.addEventListener("click", () => {
    state.settings = {
      quitStart: new Date(els.quitStart.value).toISOString(),
      dailyCigs: Number(els.dailyCigs.value || 15),
      packPrice: Number(els.packPrice.value || 600)
    };
    saveSettings();
    els.settingsPanel.classList.add("hidden");
    updateUI();
  });
  els.cravingButton.addEventListener("click", startRescue);
  els.smokedButton.addEventListener("click", recordSmoke);
  document.querySelectorAll("[data-reason]").forEach((button) => {
    button.addEventListener("click", () => {
      const reason = button.dataset.reason;
      const messages = {
        "疲れた": "これはニコチンより休息が欲しいサインです。目を閉じて、首をゆっくり回して、肌の血流を守りましょう。",
        "区切り": "区切りは煙なしでも作れます。机を整える、水を飲む、廊下を少し歩く。その3つで十分です。",
        "イライラ": "怒りに煙を足すと、顔色と声に残ります。息を長く吐いて、3分だけ反応を遅らせましょう。",
        "帰宅後": "帰宅後の1本は、今日の疲れ顔を明日に持ち越しやすくします。先に顔を洗ってリセットしましょう。"
      };
      els.rescueText.textContent = messages[reason];
    });
  });
  [els.complexionLog, els.voiceLog, els.fatigueLog].forEach((input) => {
    input.addEventListener("input", () => {
      saveDailyLog();
      updateUI();
    });
  });
}

function init() {
  const log = loadDailyLog();
  els.complexionLog.value = log.complexion;
  els.voiceLog.value = log.voice;
  els.fatigueLog.value = log.fatigue;
  els.todayDate.textContent = new Intl.DateTimeFormat("ja-JP", {
    month: "numeric",
    day: "numeric",
    weekday: "short"
  }).format(new Date());
  bindEvents();
  updateUI();
  setInterval(updateUI, 1000);
}

init();
