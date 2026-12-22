// Telão: é a autoridade do jogo. Recebe as ações dos celulares, aplica as regras,
// roda os cronômetros e publica o estado para todo mundo.
import { connect } from "./net.js";
import { fresh, normalize, clean, apply, tick, HOST_ONLY, list, durations } from "./jogo.js";
import { sfx, tension, resetTension, unlock, isOn, setOn } from "./som.js";
import { hostHTML } from "./view.js";
import { floatEmoji, loadCards } from "./comum.js";
import { setNatal } from "./natal.js"; // NATAL

const $ = id => document.getElementById(id);
const newCode = () => String(Math.floor(1000 + Math.random() * 9000));
const mem = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} }
};

const { cards, cats } = await loadCards();
const api = await connect();
$("modo").textContent = api.modo === "firebase" ? "Online (Firebase)" : "Modo local: só abas deste navegador";

let S, code, stopActions, stopEmoji;

async function openRoom(c, reuse) {
  stopActions && stopActions(); stopEmoji && stopEmoji();
  if (!(await api.claimHost(c))) { c = newCode(); reuse = false; await api.claimHost(c); }
  code = c; mem.set("fz-sala", code);
  const saved = reuse ? normalize(await api.getState(code)) : null;
  S = saved || fresh(code);
  S.code = code;
  publish();
  stopActions = api.onActions(code, S.lastAcao, (key, a) => {
    if (!a) return;
    // Presença chega com chave reservada na conexão (pode ser mais antiga); não mexe na ordem.
    if (a.type === "online" || a.type === "offline") { if (apply(S, a.from, a, api.now(), cards)) publish(); return; }
    if (key <= S.lastAcao) return;
    S.lastAcao = key;
    if (HOST_ONLY.has(a.type)) return; // celular não manda no jogo
    apply(S, a.from, a, api.now(), cards);
    publish();
  });
  stopEmoji = api.onEmoji(code, e => { floatEmoji($("tvfx"), e, "4cqw"); sfx.pop(); });
}

const joinUrl = () => new URL("jogar.html?sala=" + code, location.href).href;

let saving = Promise.resolve(), pending = false;
function publish() {
  render();
  // Salva no máximo uma gravação por vez; a mais recente sempre vence.
  if (pending) return;
  pending = true;
  saving = saving.then(() => { pending = false; return api.setState(code, clean(S)); }).catch(err => {
    pending = false; console.error(err);
    $("modo").textContent = "Erro ao salvar: confira as regras do Firebase";
  });
}

/* ===== Sons e efeitos: comparam o estado anterior com o atual ===== */
let prev = null;
function cues() {
  const players = list(S);
  const cur = {
    phase: S.phase, hi: S.hi, flash: !!S.flashUntil,
    acc: players.filter(p => p.accepted).length, cal: players.filter(p => p.calice).length,
    votes: Object.keys(S.votes).length, result: S.result,
    chStage: S.ch && S.ch.stage, chOver: !!(S.ch && S.ch.over), chLeft: S.ch && S.ch.stage === "run" ? Math.ceil((S.ch.endsAt - api.now()) / 1000) : null,
    mode: S.mode
  };
  if (prev) {
    const entered = ph => cur.phase === ph && prev.phase !== ph;
    if (entered("termo")) sfx.drama();
    if (cur.phase === "termo" && cur.acc > prev.acc) sfx.amen();
    if (cur.phase === "termo" && cur.cal > prev.cal) sfx.calice();
    if (entered("times") && cur.flash) sfx.drumroll(durations(S).flash);
    if (cur.phase === "roleta" && cur.hi && cur.hi !== prev.hi) sfx.tick(1 - Math.max(0, S.rouletteUntil - api.now()) / durations(S).roleta);
    if (entered("escolha")) sfx.ding();
    if (entered("pergunta") || entered("desafio")) { sfx.reveal(); resetTension(); }
    if (cur.phase === "pergunta" && cur.votes > prev.votes) sfx.blip();
    if (entered("resultado") && cur.result) {
      if (cur.result.ok) { sfx.win(); confetti(cur.result.team === "red" ? ["#e5383b", "#ff8a8c", "#f2c14e"] : ["#2f6fed", "#8db1ff", "#f2c14e"], 70); }
      else sfx.lose();
    }
    if (cur.chStage === "run" && prev.chStage !== "run") sfx.ding();
    if (cur.chStage === "run" && !cur.chOver && cur.chLeft !== prev.chLeft && cur.chLeft <= 5 && cur.chLeft > 0) sfx.beep(false);
    if (cur.chOver && !prev.chOver) sfx.beep(true);
    if (entered("surpresa")) { sfx.bells(); confetti(["#f4c95d", "#ffffff", "#c8102e", "#1f7a4d"], 90); } // NATAL
    if (cur.mode === "natal" && prev.mode !== "natal") sfx.bells(); // NATAL
    if (entered("fim")) { sfx.fanfare(); setTimeout(() => confetti(["#e5383b", "#2f6fed", "#f2c14e", "#22d36b", "#ffffff"], 160), 1400); }
  }
  if (cur.phase === "pergunta") tension(S.deadline - api.now(), durations(S).voto);
  prev = cur;
}

function confetti(colors, n) {
  const layer = $("tvfx");
  if (!layer || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < n; i++) {
    const c = document.createElement("i");
    c.className = "confetti";
    c.style.left = Math.random() * 100 + "%";
    c.style.background = colors[i % colors.length];
    c.style.setProperty("--dx", (Math.random() * 30 - 15) + "cqw");
    c.style.setProperty("--r", (Math.random() * 1080 - 540) + "deg");
    c.style.animationDelay = Math.random() * 0.5 + "s";
    c.style.animationDuration = 2.2 + Math.random() * 1.6 + "s";
    layer.appendChild(c);
    setTimeout(() => c.remove(), 4600);
  }
}

let lastHTML = "";
function render() {
  cues();
  const h = hostHTML(S, cards, cats, api.now(), joinUrl());
  if (h !== lastHTML) {
    $("tvin").innerHTML = h; lastHTML = h;
    const qr = $("qr");
    if (qr && window.QRCode) new window.QRCode(qr, { text: joinUrl(), width: 256, height: 256, correctLevel: window.QRCode.CorrectLevel.M });
  }
  $("fast").setAttribute("aria-pressed", String(!!S.fast));
  setNatal(S.mode === "natal", $("tvsnow")); // NATAL
  $("sala").textContent = "Sala " + code;
}

setInterval(() => {
  if (!S) return;
  if (tick(S, api.now(), cards)) publish(); else render();
}, 80);

$("tvin").addEventListener("click", e => {
  const b = e.target.closest("[data-host]");
  if (!b || b.disabled) return;
  const a = { type: b.dataset.host };
  if (b.dataset.id) a.id = isNaN(+b.dataset.id) ? b.dataset.id : +b.dataset.id;
  if (b.dataset.ok) a.ok = b.dataset.ok === "1";
  if (b.dataset.secs) a.secs = +b.dataset.secs;
  if (apply(S, "host", a, api.now(), cards)) publish();
});
const somBtn = $("som");
const paintSom = () => { somBtn.setAttribute("aria-pressed", String(isOn())); somBtn.textContent = isOn() ? "Som ligado" : "Som desligado"; };
somBtn.addEventListener("click", () => { setOn(!isOn()); paintSom(); });
paintSom();
document.addEventListener("pointerdown", unlock);
document.addEventListener("keydown", unlock);
$("fast").addEventListener("click", () => { apply(S, "host", { type: "toggleFast" }, api.now(), cards); publish(); });
$("nova").addEventListener("click", () => openRoom(newCode(), false));
$("full").addEventListener("click", () => {
  const el = document.documentElement;
  (document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen?.())?.catch?.(() => {});
});

await openRoom(mem.get("fz-sala") || newCode(), true);
