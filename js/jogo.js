// Regras do Fascinados. Funções puras sobre o objeto de estado.
// Só o telão (TV) chama apply/tick; os celulares apenas enviam ações e leem o estado.

export const HOST_ONLY = new Set(["start", "kick", "forceTeams", "rounds", "spin", "closeVote", "judge", "end", "reset", "toggleFast"]);
export const TEAM = {
  red: { nome: "Time Vermelho", curto: "Vermelho", cor: "var(--red)" },
  blue: { nome: "Time Azul", curto: "Azul", cor: "var(--blue)" }
};

export function fresh(code, keep = {}) {
  return {
    code,
    phase: "lobby", // lobby → termo → times → mesa → roleta → escolha → pergunta|desafio → resultado → … → fim
    players: {}, scores: { red: 0, blue: 0 }, used: [], deck: [], drawn: null, card: null, votes: {},
    deadline: 0, rouletteUntil: 0, hi: null, lastSwitch: 0, flashUntil: 0, result: null,
    turn: null, rouletteTeam: null,                 // time da vez na próxima roleta (alterna a cada rodada)
    cycle: { red: [], blue: [] }, // quem do time já foi sorteado na volta atual
    lastDrawn: { red: null, blue: null },
    fast: !!keep.fast, lastAcao: keep.lastAcao || ""
  };
}

// O Firebase apaga objetos e listas vazias; isto recoloca os padrões.
export function normalize(s) {
  if (!s) return null;
  const base = fresh(s.code);
  const out = { ...base, ...s };
  out.players = s.players || {};
  out.scores = { red: 0, blue: 0, ...(s.scores || {}) };
  out.used = Array.isArray(s.used) ? s.used : Object.values(s.used || {});
  out.votes = s.votes || {};
  out.deck = Array.isArray(s.deck) ? s.deck : Object.values(s.deck || {});
  const arr = v => Array.isArray(v) ? v : Object.values(v || {});
  out.cycle = { red: arr(s.cycle && s.cycle.red), blue: arr(s.cycle && s.cycle.blue) };
  out.lastDrawn = { red: null, blue: null, ...(s.lastDrawn || {}) };
  if (out.result && out.result.tally && !Array.isArray(out.result.tally)) out.result.tally = Object.values(out.result.tally);
  return out;
}

// Remove undefined (o Firebase recusa) antes de salvar.
export const clean = s => JSON.parse(JSON.stringify(s));

// Ordem das cartas na mesa (embaralhada no início das rodadas).
export const deckOrder = (s, cards) => (s.deck && s.deck.length === cards.length ? s.deck : cards.map(c => c.id)).map(id => cards.find(c => c.id === id));

export const list = s => Object.values(s.players).sort((a, b) => a.joinedAt - b.joinedAt);
export const durations = s => ({ roleta: s.fast ? 3000 : 10000, voto: s.fast ? 15000 : 60000, flash: s.fast ? 1500 : 3000 });

const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/* ===== Sorteio balanceado =====
   1. Os times se alternam: Vermelho, Azul, Vermelho, Azul… (quem começa é sorteado).
   2. Dentro do time, ninguém repete enquanto todos do time não tiverem sido sorteados.
      Quando a volta fecha, começa outra, e quem foi o último nunca abre a nova volta. */
const other = t => t === "red" ? "blue" : "red";
export const teamOf = (s, t) => list(s).filter(p => p.team === t);
export function chooseNext(s) {
  let team = s.turn || (Math.random() < 0.5 ? "red" : "blue");
  if (!teamOf(s, team).length) team = other(team); // time sem ninguém: vai para o outro
  const members = teamOf(s, team);
  if (!members.length) return null;
  const done = new Set(s.cycle[team] || []);
  let pool = members.filter(p => !done.has(p.id));
  if (!pool.length) {
    s.cycle[team] = [];
    pool = members.length > 1 ? members.filter(p => p.id !== s.lastDrawn[team]) : members;
  }
  const pick = pool[Math.floor(Math.random() * pool.length)];
  return { team, id: pick.id };
}
function commitDraw(s, team, id) {
  s.cycle[team] = [...(s.cycle[team] || []).filter(x => x !== id), id];
  s.lastDrawn[team] = id;
  s.turn = other(team);
}

const trimTo = (v, n) => String(v || "").trim().slice(0, n);

function assignTeams(s, now) {
  shuffle(list(s)).forEach((p, i) => { p.team = i % 2 ? "blue" : "red"; p.accepted = true; p.calice = false; });
  s.phase = "times"; s.flashUntil = now + durations(s).flash;
}

function closeVote(s, cards) {
  const card = cards.find(c => c.id === s.card);
  const tally = [0, 0, 0, 0];
  Object.values(s.votes).forEach(i => { if (tally[i] !== undefined) tally[i]++; });
  const max = Math.max(...tally);
  let choice = null;
  if (max > 0) {
    const tied = tally.map((n, i) => n === max ? i : -1).filter(i => i >= 0);
    // Empate: vale o voto de quem foi sorteado; senão, a primeira alternativa empatada.
    choice = tied.includes(s.votes[s.drawn]) ? s.votes[s.drawn] : tied[0];
  }
  award(s, choice === card.correta, choice, tally);
}

function award(s, ok, choice, tally) {
  const team = s.players[s.drawn] ? s.players[s.drawn].team : "red";
  if (ok) s.scores[team] += 10;
  s.result = { ok, team, choice, tally: tally || null };
  s.phase = "resultado";
}

// Aplica uma ação. `from` é o id do jogador ou "host". Devolve true se o estado mudou.
export function apply(s, from, a, now, cards) {
  const p = s.players[from];
  switch (a.type) {
    case "join": {
      const name = trimTo(a.name, 18), desc = trimTo(a.desc, 40);
      if (!name) return false;
      if (p) { p.name = name; p.desc = desc; return true; }
      if (s.phase !== "lobby") return false;
      s.players[from] = { id: from, name, desc, joinedAt: now, accepted: false, calice: false, team: null };
      return true;
    }
    case "kick": if (s.phase !== "lobby" || !s.players[a.id]) return false; delete s.players[a.id]; return true;
    case "start": if (s.phase !== "lobby" || list(s).length < 2) return false; s.phase = "termo"; return true;
    case "refuse": if (s.phase !== "termo" || !p) return false; p.calice = true; return true;
    case "accept":
      if (s.phase !== "termo" || !p) return false;
      p.accepted = true; p.calice = false;
      if (list(s).every(x => x.accepted)) assignTeams(s, now);
      return true;
    case "forceTeams": if (s.phase !== "termo") return false; assignTeams(s, now); return true;
    case "rounds":
      if (s.phase !== "times" || s.flashUntil) return false;
      s.deck = shuffle(cards.map(c => c.id)); // embaralha a mesa a cada partida
      s.turn = Math.random() < 0.5 ? "red" : "blue"; s.cycle = { red: [], blue: [] }; s.lastDrawn = { red: null, blue: null };
      s.phase = "mesa"; return true;
    case "spin":
      if (s.phase !== "mesa" && s.phase !== "resultado") return false;
      if (s.used.length >= cards.length || !list(s).length) return false;
      const next = chooseNext(s);
      if (!next) return false;
      s.phase = "roleta"; s.rouletteUntil = now + durations(s).roleta; s.hi = null; s.lastSwitch = 0; s.card = null; s.result = null;
      s.drawn = next.id; s.rouletteTeam = next.team; // decidido agora; a roleta só faz o suspense
      return true;
    case "pick": {
      if (s.phase !== "escolha" || (from !== "host" && from !== s.drawn)) return false;
      const c = cards.find(x => x.id === a.id);
      if (!c || s.used.includes(c.id)) return false;
      s.used.push(c.id); s.card = c.id; s.votes = {};
      if (c.categoria === "biblica") { s.phase = "pergunta"; s.deadline = now + durations(s).voto; }
      else s.phase = "desafio";
      return true;
    }
    case "vote": {
      if (s.phase !== "pergunta" || !p || !s.players[s.drawn] || p.team !== s.players[s.drawn].team) return false;
      if (![0, 1, 2, 3].includes(a.i)) return false;
      s.votes[from] = a.i;
      if (list(s).filter(x => x.team === p.team).every(x => s.votes[x.id] !== undefined)) closeVote(s, cards);
      return true;
    }
    case "closeVote": if (s.phase !== "pergunta") return false; closeVote(s, cards); return true;
    case "judge": if (s.phase !== "desafio") return false; award(s, !!a.ok, null, null); return true;
    case "end": if (s.phase === "lobby" || s.phase === "termo") return false; s.phase = "fim"; return true;
    case "toggleFast": s.fast = !s.fast; return true;
    case "reset": {
      // Nova partida: mantém quem está na sala, zera times e placar.
      const players = s.players;
      Object.assign(s, fresh(s.code, s));
      Object.values(players).forEach(x => { x.accepted = false; x.calice = false; x.team = null; });
      s.players = players;
      return true;
    }
  }
  return false;
}

// Relógio do telão. Devolve true se o estado mudou (precisa salvar).
export function tick(s, now, cards) {
  if (s.phase === "roleta") {
    // A luz verde passeia só pelos celulares do time da vez e para em quem foi sorteado.
    if (!s.players[s.drawn]) { const n = chooseNext(s); if (!n) { s.phase = "mesa"; return true; } s.drawn = n.id; s.rouletteTeam = n.team; }
    const team = s.rouletteTeam || s.players[s.drawn].team;
    const pool = teamOf(s, team);
    const left = s.rouletteUntil - now;
    if (left <= 0) {
      commitDraw(s, team, s.drawn);
      s.hi = s.drawn; s.phase = "escolha";
      return true;
    }
    const prog = 1 - left / durations(s).roleta;
    const step = 90 + 430 * prog * prog; // começa rápido e vai freando
    if (now - s.lastSwitch > step) {
      const others = pool.length > 1 ? pool.filter(p => p.id !== s.hi) : pool;
      // Nas últimas trocas, garante que a luz pare no sorteado.
      s.hi = left < step * 1.2 ? s.drawn : others[Math.floor(Math.random() * others.length)].id;
      s.lastSwitch = now;
      return true;
    }
  }
  if (s.phase === "pergunta" && now >= s.deadline) { closeVote(s, cards); return true; }
  if (s.phase === "times" && s.flashUntil && now >= s.flashUntil) { s.flashUntil = 0; return true; }
  return false;
}
