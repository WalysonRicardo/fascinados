// Regras do Fascinados. Funções puras sobre o objeto de estado.
// Só o telão (TV) chama apply/tick; os celulares apenas enviam ações e leem o estado.
// Trechos marcados com NATAL pertencem à expansão de Natal e podem ser apagados junto com ela.

export const HOST_ONLY = new Set(["start", "kick", "forceTeams", "rounds", "spin", "closeVote", "judge", "end", "reset",
  "toggleFast", "toggleNatal", "chUseCard", "surpriseDone"]);
export const TEAM = {
  red: { nome: "Time Vermelho", curto: "Vermelho", cor: "var(--red)" },
  blue: { nome: "Time Azul", curto: "Azul", cor: "var(--blue)" }
};

// Quantas cartas de cada categoria entram em cada partida.
export const MODES = {
  normal: { cartas: { biblica: 12, jesus_crazy: 6, faustao: 6, low_profile: 6, influencer: 6 }, roleta: 10000 },
  natal: { cartas: { biblica: 4, jesus_crazy: 2, faustao: 2, low_profile: 2, influencer: 2 }, roleta: 6000 } // NATAL: partida curta
};
const modeOf = s => MODES[s.mode] ? s.mode : "normal";
export const matchSize = s => Object.values(MODES[modeOf(s)].cartas).reduce((a, b) => a + b, 0);
export const deckSize = s => (s.deck && s.deck.length) || matchSize(s);

// Desafios em que o time rival escolhe o tempo; em CUSTOM ele também pode criar outro desafio.
export const TIMED = new Set(["jesus_crazy", "low_profile"]);
export const CUSTOM = new Set(["low_profile"]);
export const TIME_OPTIONS = [90, 120, 180];

export function fresh(code, keep = {}) {
  return {
    code,
    mode: keep.mode === "natal" ? "natal" : "normal",
    phase: "lobby", // lobby → termo → times → mesa → [surpresa] → roleta → escolha → pergunta|desafio → resultado → … → fim
    players: {}, scores: { red: 0, blue: 0 }, used: [], deck: [], drawn: null, card: null, votes: {},
    deadline: 0, rouletteUntil: 0, hi: null, lastSwitch: 0, flashUntil: 0, result: null,
    turn: null, rouletteTeam: null,  // time da vez na próxima roleta (alterna a cada rodada)
    cycle: { red: [], blue: [] },    // quem do time já foi sorteado na volta atual
    lastDrawn: { red: null, blue: null },
    owed: { red: 0, blue: 0 },       // "o que se planta se colhe": tempo que cada time escolheu para o rival e vai receber de volta
    ch: null,                        // desafio cronometrado: { stage: "rival"|"run", secs, custom, by, endsAt, over }
    surprise: { next: 0, done: [] }, surpriseWho: null, // NATAL: momento surpresa
    online: keep.online || {},
    fast: !!keep.fast, lastAcao: keep.lastAcao || ""
  };
}

// O Firebase apaga objetos e listas vazias; isto recoloca os padrões.
const arr = v => Array.isArray(v) ? v : Object.values(v || {});
export function normalize(s) {
  if (!s) return null;
  const out = { ...fresh(s.code, s), ...s };
  out.players = s.players || {};
  out.scores = { red: 0, blue: 0, ...(s.scores || {}) };
  out.used = arr(s.used);
  out.votes = s.votes || {};
  out.deck = arr(s.deck);
  out.cycle = { red: arr(s.cycle && s.cycle.red), blue: arr(s.cycle && s.cycle.blue) };
  out.lastDrawn = { red: null, blue: null, ...(s.lastDrawn || {}) };
  out.surprise = { next: 0, ...(s.surprise || {}), done: arr(s.surprise && s.surprise.done) };
  out.online = s.online || {};
  out.ch = s.ch || null;
  out.owed = { red: 0, blue: 0, ...(s.owed || {}) };
  if (out.result && out.result.tally && !Array.isArray(out.result.tally)) out.result.tally = Object.values(out.result.tally);
  return out;
}

// Remove undefined (o Firebase recusa) antes de salvar.
export const clean = s => JSON.parse(JSON.stringify(s));

// Cartas sorteadas para esta partida, na ordem da mesa.
export const deckOrder = (s, cards) => s.deck.map(id => cards.find(c => c.id === id)).filter(Boolean);

export const list = s => Object.values(s.players).sort((a, b) => a.joinedAt - b.joinedAt);
export const durations = s => ({
  roleta: s.fast ? 3000 : MODES[modeOf(s)].roleta,
  voto: s.fast ? 15000 : 45000,
  flash: s.fast ? 1500 : 3000
});
export const isOnline = (s, id) => !s.online || !Object.keys(s.online).length || !!s.online[id];

const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rand = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const trimTo = (v, n) => String(v || "").replace(/\s+/g, " ").trim().slice(0, n);

// Monta a mesa da partida: sorteia do banco a quantidade certa de cada categoria.
function buildDeck(s, cards) {
  const m = modeOf(s);
  const pool = cards.filter(c => (c.modo || "normal") === m);
  const picked = [];
  for (const [cat, n] of Object.entries(MODES[m].cartas)) picked.push(...shuffle(pool.filter(c => c.categoria === cat)).slice(0, n));
  return shuffle(picked).map(c => c.id);
}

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

function assignTeams(s, now) {
  shuffle(list(s)).forEach((p, i) => { p.team = i % 2 ? "blue" : "red"; p.accepted = true; p.calice = false; });
  s.phase = "times"; s.flashUntil = now + durations(s).flash;
}

function startRoulette(s, now) {
  const next = chooseNext(s);
  if (!next) return false;
  s.phase = "roleta"; s.rouletteUntil = now + durations(s).roleta; s.hi = null; s.lastSwitch = 0;
  s.card = null; s.result = null; s.ch = null; s.surpriseWho = null;
  s.drawn = next.id; s.rouletteTeam = next.team; // decidido agora; a roleta só faz o suspense
  return true;
}

// NATAL: momento surpresa a cada 2 a 4 cartas, com alguém que está online e ainda não falou.
function trySurprise(s) {
  if (s.mode !== "natal" || !s.surprise.next || s.used.length < s.surprise.next) return false;
  const all = list(s).filter(p => isOnline(s, p.id));
  if (!all.length) return false;
  let pool = all.filter(p => !s.surprise.done.includes(p.id));
  if (!pool.length) { s.surprise.done = []; pool = all; }
  const who = pool[Math.floor(Math.random() * pool.length)];
  s.surprise.done.push(who.id);
  s.surprise.next = s.used.length + rand(2, 4);
  s.surpriseWho = who.id; s.phase = "surpresa"; s.result = null;
  return true;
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
      s.online[from] = true;
      if (p) { p.name = name; p.desc = desc; return true; }
      if (s.phase !== "lobby") return false;
      s.players[from] = { id: from, name, desc, joinedAt: now, accepted: false, calice: false, team: null };
      return true;
    }
    case "online": if (s.online[from]) return false; s.online[from] = true; return true;
    case "offline": if (!s.online[from]) return false; delete s.online[from]; return true;
    case "kick": if (s.phase !== "lobby" || !s.players[a.id]) return false; delete s.players[a.id]; return true;
    case "toggleNatal": if (s.phase !== "lobby") return false; s.mode = s.mode === "natal" ? "normal" : "natal"; return true; // NATAL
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
      s.deck = buildDeck(s, cards); s.used = [];
      s.turn = Math.random() < 0.5 ? "red" : "blue"; s.cycle = { red: [], blue: [] }; s.lastDrawn = { red: null, blue: null };
      s.surprise = { next: s.mode === "natal" ? rand(2, 4) : 0, done: [] };
      s.owed = { red: 0, blue: 0 };
      s.phase = "mesa"; return true;
    case "spin":
      if (s.phase !== "mesa" && s.phase !== "resultado") return false;
      if (s.used.length >= deckSize(s) || !list(s).length) return false;
      if (trySurprise(s)) return true;
      return startRoulette(s, now);
    case "surpriseDone": if (s.phase !== "surpresa") return false; return startRoulette(s, now); // NATAL
    case "pick": {
      if (s.phase !== "escolha" || (from !== "host" && from !== s.drawn)) return false;
      const c = cards.find(x => x.id === a.id);
      if (!c || !s.deck.includes(c.id) || s.used.includes(c.id)) return false;
      s.used.push(c.id); s.card = c.id; s.votes = {}; s.ch = null;
      if (c.categoria === "biblica") { s.phase = "pergunta"; s.deadline = now + durations(s).voto; }
      else {
        s.phase = "desafio";
        if (TIMED.has(c.categoria)) {
          const team = s.players[s.drawn] && s.players[s.drawn].team;
          if (team && s.owed[team]) {
            // Colheita: o time recebe o tempo que ele mesmo escolheu para o rival. Depois volta ao normal.
            const secs = s.owed[team];
            s.owed[team] = 0;
            s.ch = { stage: "run", secs, custom: "", by: TEAM[team].nome, harvest: true, endsAt: now + secs * 1000 / (s.fast ? 6 : 1), over: false };
          } else s.ch = { stage: "rival", secs: 0, custom: "", by: "", endsAt: 0, over: false };
        }
      }
      return true;
    }
    case "chTime": {
      // Time rival (ou o líder) escolhe o tempo e, no Low Profile, pode trocar o desafio.
      if (s.phase !== "desafio" || !s.ch || s.ch.stage !== "rival") return false;
      const drawnTeam = s.players[s.drawn] && s.players[s.drawn].team;
      if (from !== "host" && (!p || !p.team || p.team === drawnTeam)) return false;
      const secs = +a.secs;
      if (!TIME_OPTIONS.includes(secs)) return false;
      const card = cards.find(c => c.id === s.card);
      s.ch.secs = secs;
      s.ch.custom = card && CUSTOM.has(card.categoria) ? trimTo(a.custom, 160) : "";
      s.ch.by = from === "host" ? "Líder" : p.name;
      s.ch.stage = "run";
      if (drawnTeam) s.owed[other(drawnTeam)] = secs; // o tempo escolhido volta para quem escolheu
      s.ch.endsAt = now + secs * 1000 / (s.fast ? 6 : 1);
      return true;
    }
    case "chUseCard": if (!s.ch || !s.ch.custom) return false; s.ch.custom = ""; return true;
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
      // Nova partida: mantém quem está na sala e o modo (normal ou Natal), zera times e placar.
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
      s.hi = left < step * 1.2 ? s.drawn : others[Math.floor(Math.random() * others.length)].id;
      s.lastSwitch = now;
      return true;
    }
  }
  if (s.phase === "pergunta" && now >= s.deadline) { closeVote(s, cards); return true; }
  if (s.phase === "desafio" && s.ch && s.ch.stage === "run" && !s.ch.over && now >= s.ch.endsAt) { s.ch.over = true; return true; }
  if (s.phase === "times" && s.flashUntil && now >= s.flashUntil) { s.flashUntil = 0; return true; }
  return false;
}
