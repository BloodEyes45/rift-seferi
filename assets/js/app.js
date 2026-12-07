import { CHAMPIONS } from "./champions.js";

/* ------------------------------------------------------------------ sabitler */
const KEY = "rift-seferi:v2";
const TOTAL = CHAMPIONS.length;
const MAX_SLICES = 12;
const HISTORY_CAP = 40;
const BY_ID = new Map(CHAMPIONS.map((c) => [c.id, c]));
const ROLES = ["Savaşçı", "Büyücü", "Suikastçı", "Nişancı", "Destek", "Tank"];

const $ = (id) => document.getElementById(id);

const el = {
  pctText: $("pctText"),
  statDoneTop: $("statDoneTop"),
  statTotal: $("statTotal"),
  meter: $("meter"),
  barFill: $("barFill"),
  statDone: $("statDone"),
  statLoss: $("statLoss"),
  statLeft: $("statLeft"),
  daysText: $("daysText"),
  streakNow: $("streakNow"),
  streakBest: $("streakBest"),
  poolInfo: $("poolInfo"),

  marqueeTrack: $("marqueeTrack"),

  wheel: $("wheel"),
  wheelCount: $("wheelCount"),
  wheelRole: $("wheelRole"),
  drawEmpty: $("drawEmpty"),
  drawResult: $("drawResult"),
  drawImg: $("drawImg"),
  drawName: $("drawName"),
  drawTitle: $("drawTitle"),
  drawStatus: $("drawStatus"),
  drawRoles: $("drawRoles"),
  winBtn: $("winBtn"),
  lossBtn: $("lossBtn"),
  spinBtn: $("spinBtn"),
  poolLine: $("poolLine"),

  filteredCount: $("filteredCount"),
  cAll: $("cAll"),
  cNone: $("cNone"),
  cLoss: $("cLoss"),
  cWin: $("cWin"),
  search: $("search"),
  grid: $("grid"),
  emptyState: $("emptyState"),
  segGroup: document.querySelector(".segmented"),
  roleGroup: $("roleFilters"),

  historyList: $("historyList"),
  historyEmpty: $("historyEmpty"),
  attemptCount: $("attemptCount"),
  attemptTotal: $("attemptTotal"),
  sealedTotal: $("sealedTotal"),
  bestStreak: $("bestStreak"),
  badgeGrid: $("badgeGrid"),
  badgeCount: $("badgeCount"),
  badgeTotal: $("badgeTotal"),
  todayWins: $("todayWins"),
  goalFill: $("goalFill"),
  goalNote: $("goalNote"),
  sortBy: $("sortBy"),
  mNoteInput: $("mNoteInput"),

  soundBtn: $("soundBtn"),
  shareBtn: $("shareBtn"),
  resetBtn: $("resetBtn"),
  resetBtn2: $("resetBtn2"),
  exportBtn: $("exportBtn"),
  importBtn: $("importBtn"),
  importFile: $("importFile"),

  modal: $("modal"),
  mSplash: $("mSplash"),
  mName: $("mName"),
  mTitle: $("mTitle"),
  mStatus: $("mStatus"),
  mRoles: $("mRoles"),
  mAttempts: $("mAttempts"),
  mNote: $("mNote"),
  modalActions: document.querySelector(".modal-actions"),
  toast: $("toast"),
};

/* --------------------------------------------------------------------- durum */
let state = loadState();
let filter = "all";
let roleFilter = "all";
let drawId = null;
let activeId = null;
let spinning = false;
let wheelRotation = 0;
let wheelItems = [];
let lastFocus = null;
let toastTimer = 0;
const cards = new Map();

const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const reducedMotion = () => motionQuery.matches;

function emptyState() {
  return { results: {}, attempts: {}, notes: {}, history: [], startedAt: null, prefs: { sound: true } };
}

function cleanResults(src) {
  const out = {};
  if (src && typeof src === "object") {
    for (const [id, value] of Object.entries(src)) {
      if (BY_ID.has(id) && (value === "win" || value === "loss")) out[id] = value;
    }
  }
  return out;
}

function loadState() {
  const base = emptyState();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) || {};
    base.results = cleanResults(parsed.results);

    if (parsed.attempts && typeof parsed.attempts === "object") {
      for (const [id, n] of Object.entries(parsed.attempts)) {
        if (BY_ID.has(id) && Number.isFinite(n) && n > 0) base.attempts[id] = Math.min(999, Math.round(n));
      }
    }

    if (Array.isArray(parsed.history)) {
      base.history = parsed.history
        .filter((h) => h && BY_ID.has(h.id) && (h.r === "win" || h.r === "loss") && Number.isFinite(h.t))
        .slice(0, HISTORY_CAP)
        .map((h) => ({ id: h.id, r: h.r, t: h.t }));
    }

    if (Number.isFinite(parsed.startedAt)) base.startedAt = parsed.startedAt;
    if (parsed.prefs && typeof parsed.prefs.sound === "boolean") base.prefs.sound = parsed.prefs.sound;

    if (parsed.notes && typeof parsed.notes === "object") {
      for (const [id, text] of Object.entries(parsed.notes)) {
        if (BY_ID.has(id) && typeof text === "string" && text.trim()) base.notes[id] = text.slice(0, 160);
      }
    }

    return base;
  } catch {
    return base;
  }
}

function saveState() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* depolama yoksa sessizce devam */
  }
}

/* ------------------------------------------------------------------- sayılar */
function count() {
  let win = 0;
  let loss = 0;
  for (const c of CHAMPIONS) {
    const s = state.results[c.id];
    if (s === "win") win += 1;
    else if (s === "loss") loss += 1;
  }
  return { win, loss, none: TOTAL - win - loss, left: TOTAL - win };
}

function available(role = "all") {
  return CHAMPIONS.filter((c) => state.results[c.id] !== "win" && (role === "all" || c.roles.includes(role)));
}

function totalAttempts() {
  return Object.values(state.attempts).reduce((sum, n) => sum + (Number(n) || 0), 0);
}

function streaks() {
  let best = 0;
  let run = 0;
  for (const h of state.history) {
    if (h.r === "win") {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 0;
    }
  }
  let now = 0;
  for (const h of state.history) {
    if (h.r === "win") now += 1;
    else break;
  }
  return { now, best };
}

function daysSinceStart() {
  if (!state.startedAt) return null;
  return Math.max(0, Math.floor((Date.now() - state.startedAt) / 86400000));
}

/* ------------------------------------------------------------------ metinler */
function normalize(text) {
  return text
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i");
}

function relTime(ts) {
  const diff = Date.now() - ts;
  const min = Math.floor(diff / 60000);
  if (min < 1) return "az önce";
  if (min < 60) return `${min} dk önce`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour} sa önce`;
  const day = Math.floor(hour / 24);
  if (day === 1) return "dün";
  if (day < 7) return `${day} gün önce`;
  return new Date(ts).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
}

/* -------------------------------------------------------------------- çark */
const ctx = el.wheel.getContext("2d");
const SIZE = el.wheel.width;
const CX = SIZE / 2;
const CY = SIZE / 2;
const R_OUT = SIZE / 2 - 24;
const R_HUB = 172;
const icons = new Map();
const seal = new Image();
seal.src = "assets/img/logo.webp";

function getIcon(id) {
  let img = icons.get(id);
  if (!img) {
    img = new Image();
    img.decoding = "async";
    img.src = `assets/champions/${id}.webp`;
    img.addEventListener("load", () => {
      if (!spinning) drawWheel(wheelItems);
    });
    icons.set(id, img);
  }
  return img;
}

function fitText(text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) out = out.slice(0, -1);
  return `${out}…`;
}

function drawWheel(items) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, SIZE, SIZE);

  /* dış gövde */
  const base = ctx.createRadialGradient(CX, CY - R_OUT * 0.3, R_HUB * 0.4, CX, CY, R_OUT);
  base.addColorStop(0, "#221c15");
  base.addColorStop(0.62, "#16120d");
  base.addColorStop(1, "#0c0a08");
  ctx.beginPath();
  ctx.arc(CX, CY, R_OUT, 0, Math.PI * 2);
  ctx.fillStyle = base;
  ctx.fill();

  if (!items.length) {
    drawEmptyWheel();
    return;
  }

  const n = items.length;
  const slice = (Math.PI * 2) / n;

  for (let i = 0; i < n; i += 1) {
    const a0 = -Math.PI / 2 + i * slice;
    const a1 = a0 + slice;

    ctx.beginPath();
    ctx.moveTo(CX, CY);
    ctx.arc(CX, CY, R_OUT, a0, a1);
    ctx.closePath();

    const g = ctx.createRadialGradient(CX, CY, R_HUB * 0.6, CX, CY, R_OUT);
    if (i % 2 === 0) {
      g.addColorStop(0, "#1c1712");
      g.addColorStop(1, "#2a2118");
    } else {
      g.addColorStop(0, "#15110d");
      g.addColorStop(1, "#201910");
    }
    ctx.fillStyle = g;
    ctx.fill();

    ctx.strokeStyle = "rgba(196, 154, 92, 0.26)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  /* dilim içerikleri */
  const iconR = R_OUT * 0.615;
  const iconSize = Math.min(130, ((Math.PI * 2 * iconR) / n) * 0.66);
  const nameR = R_OUT * 0.885;
  const fontSize = Math.max(15, Math.min(21, ((Math.PI * 2 * nameR) / n) * 0.19));
  const nameMax = ((Math.PI * 2 * nameR) / n) * 0.8;

  for (let i = 0; i < n; i += 1) {
    const center = -Math.PI / 2 + (i + 0.5) * slice;
    const c = items[i];
    if (!c) continue;
    const img = getIcon(c.id);

    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(center);

    /* ikon karesi */
    ctx.save();
    ctx.translate(iconR, 0);
    ctx.rotate(Math.PI / 2);

    const half = iconSize / 2;
    ctx.beginPath();
    ctx.rect(-half, -half, iconSize, iconSize);
    ctx.fillStyle = "#0b0907";
    ctx.fill();

    if (img.complete && img.naturalWidth) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-half + 3, -half + 3, iconSize - 6, iconSize - 6);
      ctx.clip();
      ctx.drawImage(img, -half + 3, -half + 3, iconSize - 6, iconSize - 6);
      ctx.restore();
    }

    ctx.beginPath();
    ctx.rect(-half, -half, iconSize, iconSize);
    ctx.strokeStyle = "rgba(196, 154, 92, 0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    /* isim */
    ctx.save();
    ctx.translate(nameR, 0);
    ctx.rotate(Math.PI / 2);
    ctx.font = `600 ${fontSize}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    ctx.fillStyle = "#e6d8bb";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fitText(c.name.toLocaleUpperCase("tr"), nameMax), 0, 0);
    ctx.restore();

    ctx.restore();
  }

  /* jantlar */
  ctx.beginPath();
  ctx.arc(CX, CY, R_OUT - 3, 0, Math.PI * 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#0a0806";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(CX, CY, R_OUT, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(196, 154, 92, 0.85)";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(CX, CY, R_HUB + 16, 0, Math.PI * 2);
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(196, 154, 92, 0.32)";
  ctx.stroke();

  /* dilim ayırıcı çizgiler hub'a kadar */
  for (let i = 0; i < n; i += 1) {
    const a = -Math.PI / 2 + i * slice;
    ctx.beginPath();
    ctx.moveTo(CX + Math.cos(a) * (R_HUB + 6), CY + Math.sin(a) * (R_HUB + 6));
    ctx.lineTo(CX + Math.cos(a) * (R_OUT - 4), CY + Math.sin(a) * (R_OUT - 4));
    ctx.strokeStyle = "rgba(196, 154, 92, 0.2)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  drawHub();
}

function drawHub() {
  const hub = ctx.createRadialGradient(CX, CY - 40, 10, CX, CY, R_HUB);
  hub.addColorStop(0, "#241d15");
  hub.addColorStop(0.7, "#120f0b");
  hub.addColorStop(1, "#0a0806");

  ctx.beginPath();
  ctx.arc(CX, CY, R_HUB, 0, Math.PI * 2);
  ctx.fillStyle = hub;
  ctx.fill();

  if (seal.complete && seal.naturalWidth) {
    const size = R_HUB * 1.72;
    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, R_HUB - 10, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.92;
    ctx.drawImage(seal, CX - size / 2, CY - size / 2, size, size);
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(CX, CY, R_HUB, 0, Math.PI * 2);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "rgba(196, 154, 92, 0.9)";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(CX, CY, R_HUB - 14, 0, Math.PI * 2);
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(236, 226, 202, 0.16)";
  ctx.stroke();

  /* alt etiket */
  ctx.save();
  ctx.translate(CX, CY + R_HUB - 34);
  ctx.fillStyle = "rgba(10, 9, 7, 0.82)";
  ctx.fillRect(-92, -16, 184, 32);
  ctx.strokeStyle = "rgba(196, 154, 92, 0.5)";
  ctx.lineWidth = 1;
  ctx.strokeRect(-92, -16, 184, 32);
  ctx.font = '600 16px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.fillStyle = "#e9cf9c";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("ÇARKI ÇEVİR", 0, 1);
  ctx.restore();
}

function drawEmptyWheel() {
  ctx.save();
  const r = R_OUT;
  ctx.beginPath();
  ctx.arc(CX, CY, r, 0, Math.PI * 2);
  ctx.fillStyle = "#0d0b08";
  ctx.fill();

  for (let i = 0; i < 24; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 12;
    ctx.beginPath();
    ctx.moveTo(CX + Math.cos(a) * R_HUB, CY + Math.sin(a) * R_HUB);
    ctx.lineTo(CX + Math.cos(a) * r, CY + Math.sin(a) * r);
    ctx.strokeStyle = "rgba(196, 154, 92, 0.1)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(CX, CY, r - 6, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(196, 154, 92, 0.45)";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '400 62px "Cormorant", "Times New Roman", serif';
  ctx.fillStyle = "#e9cf9c";
  ctx.fillText("Sefer tamam", CX, CY - 14);
  ctx.font = '600 17px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.fillStyle = "rgba(200, 188, 164, 0.75)";
  ctx.fillText("173 / 173 MÜHÜRLÜ · SIFIRLA VE YENİDEN BAŞLA", CX, CY + 40);
  ctx.restore();
}

/* -------------------------------------------------------------------- dönüş */
function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function renderPreviewWheel() {
  if (spinning) return;
  const pool = available(el.wheelRole.value);
  wheelItems = shuffle(pool).slice(0, Math.min(MAX_SLICES, pool.length));
  el.wheelCount.textContent = String(wheelItems.length);
  drawWheel(wheelItems);
}

function easeOutQuart(t) {
  return 1 - (1 - t) ** 4;
}

function animateSpin(from, to, duration, sliceDeg, done) {
  const started = performance.now();
  let lastTick = null;

  const frame = (now) => {
    const t = Math.min(1, (now - started) / duration);
    const eased = easeOutQuart(t);
    const angle = from + (to - from) * eased;
    el.wheel.style.transform = `rotate(${angle}deg)`;

    if (!reducedMotion() && t < 1) {
      const idx = Math.floor(angle / sliceDeg);
      if (lastTick === null) lastTick = idx;
      if (idx !== lastTick) {
        lastTick = idx;
        playTick();
      }
    }

    if (t < 1) {
      requestAnimationFrame(frame);
      return;
    }

    wheelRotation = ((angle % 360) + 360) % 360;
    el.wheel.style.transform = `rotate(${wheelRotation}deg)`;
    done();
  };

  requestAnimationFrame(frame);
}

function spin() {
  if (spinning) return;
  const role = el.wheelRole.value;
  const pool = available(role);
  if (!pool.length) {
    toast(role === "all" ? "Tüm şampiyonlar mühürlendi. Yeni sefer için sıfırla." : `“${role}” havuzu boş. Başka bir rol seç.`);
    return;
  }

  unlockAudio();
  spinning = true;
  el.spinBtn.disabled = true;
  el.spinBtn.textContent = "Çark dönüyor…";
  el.wheel.setAttribute("aria-busy", "true");
  el.drawEmpty.hidden = true;
  el.drawResult.hidden = true;

  const winner = pool[Math.floor(Math.random() * pool.length)];
  const rivals = shuffle(pool.filter((c) => c.id !== winner.id)).slice(0, MAX_SLICES - 1);
  const items = shuffle([winner, ...rivals]);
  const index = items.findIndex((c) => c.id === winner.id);

  wheelItems = items;
  drawWheel(items);

  const sliceDeg = 360 / items.length;
  const desired = (-(index + 0.5) * sliceDeg) % 360;
  const current = ((wheelRotation % 360) + 360) % 360;
  const delta = (((desired - current) % 360) + 360) % 360;
  const from = wheelRotation;
  const to = from + 7 * 360 + delta;
  const duration = reducedMotion() ? 700 : 5400;

  animateSpin(from, to, duration, sliceDeg, () => {
    spinning = false;
    el.wheel.removeAttribute("aria-busy");
    drawId = winner.id;
    renderDraw();
    renderStats();
    playChime();
    if (window.innerWidth < 1100) {
      el.drawResult.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
    }
  });
}

/* ---------------------------------------------------------------------- ses */
let audioCtx = null;

function soundOn() {
  return state.prefs.sound !== false && !reducedMotion();
}

function unlockAudio() {
  if (!soundOn()) return null;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  return audioCtx;
}

function blip(freq, duration, type = "sine", volume = 0.045, delay = 0) {
  const ac = audioCtx;
  if (!ac) return;
  const start = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

function playTick() {
  if (!audioCtx || !soundOn()) return;
  blip(820 + Math.random() * 120, 0.045, "triangle", 0.028);
}

function playChime() {
  if (!audioCtx || !soundOn()) return;
  [392, 523.25, 659.25, 783.99].forEach((freq, i) => blip(freq, 0.9, "sine", 0.04, i * 0.1));
}

/* ------------------------------------------------------------------ çekiliş */
function roleChips(target, champion) {
  target.replaceChildren(
    ...champion.roles.map((role) => {
      const span = document.createElement("span");
      span.textContent = role;
      return span;
    }),
  );
}

function renderDraw() {
  if (!drawId) {
    el.drawEmpty.hidden = false;
    el.drawResult.hidden = true;
    return;
  }
  const c = BY_ID.get(drawId);
  if (!c) {
    drawId = null;
    renderDraw();
    return;
  }

  const status = state.results[drawId];
  el.drawEmpty.hidden = true;
  el.drawResult.hidden = false;
  el.drawImg.src = `assets/splash-full/${c.id}_0.webp`;
  el.drawImg.alt = `${c.name} — ${c.title}`;
  el.drawImg.onerror = () => { el.drawImg.src = `assets/champions/${c.id}.webp`; el.drawImg.onerror = () => { el.drawImg.src = "assets/img/champ-placeholder.webp"; el.drawImg.onerror = null; }; };
  el.drawName.textContent = c.name;
  el.drawTitle.textContent = c.title;
  roleChips(el.drawRoles, c);

  if (status === "win") {
    el.drawStatus.textContent = "Mühürlendi";
    el.drawStatus.style.color = "var(--verd-hi)";
  } else if (status === "loss") {
    el.drawStatus.textContent = "Tekrar havuzda";
    el.drawStatus.style.color = "var(--oxblood-hi)";
  } else {
    el.drawStatus.textContent = "Çarktan çıktı";
    el.drawStatus.style.color = "";
  }

  const locked = status === "win";
  el.winBtn.disabled = locked;
  el.lossBtn.disabled = locked;
  el.winBtn.textContent = locked ? "Mühürlendi ✓" : "Galibiyet";
  el.lossBtn.textContent = "Mağlubiyet";
}

/* -------------------------------------------------------------------- modal */
function openModal(id) {
  const c = BY_ID.get(id);
  if (!c) return;
  lastFocus = document.activeElement;
  activeId = id;
  el.mSplash.src = `assets/splash-full/${c.id}_0.webp`;
  el.mSplash.alt = `${c.name} — ${c.title}`;
  el.mSplash.onerror = () => { el.mSplash.src = `assets/champions/${c.id}.webp`; el.mSplash.onerror = () => { el.mSplash.src = "assets/img/champ-placeholder.webp"; el.mSplash.onerror = null; }; };
  updateModal();
  el.modal.hidden = false;
  document.body.style.overflow = "hidden";
  const close = el.modal.querySelector(".modal-close");
  if (close) close.focus();
}

function updateModal() {
  if (!activeId) return;
  const c = BY_ID.get(activeId);
  if (!c) return;
  const status = state.results[activeId];
  const tries = state.attempts[activeId] || 0;

  el.mName.textContent = c.name;
  el.mTitle.textContent = c.title;
  roleChips(el.mRoles, c);

  if (status === "win") {
    el.mStatus.textContent = "Mühürlü · galibiyet";
    el.mStatus.style.color = "var(--verd-hi)";
    el.mNote.textContent = "Bu şampiyonla kazandın. Kural gereği bir daha oynanmaz, çarkta görünmez.";
    el.mAttempts.textContent = tries ? `${tries} denemede mühürlendi` : "Galibiyet kaydedildi";
  } else if (status === "loss") {
    el.mStatus.textContent = "Denemede · havuzda";
    el.mStatus.style.color = "var(--oxblood-hi)";
    el.mNote.textContent = "Kaybettin ama bu şampiyon hâlâ havuzda. Tekrar deneyebilirsin.";
    el.mAttempts.textContent = `${tries} deneme · henüz mühürlenmedi`;
  } else {
    el.mStatus.textContent = "Oynanmadı";
    el.mStatus.style.color = "";
    el.mNote.textContent = "Galibiyet alırsan mühürlenir, kaybedersen havuza geri döner.";
    el.mAttempts.textContent = tries ? `${tries} deneme · kayıt temizlendi` : "Henüz denenmedi";
  }

  el.mNoteInput.value = state.notes[activeId] || "";

  const clearBtn = el.modalActions.querySelector('[data-act="clear"]');
  if (clearBtn) clearBtn.hidden = !status && !tries;
}

function closeModal() {
  if (el.modal.hidden) return;
  el.modal.hidden = true;
  activeId = null;
  document.body.style.overflow = "";
  if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
  lastFocus = null;
}

/* ------------------------------------------------------------------- yazma */
function mark(id, result) {
  const c = BY_ID.get(id);
  if (!c) return;

  if (result === "clear") {
    if (!state.results[id] && !state.attempts[id]) return;
    delete state.results[id];
    delete state.attempts[id];
    state.history = state.history.filter((h) => h.id !== id);
    saveState();
    refreshAll();
    updateModal();
    toast(`${c.name} kaydı silindi`);
    return;
  }

  const wasWin = state.results[id] === "win";
  if (wasWin) {
    toast(`${c.name} zaten mühürlü`);
    return;
  }

  state.results[id] = result;
  state.attempts[id] = (state.attempts[id] || 0) + 1;
  state.history.unshift({ id, r: result, t: Date.now() });
  if (state.history.length > HISTORY_CAP) state.history.length = HISTORY_CAP;
  if (!state.startedAt) state.startedAt = Date.now();

  saveState();
  refreshAll();
  if (activeId) updateModal();

  if (result === "win") {
    const s = count();
    toast(`${c.name} mühürlendi · ${s.win}/${TOTAL}`);
    playChime();
    launchConfetti();
  } else {
    toast(`${c.name} havuza döndü`);
  }
}

/* ------------------------------------------------------------------ görünüm */
function renderStats() {
  const s = count();
  const ss = streaks();
  const ratio = TOTAL ? s.win / TOTAL : 0;
  const pct = Math.round(ratio * 100);

  el.pctText.textContent = String(pct);
  el.barFill.style.width = `${(ratio * 100).toFixed(2)}%`;
  el.meter.setAttribute("aria-valuenow", String(s.win));

  el.statDoneTop.textContent = String(s.win);
  el.statTotal.textContent = String(TOTAL);
  el.statDone.textContent = String(s.win);
  el.statLoss.textContent = String(s.loss);
  el.statLeft.textContent = String(s.left);

  el.streakNow.textContent = String(ss.now);
  el.streakBest.textContent = String(ss.best);

  const days = daysSinceStart();
  el.daysText.textContent =
    days === null ? "Bugün başladı" : days === 0 ? "Bugün başladı" : `${days + 1}. gün`;

  el.poolInfo.textContent =
    s.left === 0 ? "Sefer tamamlandı · 173/173 mühürlü" : `Havuzda ${s.left} şampiyon · ${s.win} tanesi mühürlü`;

  el.cAll.textContent = String(TOTAL);
  el.cNone.textContent = String(s.none);
  el.cLoss.textContent = String(s.loss);
  el.cWin.textContent = String(s.win);

  el.poolLine.textContent =
    s.left === 0 ? "Havuz boş" : `${s.left} şampiyon havuzda · ${s.none} hiç oynanmadı`;

  if (!spinning) {
    el.spinBtn.textContent = s.left === 0 ? "Sefer tamamlandı" : "Çarkı çevir";
  }
  el.spinBtn.disabled = spinning || s.left === 0;
}

function championCard(c) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "champ";
  card.dataset.id = c.id;

  const frame = document.createElement("span");
  frame.className = "champ-frame";

  const img = document.createElement("img");
  img.src = `assets/champions/${c.id}.webp`;
  img.alt = "";
  img.onerror = () => { img.src = "assets/img/champ-placeholder.webp"; img.onerror = null; };
  img.width = 120;
  img.height = 120;
  img.loading = "lazy";
  img.decoding = "async";

  frame.append(img);

  const name = document.createElement("span");
  name.className = "champ-name";
  name.textContent = c.name;

  const roles = document.createElement("span");
  roles.className = "champ-roles";
  roles.textContent = c.roles.join(" · ");

  card.append(frame, name, roles);
  return card;
}

function renderGrid() {
  const frag = document.createDocumentFragment();
  for (const c of CHAMPIONS) {
    const card = championCard(c);
    cards.set(c.id, card);
    frag.append(card);
  }
  el.grid.replaceChildren(frag);
  for (const c of CHAMPIONS) applyCardState(c.id);
}

function applyCardState(id) {
  const card = cards.get(id);
  if (!card) return;
  const status = state.results[id];
  card.classList.toggle("is-win", status === "win");
  card.classList.toggle("is-loss", status === "loss");

  let badge = card.querySelector(".champ-mark");
  if (status) {
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "champ-mark";
      card.append(badge);
    }
    badge.textContent = status === "win" ? "Mühürlü" : "Tekrar";
  } else if (badge) {
    badge.remove();
  }

  let noteDot = card.querySelector(".champ-note");
  if (state.notes[id]) {
    if (!noteDot) {
      noteDot = document.createElement("span");
      noteDot.className = "champ-note";
      card.append(noteDot);
    }
  } else if (noteDot) {
    noteDot.remove();
  }

  const label = status === "win" ? "mühürlendi" : status === "loss" ? "denemede" : "oynanmadı";
  card.setAttribute("aria-label", `${BY_ID.get(id).name} — ${label}`);
}

function applyFilter() {
  const query = normalize(el.search.value.trim());
  let shown = 0;

  for (const c of CHAMPIONS) {
    const card = cards.get(c.id);
    if (!card) continue;

    const status = state.results[c.id] || "none";
    const okStatus = filter === "all" || status === filter;
    const okRole = roleFilter === "all" || c.roles.includes(roleFilter);
    const okQuery =
      !query ||
      normalize(c.name).includes(query) ||
      normalize(c.title).includes(query) ||
      c.roles.some((r) => normalize(r).includes(query));

    const visible = okStatus && okRole && okQuery;
    card.hidden = !visible;
    if (visible) shown += 1;
  }

  el.filteredCount.textContent = String(shown);
  el.emptyState.hidden = shown !== 0;
}

function renderJournal() {
  const rows = state.history;
  el.attemptCount.textContent = String(totalAttempts());
  el.attemptTotal.textContent = String(totalAttempts());
  el.sealedTotal.textContent = String(count().win);
  el.bestStreak.textContent = String(streaks().best);

  el.historyEmpty.hidden = rows.length > 0;

  const frag = document.createDocumentFragment();
  for (const entry of rows) {
    const c = BY_ID.get(entry.id);
    if (!c) continue;

    const li = document.createElement("li");
    li.className = `journal-row is-${entry.r}`;

    const art = document.createElement("span");
    art.className = "jr-art";
    const img = document.createElement("img");
    img.src = `assets/champions/${c.id}.webp`;
    img.alt = "";
    img.loading = "lazy";
    art.append(img);

    const name = document.createElement("span");
    name.className = "jr-name";
    const b = document.createElement("b");
    b.textContent = c.name;
    const em = document.createElement("em");
    em.textContent = c.title;
    name.append(b, em);

    const stamp = document.createElement("span");
    stamp.className = "jr-stamp";
    stamp.textContent = entry.r === "win" ? "Galibiyet" : "Mağlubiyet";

    const time = document.createElement("time");
    time.className = "jr-time";
    time.dateTime = new Date(entry.t).toISOString();
    time.textContent = relTime(entry.t);

    li.append(art, name, stamp, time);
    frag.append(li);
  }
  el.historyList.replaceChildren(frag);
}

function renderSound() {
  const on = state.prefs.sound !== false;
  el.soundBtn.setAttribute("aria-pressed", on ? "true" : "false");
  el.soundBtn.title = on ? "Sesi kapat" : "Sesi aç";
}

/* --------------------------------------------------------------- başarımlar */
const GLYPHS = {
  star: "M12 2.4l2.94 6.16 6.76.92-4.86 4.7 1.2 6.7L12 17.7l-6.04 3.18 1.2-6.7-4.86-4.7 6.76-.92z",
  crown: "M2.6 8.4 7 11.5 12 4l5 7.5 4.4-3.1-2 9.4H4.6z",
  shield: "M12 2.4 19.4 5v5.6c0 4.4-3.1 7.7-7.4 9.6-4.3-1.9-7.4-5.2-7.4-9.6V5z",
  bolt: "M13.4 1.8 4 13.4h5.6L8.8 22.2 20 10.4h-6.8z",
  laurel: "M12 2.6c-3.5 0-6.2 2.8-6.2 6.2 0 5.2 6.2 12.6 6.2 12.6s6.2-7.4 6.2-12.6c0-3.4-2.7-6.2-6.2-6.2zm0 4.2a2.4 2.4 0 1 1 0 4.8 2.4 2.4 0 0 1 0-4.8z",
};

const ACHIEVEMENTS = [
  { id: "first", name: "İlk mühür", desc: "İlk galibiyetini al", goal: 1, glyph: "star", value: () => count().win },
  { id: "ten", name: "On mühür", desc: "10 şampiyonu mühürle", goal: 10, glyph: "shield", value: () => count().win },
  { id: "quarter", name: "Çeyrek sefer", desc: "43 şampiyonu mühürle", goal: 43, glyph: "crown", value: () => count().win },
  { id: "half", name: "Yarı sefer", desc: "87 şampiyonu mühürle", goal: 87, glyph: "crown", value: () => count().win },
  { id: "hundred", name: "Yüz mühür", desc: "100 şampiyonu mühürle", goal: 100, glyph: "laurel", value: () => count().win },
  { id: "complete", name: "Sefer tamam", desc: "173 şampiyonun tamamını mühürle", goal: TOTAL, glyph: "crown", value: () => count().win },
  { id: "streak", name: "Beşli seri", desc: "Üst üste 5 galibiyet al", goal: 5, glyph: "bolt", value: () => streaks().best },
  {
    id: "roles",
    name: "Her roletten",
    desc: "Altı rolden de bir şampiyon mühürle",
    goal: ROLES.length,
    glyph: "star",
    value: () => new Set(CHAMPIONS.filter((c) => state.results[c.id] === "win").flatMap((c) => c.roles)).size,
  },
  {
    id: "stubborn",
    name: "İnatçı",
    desc: "3 kez denediğin bir şampiyonu mühürle",
    goal: 1,
    glyph: "shield",
    value: () => CHAMPIONS.filter((c) => state.results[c.id] === "win" && (state.attempts[c.id] || 0) >= 3).length,
  },
  {
    id: "clean",
    name: "Temiz sefer",
    desc: "Hiç mağlubiyet almadan 10 mühür",
    goal: 10,
    glyph: "laurel",
    value: () => (count().loss === 0 ? count().win : 0),
  },
];

function renderBadges() {
  let opened = 0;
  const frag = document.createDocumentFragment();

  for (const a of ACHIEVEMENTS) {
    const raw = Math.max(0, a.value());
    const value = Math.min(raw, a.goal);
    const done = value >= a.goal;
    if (done) opened += 1;

    const card = document.createElement("article");
    card.className = `badge ${done ? "is-open" : "is-locked"}`;

    const medal = document.createElement("span");
    medal.className = "badge-medal";
    medal.setAttribute("aria-hidden", "true");
    medal.innerHTML = `<svg viewBox="0 0 24 24" class="badge-icon"><path d="${GLYPHS[a.glyph] || GLYPHS.star}" fill="currentColor"/></svg>`;

    const body = document.createElement("div");
    const name = document.createElement("p");
    name.className = "badge-name";
    name.textContent = a.name;

    const desc = document.createElement("p");
    desc.className = "badge-desc";
    desc.textContent = a.desc;

    const bar = document.createElement("div");
    bar.className = "badge-bar";
    const fill = document.createElement("i");
    fill.style.width = `${Math.round((value / a.goal) * 100)}%`;
    bar.append(fill);

    const label = document.createElement("p");
    label.className = "badge-value";
    label.textContent = done ? "Açıldı" : `${value} / ${a.goal}`;

    body.append(name, desc, bar, label);
    card.append(medal, body);
    frag.append(card);
  }

  el.badgeGrid.replaceChildren(frag);
  el.badgeCount.textContent = String(opened);
  el.badgeTotal.textContent = String(ACHIEVEMENTS.length);
}

/* -------------------------------------------------------------- günün hedefi */
const DAILY_GOAL = 3;

function winsToday() {
  const now = new Date();
  return state.history.filter((h) => {
    if (h.r !== "win") return false;
    const d = new Date(h.t);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  }).length;
}

function renderGoal() {
  const n = winsToday();
  const capped = Math.min(n, DAILY_GOAL);
  el.todayWins.textContent = String(capped);
  el.goalFill.style.width = `${(capped / DAILY_GOAL) * 100}%`;
  el.goalNote.textContent =
    n === 0
      ? "Bugün henüz galibiyet yok"
      : n >= DAILY_GOAL
        ? "Hedef tamam · devam edebilirsin"
        : `${DAILY_GOAL - n} galibiyet daha`;
}

/* ------------------------------------------------------------------ sıralama */
function sortCards() {
  const mode = el.sortBy.value;
  const byName = (a, b) => a.name.localeCompare(b.name, "tr");
  const list = [...CHAMPIONS];

  if (mode === "name") list.sort(byName);
  else if (mode === "win") list.sort((a, b) => Number(state.results[b.id] === "win") - Number(state.results[a.id] === "win") || byName(a, b));
  else if (mode === "loss") list.sort((a, b) => Number(state.results[b.id] === "loss") - Number(state.results[a.id] === "loss") || byName(a, b));
  else if (mode === "role") list.sort((a, b) => a.roles[0].localeCompare(b.roles[0], "tr") || byName(a, b));
  else if (mode === "attempts") list.sort((a, b) => (state.attempts[b.id] || 0) - (state.attempts[a.id] || 0) || byName(a, b));

  el.grid.append(...list.map((c) => cards.get(c.id)).filter(Boolean));
}

function refreshAll() {
  renderSpotlight();
  renderStats();
  renderJournal();
  renderBadges();
  renderGoal();
  for (const c of CHAMPIONS) applyCardState(c.id);
  applyFilter();
  renderPreviewWheel();
  renderSound();
}

/* ----------------------------------------------------------------- marquee */
function buildMarquee() {
  const picks = shuffle(CHAMPIONS).slice(0, 16);
  const frag = document.createDocumentFragment();
  for (let pass = 0; pass < 2; pass += 1) {
    for (const c of picks) {
      const img = document.createElement("img");
      img.src = `assets/splash/${c.id}.webp`;
      img.alt = "";
      img.decoding = "async";
      img.onerror = () => { img.src = "assets/img/champ-placeholder.webp"; img.onerror = null; };
      img.width = 214;
      img.height = 116;
      frag.append(img);
    }
  }
  el.marqueeTrack.replaceChildren(frag);
}

function renderMarquee() {
  if (!("IntersectionObserver" in window)) {
    buildMarquee();
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      buildMarquee();
    },
    { threshold: 0 },
  );
  observer.observe(el.marqueeTrack.parentElement);
}

/* ------------------------------------------------------------------- toast */
function toast(message) {
  el.toast.textContent = message;
  el.toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.toast.classList.remove("is-visible"), 2600);
}

/* ------------------------------------------------------------------ eylemler */
function resetAll() {
  const s = count();
  if (s.win === 0 && state.history.length === 0) {
    toast("Sıfırlanacak kayıt yok");
    return;
  }
  const ok = window.confirm(
    `${s.win} mühürlü şampiyon ve ${state.history.length} günlük kaydı silinecek. Emin misin?`,
  );
  if (!ok) return;

  state.results = {};
  state.attempts = {};
  state.history = [];
  state.startedAt = null;
  drawId = null;
  saveState();
  renderDraw();
  refreshAll();
  toast("Yeni sefer açıldı");
}

function shareProgress() {
  const s = count();
  const ss = streaks();
  const dayNo = daysSinceStart();
  const lines = [
    `Rift Seferi · ${s.win}/${TOTAL} şampiyon mühürlendi`,
    `Havuzda ${s.left} şampiyon · ${state.history.length} kayıt · en uzun seri ${ss.best}`,
    dayNo === null ? "Yeni başladı" : `${dayNo + 1}. gündür seferde`,
  ];
  const text = lines.join("\n");

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard
      .writeText(text)
      .then(() => toast("Özet kopyalandı"))
      .catch(() => toast("Kopyalanamadı, tarayıcı izni yok"));
  } else {
    toast("Panoya kopyalama desteklenmiyor");
  }
}

/* ------------------------------------------------------------------ olaylar */
el.spinBtn.addEventListener("click", spin);
el.wheel.addEventListener("click", spin);

el.wheelRole.addEventListener("change", () => {
  renderPreviewWheel();
  toast(el.wheelRole.value === "all" ? "Havuz: tüm roller" : `Havuz: ${el.wheelRole.value}`);
});

el.grid.addEventListener("click", (event) => {
  const card = event.target.closest(".champ");
  if (card) openModal(card.dataset.id);
});

el.segGroup.addEventListener("click", (event) => {
  const btn = event.target.closest(".seg");
  if (!btn) return;
  filter = btn.dataset.filter;
  for (const b of el.segGroup.querySelectorAll(".seg")) b.classList.toggle("is-active", b === btn);
  applyFilter();
});

el.roleGroup.addEventListener("click", (event) => {
  const btn = event.target.closest(".chip");
  if (!btn) return;
  roleFilter = btn.dataset.role;
  for (const b of el.roleGroup.querySelectorAll(".chip")) b.classList.toggle("is-active", b === btn);
  applyFilter();
});

el.search.addEventListener("input", applyFilter);

el.sortBy.addEventListener("change", () => {
  sortCards();
  applyFilter();
});

el.mNoteInput.addEventListener("input", () => {
  if (!activeId) return;
  const text = el.mNoteInput.value.slice(0, 160);
  if (text.trim()) state.notes[activeId] = text;
  else delete state.notes[activeId];
  saveState();
  applyCardState(activeId);
});

el.modal.addEventListener("click", (event) => {
  if (event.target.closest("[data-close]")) {
    closeModal();
    return;
  }
  const act = event.target.closest("[data-act]");
  if (act && activeId) mark(activeId, act.dataset.act);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeModal();
    closeHelp();
    return;
  }
  const tag = (event.target.tagName || "").toLowerCase();
  const typing = tag === "input" || tag === "textarea" || tag === "select" || event.target.isContentEditable;
  if (event.code === "Space" && !typing && !event.target.closest("button")) {
    event.preventDefault();
    if (el.modal.hidden) spin();
  }
  if (event.key === "/" && !typing) {
    event.preventDefault();
    closeHelp();
    closeModal();
    el.search.focus();
  }
  if (event.key === "?" && !typing) {
    event.preventDefault();
    toggleHelp();
  }
});

function toggleHelp() {
  const m = document.getElementById("helpModal");
  if (!m) return;
  if (m.hidden) { m.hidden = false; document.body.style.overflow = "hidden"; }
  else { m.hidden = true; document.body.style.overflow = ""; }
}
function closeHelp() {
  const m = document.getElementById("helpModal");
  if (!m) return;
  m.hidden = true;
  document.body.style.overflow = "";
}

document.addEventListener("click", (event) => {
  if (event.target.closest("[data-close-help]")) closeHelp();
});

el.winBtn.addEventListener("click", () => {
  if (drawId) mark(drawId, "win");
});

el.lossBtn.addEventListener("click", () => {
  if (drawId) mark(drawId, "loss");
});

el.soundBtn.addEventListener("click", () => {
  state.prefs.sound = state.prefs.sound === false;
  if (state.prefs.sound) unlockAudio();
  saveState();
  renderSound();
  toast(state.prefs.sound ? "Ses açık" : "Ses kapalı");
});

el.shareBtn.addEventListener("click", shareProgress);
el.resetBtn.addEventListener("click", resetAll);
el.resetBtn2.addEventListener("click", resetAll);
document.getElementById("helpBtn").addEventListener("click", toggleHelp);

el.exportBtn.addEventListener("click", exportBackup);
el.importBtn.addEventListener("click", () => el.importFile.click());
el.importFile.addEventListener("change", (e) => {
  const file = e.target.files && e.target.files[0];
  if (file) importBackup(file);
  e.target.value = "";
});

document.addEventListener("keydown", (e) => {
  if (e.target && /input|textarea|select/i.test(e.target.tagName || "")) return;
  if (e.code === "Space") {
    e.preventDefault();
    if (!el.spinBtn.disabled) el.spinBtn.click();
  }
});

seal.addEventListener("load", () => {
  if (!spinning) drawWheel(wheelItems);
});

/* ------------------------------------------------------------------ confetti */
function launchConfetti() {
  const canvas = document.getElementById("confetti");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  canvas.style.width = innerWidth + "px";
  canvas.style.height = innerHeight + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const colors = ["#a855f7", "#ec4899", "#fbbf24", "#22c55e", "#ffffff", "#60a5fa"];
  const parts = [];
  for (let i = 0; i < 140; i++) {
    parts.push({
      x: innerWidth / 2, y: innerHeight / 3,
      vx: (Math.random() - 0.5) * 14,
      vy: Math.random() * -16 - 4,
      r: Math.random() * 5 + 2,
      c: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.4,
      life: 1,
    });
  }
  const tick = () => {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    let alive = false;
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.5; p.vx *= 0.992; p.rot += p.vr; p.life -= 0.011;
      if (p.life <= 0) continue;
      alive = true;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
      ctx.restore();
    }
    if (alive) requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, innerWidth, innerHeight);
  };
  requestAnimationFrame(tick);
}

/* ------------------------------------------------------------------ yedekleme */
function exportBackup() {
  try {
    const data = JSON.stringify(state, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rift-seferi-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Yedek indirildi");
  } catch (e) {
    toast("Yedek oluşturulamadı");
  }
}

function importBackup(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (!parsed || typeof parsed !== "object") throw new Error("geçersiz");
      if (!parsed.results || !parsed.attempts) throw new Error("eksik");
      state.results = parsed.results || {};
      state.attempts = parsed.attempts || {};
      state.history = Array.isArray(parsed.history) ? parsed.history : [];
      state.notes = parsed.notes || {};
      state.prefs = parsed.prefs || state.prefs;
      state.startedAt = parsed.startedAt || state.startedAt;
      saveState();
      refreshAll();
      renderGrid();
      sortCards();
      toast("Yedek yüklendi");
    } catch (e) {
      toast("Geçersiz yedek dosyası");
    }
  };
  reader.readAsText(file);
}

/* --------------------------------------------------------- günün şampiyonu */
function championOfDay() {
  const now = new Date();
  const seed = now.getFullYear() * 1000 + (now.getMonth() + 1) * 50 + now.getDate();
  const pool = CHAMPIONS.filter((c) => state.results[c.id] !== "win");
  const list = pool.length ? pool : CHAMPIONS;
  return list[seed % list.length];
}

function renderSpotlight() {
  const c = championOfDay();
  if (!c) return;
  const img = document.getElementById("spotImg");
  const name = document.getElementById("spotName");
  const title = document.getElementById("spotTitle");
  const roles = document.getElementById("spotRoles");
  if (img) {
    img.src = `assets/champions/${c.id}.webp`;
    img.alt = `${c.name} — ${c.title}`;
    img.onerror = () => { img.src = "assets/img/champ-placeholder.webp"; img.onerror = null; };
  }
  if (name) name.textContent = c.name;
  if (title) title.textContent = c.title;
  if (roles) {
    roles.replaceChildren(...c.roles.map((r) => {
      const span = document.createElement("span");
      span.textContent = r;
      return span;
    }));
  }
}

/* --------------------------------------------------------------- yıldızlar */
function initStars() {
  const canvas = document.getElementById("stars");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  let w = 0;
  let h = 0;
  const stars = [];
  const COUNT = 70;

  function resize() {
    w = canvas.width = window.innerWidth * devicePixelRatio;
    h = canvas.height = window.innerHeight * devicePixelRatio;
    canvas.style.width = window.innerWidth + "px";
    canvas.style.height = window.innerHeight + "px";
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  }

  function seed() {
    stars.length = 0;
    for (let i = 0; i < COUNT; i += 1) {
      stars.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: Math.random() * 1.4 + 0.3,
        a: Math.random() * 0.6 + 0.2,
        v: Math.random() * 0.08 + 0.02,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  resize();
  seed();
  window.addEventListener("resize", () => {
    resize();
    seed();
  });

  let t = 0;
  const tick = () => {
    t += 0.016;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (const s of stars) {
      const twinkle = 0.5 + 0.5 * Math.sin(t * s.v * 6 + s.phase);
      ctx.globalAlpha = s.a * (0.6 + 0.4 * twinkle);
      ctx.fillStyle = Math.random() > 0.92 ? "#f472b6" : Math.random() > 0.7 ? "#22d3ee" : "#c4b5fd";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      s.y += s.v * 0.4;
      if (s.y > window.innerHeight + 4) {
        s.y = -4;
        s.x = Math.random() * window.innerWidth;
      }
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* --------------------------------------------------------------------- init */
function init() {
  initStars();
  renderMarquee();
  renderSpotlight();
  renderGrid();
  sortCards();
  refreshAll();
  renderDraw();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (!spinning) drawWheel(wheelItems);
    });
  }
}

init();
