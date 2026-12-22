// Telas do Fascinados: o que a TV e cada celular mostram para um dado estado.
import { TEAM, list, deckOrder, deckSize, matchSize, TIME_OPTIONS, CUSTOM, isOnline } from "./jogo.js";

export const DRAMA = "O desafio <em>Fascinados</em> acaba de começar. Esse não é um jogo para covardes, não é uma brincadeira para amadores. Se você não morrer no caminho, você pode sair mais forte ou traumatizado, afinal de contas estamos numa guerra, e em guerras até os vencedores saem feridos. Se você chegar ao final poderá dizer: <em>Senhor, valeu a pena!</em> E aí, topa?";
export const EMOJIS = ["🔥", "🙌", "😂", "❤️", "🙏", "😱", "👑", "🎉"];
export const esc = s => String(s ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
const L = "ABCD";
const secs = ms => Math.max(0, Math.ceil(ms / 1000));
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const timeLabel = s => ({ 90: "1min30", 120: "2 min", 180: "3 min" }[s] || clock(s));
// NATAL: ano dos "planos para o próximo ano" (em janeiro ainda vale o ano que começou)
export const nextYear = () => { const d = new Date(); return d.getMonth() === 0 ? d.getFullYear() : d.getFullYear() + 1; };
const missionText = (S, card) => (S.ch && S.ch.custom) || card.missao;

/* ---------- TV ---------- */
function scoreHTML(S) {
  return `<div class="score"><div class="s r">VERMELHO <b>${S.scores.red}</b></div><span class="vs">×</span><div class="s b"><b>${S.scores.blue}</b> AZUL</div></div>`;
}
function deckHTML(S, cards, cats, clickable) {
  return `<div class="deck">${deckOrder(S, cards).map((c, i) => S.used.includes(c.id)
    ? `<button class="card used" style="--c:${cats[c.categoria].cor}" disabled aria-label="Carta ${i + 1} usada">${i + 1}</button>`
    : `<button class="card ${clickable ? "pick" : ""}" ${clickable ? `data-host="pick" data-id="${c.id}"` : "disabled"} aria-label="Carta ${i + 1}">${i + 1}</button>`).join("")}</div>`;
}
function chosenHTML(p, label) {
  return `<div class="chosen" style="--tc:${TEAM[p.team].cor}"><small>${label} · ${TEAM[p.team].nome}</small><b>${esc(p.name)}</b><span>${esc(p.desc)}</span></div>`;
}
function faceHTML(S, c, cats) {
  const cat = cats[c.categoria];
  return `<div class="face" style="--c:${cat.cor}"><small>${esc(cat.nome)}</small><b>${esc(c.titulo || "Pergunta Bíblica")}</b><span>Carta ${S.used.length} de ${deckSize(S)}</span></div>`;
}

export function hostHTML(S, cards, cats, now, joinUrl) {
  const players = list(S);
  const card = cards.find(c => c.id === S.card);
  const drawn = S.players[S.drawn];
  switch (S.phase) {
    case "lobby": return `<div class="lobby">
      <div class="brand">
        <div class="eyebrow">Igreja Batista Shalon · Jovens${S.mode === "natal" ? " · Edição de Natal" : ""}</div>
        <h1>FASCINADOS</h1>
        <p class="tag">${S.mode === "natal" ? "Uma partida rápida para celebrar o verdadeiro sentido do Natal: Jesus nasceu!" : "Perguntas e missões para levar a juventude mais fundo na intimidade com Jesus."}</p>
        <div class="join"><div class="qr" id="qr" aria-label="QR Code para entrar"></div>
          <div><b>Aponte a câmera ou acesse</b><code>${esc(joinUrl.replace(/^https?:\/\//, ""))}</code><small>Sala <strong>${esc(S.code)}</strong></small></div></div>
      </div>
      <div class="roster">
        <div class="eyebrow">${players.length} na sala</div>
        ${players.length ? `<ul>${players.map(p => `<li class="${isOnline(S, p.id) ? "" : "off"}"><div><b>${esc(p.name)}</b><span>${esc(p.desc)}</span></div><button class="x" data-host="kick" data-id="${esc(p.id)}" aria-label="Remover ${esc(p.name)}">×</button></li>`).join("")}</ul>` : `<p class="empty">Esperando o primeiro corajoso…</p>`}
        <div class="row" style="justify-content:flex-start"><button class="big" data-host="start" ${players.length < 2 ? "disabled" : ""}>Iniciar jogo</button>
          <button class="ghost natal-toggle" data-host="toggleNatal" aria-pressed="${S.mode === "natal"}">${S.mode === "natal" ? "🎄 Modo Natal ligado" : "🎄 Modo Natal"}</button></div>
      </div></div>`;
    case "termo": return `<p class="drama">${DRAMA}</p>
      <div class="row"><div class="acks">${players.map(p => `<span class="ack ${p.accepted ? "ok" : ""}">${p.accepted ? "✓ " : ""}${esc(p.name)}</span>`).join("")}</div>
      <button class="ghost" data-host="forceTeams">Seguir sem esperar</button></div>`;
    case "times":
      if (S.flashUntil) return `<div class="drawing">SORTEANDO OS TIMES…</div>`;
      return `<div class="eyebrow">Times formados</div>
        <div class="teams">${["red", "blue"].map(t => `<div class="team ${t}"><h3>${TEAM[t].nome}</h3>
          ${players.filter(p => p.team === t).map(p => `<div>${esc(p.name)} <span>${esc(p.desc)}</span></div>`).join("")}</div>`).join("")}</div>
        <div class="row"><span class="eyebrow">${matchSize(S)} cartas serão sorteadas para a mesa</span><button class="big" data-host="rounds">Começar rodadas</button></div>`;
    case "mesa": case "roleta": case "escolha": {
      let side;
      const turnTeam = S.phase === "mesa" ? S.turn : S.rouletteTeam;
      const turnTag = turnTeam ? `<div class="turn" style="--tc:${TEAM[turnTeam].cor}">Vez do ${TEAM[turnTeam].nome}</div>` : "";
      if (S.phase === "mesa") side = `${turnTag}<p>${deckSize(S) - S.used.length} cartas restantes. Quando todos estiverem prontos, gire a roleta.</p>
        <button class="big" data-host="spin">Girar roleta</button><button class="ghost" data-host="end">Encerrar partida</button>`;
      else if (S.phase === "roleta") side = `${turnTag}<div class="eyebrow">Quem será?</div><div class="count">${secs(S.rouletteUntil - now)}</div>
        <div class="flick">${S.hi && S.players[S.hi] ? esc(S.players[S.hi].name) : "…"}</div>`;
      else side = `${drawn ? chosenHTML(drawn, "Sorteado") : ""}<p>Escolha uma carta pelo celular ou toque numa carta aqui no telão.</p>`;
      return `<div class="row">${scoreHTML(S)}<span class="eyebrow">Rodada ${Math.min(S.used.length + 1, deckSize(S))} de ${deckSize(S)}</span></div>
        <div class="table">${deckHTML(S, cards, cats, S.phase === "escolha")}<div class="side">${side}</div></div>`;
    }
    case "pergunta": {
      const left = secs(S.deadline - now);
      const voters = players.filter(x => drawn && x.team === drawn.team);
      const n = voters.filter(x => S.votes[x.id] !== undefined).length;
      return `<div class="row">${scoreHTML(S)}<span class="timer ${left <= 10 ? "low" : ""}">${clock(left)}</span></div>
        <div class="reveal">${faceHTML(S, card, cats)}<div>
          <p class="q">${esc(card.pergunta)}</p>
          <div class="opts">${card.alternativas.map((a, i) => `<div class="opt"><i>${L[i]}</i>${esc(a)}</div>`).join("")}</div>
          <div class="row" style="margin-top:2cqw"><span class="eyebrow">${drawn ? TEAM[drawn.team].nome : ""} votando · ${n} de ${voters.length}</span><button class="ghost" data-host="closeVote">Encerrar votação</button></div>
        </div></div>`;
    }
    case "desafio": {
      const team = drawn ? TEAM[drawn.team] : null, rival = drawn ? TEAM[drawn.team === "red" ? "blue" : "red"] : null;
      const judge = `<div class="judge"><button class="big ok" data-host="judge" data-ok="1">Missão cumprida (+10)</button><button class="big no" data-host="judge" data-ok="0">Arregou / Não cumpriu</button></div>`;
      const head = `<div class="eyebrow" style="margin-bottom:1cqw">Missão para ${esc(drawn?.name)} · ${team ? team.nome : ""}</div>`;
      let body;
      if (!S.ch) body = `${head}<p class="mission">${esc(card.missao)}</p>${judge}`;
      else if (S.ch.stage === "rival") body = `${head}<p class="mission">${esc(card.missao)}</p>
        <div class="waiting" style="--tc:${rival ? rival.cor : "var(--gold)"}"><b>${rival ? rival.nome : "Time rival"} está decidindo pelo celular</b>
          <span>${CUSTOM.has(card.categoria) ? "Eles escolhem o tempo e podem criar um desafio diferente." : "Eles escolhem quanto tempo a missão vai ter."} O tempo escolhido volta para eles no próximo desafio com tempo.</span></div>
        <div class="row" style="justify-content:flex-start"><span class="eyebrow">Escolher pelo time:</span>${TIME_OPTIONS.map(t => `<button class="ghost" data-host="chTime" data-secs="${t}">${timeLabel(t)}</button>`).join("")}</div>`;
      else {
        const left = secs(S.ch.endsAt - now);
        body = `${head}${S.ch.custom ? `<div class="eyebrow custom-tag">Desafio criado por ${esc(S.ch.by)} · ${rival ? rival.nome : ""}</div>` : ""}
          <p class="mission">${esc(missionText(S, card))}</p>
          <div class="row" style="justify-content:flex-start;margin-bottom:1.6cqw">
            <span class="chtimer ${S.ch.over ? "over" : left <= 10 ? "low" : ""}">${S.ch.over ? "TEMPO ESGOTADO" : clock(left)}</span>
            <span class="eyebrow">${S.ch.harvest ? `Colheita: ${timeLabel(S.ch.secs)}, o tempo que o ${esc(S.ch.by)} escolheu para o rival` : `${timeLabel(S.ch.secs)} escolhido por ${esc(S.ch.by)}`}</span>
            ${S.ch.custom ? `<button class="ghost" data-host="chUseCard">Usar o desafio da carta</button>` : ""}</div>${judge}`;
      }
      return `<div class="row">${scoreHTML(S)}</div><div class="reveal">${faceHTML(S, card, cats)}<div>${body}</div></div>`;
    }
    case "surpresa": { // NATAL
      const p = S.players[S.surpriseWho];
      return `<div class="verdict surprise">
        <div class="eyebrow">🎁 Momento surpresa</div>
        <h1>${esc(p?.name)}</h1>
        <p class="big-q">Conte para todos: quais são os seus planos para ${nextYear()}?</p>
        <button class="big" data-host="surpriseDone">Continuar o jogo</button></div>`;
    }
    case "resultado": {
      const r = S.result, last = S.used.length >= deckSize(S);
      let body = "";
      if (card && card.categoria === "biblica") body = `<div class="opts" style="width:min(100%,70cqw)">${card.alternativas.map((a, i) =>
        `<div class="opt ${i === card.correta ? "right" : ""} ${i === r.choice ? "picked" : ""}"><i>${L[i]}</i>${esc(a)}<span class="n">${r.tally ? r.tally[i] + (r.tally[i] === 1 ? " voto" : " votos") : ""}</span></div>`).join("")}</div>
        <p>${esc(card.referencia)}${r.choice === null ? " · ninguém votou a tempo" : ""}</p>`;
      return `<div class="row">${scoreHTML(S)}</div><div class="verdict">
        <h1 style="color:${r.ok ? TEAM[r.team].cor : "var(--muted)"}">${r.ok ? "+10 " + TEAM[r.team].curto.toUpperCase() : "0 PONTOS"}</h1>
        ${body}
        <div class="judge">${last ? `<button class="big" data-host="end">Ver resultado final</button>` : `<button class="big" data-host="spin">Próxima rodada</button><button class="ghost" data-host="end">Encerrar partida</button>`}</div>
      </div>`;
    }
    case "fim": {
      const { red, blue } = S.scores, w = red === blue ? null : red > blue ? "red" : "blue";
      return `<div class="verdict">
        <div class="eyebrow">Fim da jornada</div>
        <h1 style="color:${w ? TEAM[w].cor : "var(--gold)"}">${w ? TEAM[w].nome.toUpperCase() + " VENCE" : "EMPATE"}</h1>
        ${scoreHTML(S)}
        <p>${S.mode === "natal" ? "Feliz Natal! Jesus é o motivo." : "Senhor, valeu a pena!"}</p>
        <button class="big" data-host="reset">Nova partida na mesma sala</button></div>`;
    }
  }
  return "";
}

/* ---------- Celular ---------- */
export function joinForm(saved = {}) {
  return { cls: "", html: `<h4>FASCINADOS</h4><p class="muted">Igreja Batista Shalon · Jovens</p>
    <form class="form" data-form="join">
      <label for="nome">Seu nome</label><input id="nome" name="nome" maxlength="18" required autocomplete="given-name" value="${esc(saved.name)}">
      <label for="desc">Seu personagem em uma frase</label><input id="desc" name="desc" maxlength="40" placeholder="Ex.: Atrasado, mas ungido" value="${esc(saved.desc)}">
      <button class="pbtn" type="submit">Entrar na sala</button>
    </form>` };
}

export function phoneView(S, me, cards, now) {
  const p = S.players[me];
  if (!p) {
    if (S.phase === "lobby") return null; // mostra o formulário de entrada
    return { cls: "dim", html: `<div class="center"><h4>Partida em andamento</h4><p class="muted">Espere a próxima partida para entrar.</p></div>` };
  }
  const teamCls = p.team ? "t-" + p.team : "";
  const drawn = S.players[S.drawn];
  const card = cards.find(c => c.id === S.card);
  switch (S.phase) {
    case "lobby": return { cls: "", html: `<h4>${esc(p.name)}</h4><p class="muted">${esc(p.desc)}</p><p>Você está na sala. Mande um emoji pro telão:</p>
      <div class="emojis">${EMOJIS.map(e => `<button data-p="emoji" data-e="${e}" aria-label="Enviar ${e}">${e}</button>`).join("")}</div>
      <button class="pbtn alt" data-p="edit">Editar nome</button>` };
    case "termo":
      if (p.accepted) return { cls: "", html: `<div class="center"><h4>Eis-me aqui!</h4><p class="muted">Esperando os outros aceitarem…</p></div>` };
      return { cls: "", html: `<h4>E aí, topa?</h4><p class="muted">Leia o telão.</p>
        <div class="stack"><button class="pbtn" data-p="accept">Eis-me aqui</button><button class="pbtn alt" data-p="refuse">Afasta de mim esse cálice</button></div>
        ${p.calice ? `<div class="modal" role="alertdialog" aria-label="Aviso"><div class="big-emoji" style="margin:0">🍷</div><p>Amigue, Jesus bebeu do cálice, você vai beber também.</p><button class="pbtn" data-p="accept">Eis-me aqui</button></div>` : ""}` };
    case "times":
      if (S.flashUntil) return { cls: "flash", html: `<div class="center"><h4>Sorteando…</h4></div>` };
      return { cls: teamCls, html: `<div class="center"><p>Você é do</p><h4 class="huge">${TEAM[p.team].nome.toUpperCase()}</h4></div>` };
    case "mesa": return { cls: teamCls, html: `<div class="center"><h4>${TEAM[p.team].nome}</h4><p class="muted">${S.turn === p.team ? "Próxima vez é do seu time. A roleta pode parar em você!" : "Próxima vez é do outro time."}</p></div>` };
    case "roleta": return { cls: S.hi === me ? "lit" : "dim", html: `<div class="center"><h4 class="huge">${S.hi === me ? "🫵" : ""}</h4></div>` };
    case "escolha":
      if (me === S.drawn) return { cls: "lit", html: `<h4>É VOCÊ!</h4><p>Escolha uma carta:</p>
        <div class="minideck">${deckOrder(S, cards).map((c, i) => S.used.includes(c.id) ? "" : `<button data-p="pick" data-id="${c.id}" aria-label="Carta ${i + 1}">${i + 1}</button>`).join("")}</div>` };
      return { cls: teamCls, html: `<div class="center"><h4>${esc(drawn?.name)}</h4><p class="muted">está escolhendo a carta…</p></div>` };
    case "pergunta": {
      const left = Math.max(0, Math.ceil((S.deadline - now) / 1000));
      if (!drawn || p.team !== drawn.team) return { cls: teamCls, html: `<div class="center"><h4>Vez do ${drawn ? TEAM[drawn.team].nome : ""}</h4><p class="muted">Torça em silêncio 🤐 · ${left}s</p></div>` };
      const mine = S.votes[me];
      return { cls: teamCls, html: `<div class="ptimer">${left}s</div><p class="pq">${esc(card.pergunta)}</p>
        <div class="stack">${card.alternativas.map((a, i) => `<button class="pbtn vote ${mine === i ? "on" : ""}" data-p="vote" data-i="${i}">${L[i]}) ${esc(a)}</button>`).join("")}</div>
        <p class="muted" style="text-align:center">${mine === undefined ? "Vote com seu time" : "Voto registrado. Pode trocar até o fim."}</p>` };
    }
    case "desafio": {
      const rivalTeam = drawn ? (drawn.team === "red" ? "blue" : "red") : null;
      if (S.ch && S.ch.stage === "rival") {
        if (p.team === rivalTeam) return { cls: teamCls, html: `<h4>Vocês decidem!</h4>
          <p>Quanto tempo ${esc(drawn?.name)} terá para cumprir esta missão?</p><p class="pq">${esc(card.missao)}</p>
          ${CUSTOM.has(card.categoria) ? `<label for="custom">Ou crie outro desafio (opcional)</label><textarea id="custom" maxlength="160" rows="3" placeholder="Escreva um desafio Low Profile para o outro time"></textarea>` : ""}
          <div class="times">${TIME_OPTIONS.map(t => `<button class="pbtn" data-p="chTime" data-secs="${t}">${timeLabel(t)}</button>`).join("")}</div>
          <p class="muted" style="text-align:center">Vale a primeira escolha do time. Atenção: o tempo que vocês escolherem volta para vocês no próximo desafio com tempo!</p>` };
        if (me === S.drawn) return { cls: "lit", html: `<h4>Sua missão</h4><p class="pq">${esc(card.missao)}</p><p style="margin-top:auto">O time rival está escolhendo o seu tempo…</p>` };
        return { cls: teamCls, html: `<div class="center"><h4>${esc(drawn?.name)} em missão</h4><p class="muted">O time rival está escolhendo o tempo…</p></div>` };
      }
      const timer = S.ch && S.ch.stage === "run" ? `<div class="ptimer">${S.ch.over ? "Tempo esgotado" : clock(secs(S.ch.endsAt - now))}</div>` : "";
      if (me === S.drawn) return { cls: "lit", html: `${timer}<h4>Sua missão</h4>${S.ch && S.ch.harvest ? `<p><b>O que se planta se colhe:</b> seu time escolheu ${timeLabel(S.ch.secs)} para o rival, e agora esse é o seu tempo.</p>` : ""}${S.ch && S.ch.custom ? `<p><b>Desafio criado pelo time rival:</b></p>` : ""}<p class="pq">${esc(missionText(S, card))}</p><p style="margin-top:auto">O líder valida no telão.</p>` };
      return { cls: teamCls, html: `${timer}<div class="center"><h4>${esc(drawn?.name)} em missão</h4><p class="muted">${esc(S.ch && S.ch.custom ? missionText(S, card) : card.titulo)}</p></div>` };
    }
    case "surpresa": // NATAL
      if (me === S.surpriseWho) return { cls: "gold", html: `<div class="center"><div class="big-emoji">🎁</div><h4>Momento surpresa!</h4><p class="pq">Conte para todos quais são os seus planos para ${nextYear()}.</p></div>` };
      return { cls: teamCls, html: `<div class="center"><div class="big-emoji">🎁</div><h4>Momento surpresa</h4><p class="muted">${esc(S.players[S.surpriseWho]?.name)} vai contar os planos para ${nextYear()}.</p></div>` };
    case "resultado": {
      const r = S.result, mine = p.team === r.team;
      return { cls: teamCls, html: `<div class="center"><div class="big-emoji">${r.ok ? (mine ? "🎉" : "😤") : "😬"}</div>
        <h4>${r.ok ? "+10 " + TEAM[r.team].curto : "0 pontos"}</h4></div>` };
    }
    case "fim": {
      const { red, blue } = S.scores, w = red === blue ? null : red > blue ? "red" : "blue";
      return { cls: teamCls, html: `<div class="center"><div class="big-emoji">${!w ? "🤝" : w === p.team ? "👑" : "💪"}</div><h4>${!w ? "Empate!" : w === p.team ? "Vitória!" : "Valeu a pena!"}</h4><p class="muted">Vermelho ${red} × ${blue} Azul</p></div>` };
    }
  }
  return { cls: "", html: "" };
}
