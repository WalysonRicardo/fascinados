// Celular do jogador: lê o estado da sala e envia ações. Não decide nada sozinho.
import { connect } from "./net.js";
import { normalize } from "./jogo.js";
import { phoneView, joinForm, esc } from "./view.js";
import { floatEmoji, loadCards } from "./comum.js";
import { setNatal } from "./natal.js"; // NATAL

const $ = id => document.getElementById(id);
const scr = $("screen");
const mem = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

const params = new URLSearchParams(location.search);
let code = (params.get("sala") || "").replace(/\D/g, "").slice(0, 4);

function show(v) {
  const cls = "screen full " + (v.cls || "");
  if (scr.className !== cls) scr.className = cls;
  if (scr.dataset.html !== v.html) { scr.innerHTML = v.html; scr.dataset.html = v.html; }
}

if (!code) {
  show({ cls: "", html: `<h4>FASCINADOS</h4><p class="muted">Digite o número da sala que aparece no telão.</p>
    <form class="form" data-form="sala"><label for="sala">Sala</label><input id="sala" name="sala" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" required>
    <button class="pbtn" type="submit">Continuar</button></form>` });
  scr.addEventListener("submit", e => {
    e.preventDefault();
    const v = new FormData(e.target).get("sala");
    location.search = "?sala=" + encodeURIComponent(String(v).replace(/\D/g, ""));
  });
} else {
  start();
}

async function start() {
  show({ cls: "", html: `<div class="center"><h4>Conectando…</h4></div>` });
  const [{ cards }, api] = await Promise.all([loadCards(), connect()]);
  const me = api.uid;
  let S = null, editing = false;

  const render = () => {
    if (!S) return show({ cls: "dim", html: `<div class="center"><h4>Sala ${esc(code)} não encontrada</h4><p class="muted">Confira o número no telão.</p><a class="pbtn" href="jogar.html">Digitar outra sala</a></div>` });
    const v = editing && S.phase === "lobby" ? null : phoneView(S, me, cards, api.now());
    show(v || joinForm(S.players[me] || mem.get("fz-perfil") || {}));
  };

  let was = {};
  const buzz = pattern => { try { navigator.vibrate?.(pattern); } catch {} };
  api.onState(code, st => {
    S = normalize(st);
    // Vibra quando o celular é sorteado e quando o time é revelado (Android; o iPhone não vibra pela web)
    if (S && S.players[me]) {
      if (S.phase === "escolha" && S.drawn === me && was.phase !== "escolha") buzz([200, 80, 200, 80, 400]);
      if (S.phase === "roleta" && S.hi === me && was.hi !== me) buzz(25);
      if (S.phase === "times" && !S.flashUntil && was.flash) buzz(300);
      was = { phase: S.phase, hi: S.hi, flash: !!S.flashUntil };
    }
    if (S && S.players[me] && editing && S.phase !== "lobby") editing = false;
    if (S && S.players[me] && S.phase === "surpresa" && S.surpriseWho === me && was.surp !== me) buzz([300, 100, 300]);
    was.surp = S && S.surpriseWho;
    setNatal(!!S && S.mode === "natal", $("snow")); // NATAL
    render();
  });
  api.onEmoji(code, e => floatEmoji($("fx"), e, "30px"));
  setInterval(() => { if (S && (S.phase === "pergunta" || (S.phase === "desafio" && S.ch && S.ch.stage === "run"))) render(); }, 250);
  api.presence(code);

  const send = a => api.send(code, a);
  scr.addEventListener("submit", e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const perfil = { name: String(f.get("nome") || "").trim(), desc: String(f.get("desc") || "").trim() };
    if (!perfil.name) return;
    mem.set("fz-perfil", perfil);
    editing = false;
    send({ type: "join", ...perfil });
    show({ cls: "", html: `<div class="center"><h4>Entrando…</h4></div>` });
  });
  scr.addEventListener("click", e => {
    const b = e.target.closest("[data-p]");
    if (!b) return;
    const t = b.dataset.p;
    if (t === "emoji") return api.emoji(code, b.dataset.e);
    if (t === "edit") { editing = true; return render(); }
    if (t === "pick") return send({ type: "pick", id: +b.dataset.id });
    if (t === "vote") return send({ type: "vote", i: +b.dataset.i });
    if (t === "chTime") {
      const custom = ($("custom") && $("custom").value) || "";
      scr.querySelectorAll("[data-p=chTime]").forEach(x => x.disabled = true);
      return send({ type: "chTime", secs: +b.dataset.secs, custom });
    }
    send({ type: t });
  });

  // Mantém a tela acesa durante o jogo, quando o aparelho permite.
  try { await navigator.wakeLock?.request("screen"); } catch {}
}
