// Efeitos sonoros do telão, sintetizados com Web Audio (nenhum arquivo de áudio).
// O navegador só libera som depois de um clique; o primeiro clique na TV destrava.

let ctx = null, master = null, enabled = true;
try { enabled = localStorage.getItem("fz-som") !== "0"; } catch {}

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
  }
  return ctx;
}
export function unlock() { const c = ac(); if (c && c.state === "suspended") c.resume(); }
export function isOn() { return enabled; }
export function setOn(v) { enabled = v; try { localStorage.setItem("fz-som", v ? "1" : "0"); } catch {} if (v) unlock(); }
const ready = () => enabled && ac() && ctx.state === "running";

function tone(freq, dur, { type = "sine", vol = 0.3, at = 0, to = null, attack = 0.005 } = {}) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
let noiseBuf = null;
function noise(dur, { vol = 0.3, at = 0, filter = "bandpass", freq = 1200, to = null, q = 1 } = {}) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuf; f.type = filter; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(master); src.start(t); src.stop(t + dur + 0.05);
}
const note = n => 440 * Math.pow(2, (n - 69) / 12); // número MIDI → Hz

export const sfx = {
  // Emoji chegando no lobby
  pop() { if (!ready()) return; tone(note(84 + Math.floor(Math.random() * 5)), 0.12, { type: "sine", vol: 0.12, to: note(91) }); },
  // Texto do termo de compromisso: acorde grave e sombrio
  drama() { if (!ready()) return; [38, 45, 50].forEach((n, i) => tone(note(n), 3.2, { type: "sawtooth", vol: 0.07, attack: 0.8, at: i * 0.05 })); noise(2.5, { vol: 0.05, filter: "lowpass", freq: 300 }); },
  // Alguém aceitou "Eis-me aqui"
  amen() { if (!ready()) return; tone(note(76), 0.25, { type: "triangle", vol: 0.15 }); tone(note(81), 0.35, { type: "triangle", vol: 0.15, at: 0.08 }); },
  // Alguém clicou "Afasta de mim esse cálice"
  calice() { if (!ready()) return; tone(note(58), 0.5, { type: "square", vol: 0.08, to: note(46) }); },
  // Sorteio dos times: rufar de tambor + prato
  drumroll(ms) {
    if (!ready()) return;
    const n = Math.floor(ms / 55);
    for (let i = 0; i < n; i++) noise(0.06, { vol: 0.06 + 0.12 * (i / n), at: i * 0.055, freq: 180, q: 0.7 });
    this.crash(ms / 1000);
  },
  crash(at = 0) { if (!ready()) return; noise(1.6, { vol: 0.35, at, filter: "highpass", freq: 5000 }); tone(note(45), 0.6, { type: "sine", vol: 0.3, at, to: note(33) }); },
  // Roleta: um clique a cada troca de celular; agudo vai baixando conforme freia
  tick(prog = 0) { if (!ready()) return; tone(1500 - 700 * prog, 0.035, { type: "square", vol: 0.09 }); },
  // Roleta parou: sino
  ding() { if (!ready()) return; [88, 95, 100].forEach((n, i) => tone(note(n), 1.6, { type: "sine", vol: 0.16, at: i * 0.015 })); },
  // Carta revelada: sopro + acorde
  reveal() { if (!ready()) return; noise(0.45, { vol: 0.25, freq: 400, to: 4000, q: 0.8 }); [72, 76, 79].forEach(n => tone(note(n), 0.7, { type: "triangle", vol: 0.1, at: 0.25 })); },
  // Batida do coração na pergunta (forte = segundos finais)
  beat(strong) { if (!ready()) return; tone(note(31), 0.18, { type: "sine", vol: strong ? 0.55 : 0.4, to: note(26) }); tone(note(31), 0.15, { type: "sine", vol: strong ? 0.35 : 0.22, at: 0.16, to: note(26) }); },
  beep(last) { if (!ready()) return; tone(last ? note(84) : note(79), last ? 0.5 : 0.12, { type: "square", vol: 0.1 }); },
  // Voto chegou
  blip() { if (!ready()) return; tone(note(91), 0.06, { type: "sine", vol: 0.08 }); },
  // +10
  win() { if (!ready()) return; [72, 76, 79, 84].forEach((n, i) => tone(note(n), i === 3 ? 0.8 : 0.18, { type: "triangle", vol: 0.22, at: i * 0.1 })); tone(note(48), 0.9, { type: "sawtooth", vol: 0.06, at: 0.3 }); },
  // 0 pontos / arregou: "uóóó"
  lose() { if (!ready()) return; [[67, 66], [66, 65], [65, 64], [64, 58]].forEach(([a, b], i) => tone(note(a), i === 3 ? 0.9 : 0.32, { type: "sawtooth", vol: 0.09, at: i * 0.34, to: note(b) })); },
  // NATAL: sinos (trecho de Jingle Bells, domínio público)
  bells() {
    if (!ready()) return;
    const m = [[76, 0], [76, .18], [76, .36], [76, .72], [76, .9], [76, 1.08], [76, 1.44], [79, 1.62], [72, 1.8], [74, 2.04], [76, 2.28]];
    m.forEach(([n, t], i) => { tone(note(n + 12), i === m.length - 1 ? 1.2 : 0.4, { type: "sine", vol: 0.12, at: t }); tone(note(n + 24), 0.25, { type: "triangle", vol: 0.04, at: t }); });
  },
  // Fim de jogo
  fanfare() {
    if (!ready()) return;
    const seq = [[67, 0], [67, .15], [67, .3], [72, .45], [76, .9], [79, 1.2], [84, 1.5]];
    seq.forEach(([n, t], i) => tone(note(n), i === seq.length - 1 ? 1.8 : 0.22, { type: "square", vol: 0.09, at: t }));
    [48, 55, 60].forEach(n => tone(note(n), 2.2, { type: "sawtooth", vol: 0.05, at: 1.5, attack: 0.05 }));
    this.crash(1.5);
  }
};

// Trilha de tensão dos 60 s: batidas de coração que aceleram + bipes nos 5 segundos finais.
let nextBeat = 0, lastBeep = -1;
export function tension(leftMs, totalMs) {
  if (!ready()) return;
  const now = performance.now();
  const prog = 1 - leftMs / totalMs;
  const finalStretch = leftMs <= 10000;
  const interval = finalStretch ? 430 : 1050 - 450 * prog; // 57 bpm → ~100 bpm → 140 bpm
  if (now >= nextBeat) { sfx.beat(finalStretch); nextBeat = now + interval; }
  const s = Math.ceil(leftMs / 1000);
  if (s <= 5 && s !== lastBeep && s >= 0) { lastBeep = s; sfx.beep(s === 0); }
}
export function resetTension() { nextBeat = 0; lastBeep = -1; }
