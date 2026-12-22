// Comunicação em tempo real.
// Com o firebase-config.js preenchido, usa o Firebase Realtime Database.
// Sem ele, entra no "modo local": abas do mesmo navegador conversam entre si (bom para testar).
import { FIREBASE_CONFIG } from "./firebase-config.js";

const SDK = "https://www.gstatic.com/firebasejs/10.12.2";
export const MODO = FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey && !FIREBASE_CONFIG.apiKey.startsWith("COLE") ? "firebase" : "local";

export async function connect() {
  return MODO === "firebase" ? connectFirebase() : connectLocal();
}

async function connectFirebase() {
  const [{ initializeApp }, auth, db] = await Promise.all([
    import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`), import(`${SDK}/firebase-database.js`)
  ]);
  const app = initializeApp(FIREBASE_CONFIG);
  const a = auth.getAuth(app);
  const cred = await auth.signInAnonymously(a); // cada aparelho ganha um id anônimo; nenhum dado pessoal é coletado
  const uid = cred.user.uid;
  const d = db.getDatabase(app);
  const R = path => db.ref(d, path);
  let offset = 0;
  db.onValue(R(".info/serverTimeOffset"), s => { offset = s.val() || 0; });
  const now = () => Date.now() + offset;

  return {
    modo: "firebase", uid, now,
    async claimHost(code) {
      const hostRef = R(`salas/${code}/host`);
      const cur = (await db.get(hostRef)).val();
      if (cur && cur !== uid) return false;
      await db.set(hostRef, uid);
      return true;
    },
    async getState(code) { return (await db.get(R(`salas/${code}/estado`))).val(); },
    setState(code, st) { return db.set(R(`salas/${code}/estado`), st); },
    onState(code, cb) { return db.onValue(R(`salas/${code}/estado`), s => cb(s.val())); },
    send(code, action) { return db.push(R(`salas/${code}/acoes`), { ...action, from: uid, t: db.serverTimestamp() }); },
    onActions(code, afterKey, cb) {
      const base = R(`salas/${code}/acoes`);
      const q = afterKey ? db.query(base, db.orderByKey(), db.startAfter(afterKey)) : base;
      return db.onChildAdded(q, s => cb(s.key, s.val()));
    },
    // Presença: avisa a TV quando este celular entra e, pelo próprio Firebase, quando cai a conexão.
    presence(code) {
      return db.onValue(R(".info/connected"), s => {
        if (s.val() !== true) return;
        const off = db.push(R(`salas/${code}/acoes`)); // só reserva a chave
        db.onDisconnect(off).set({ type: "offline", from: uid, t: db.serverTimestamp() });
        db.push(R(`salas/${code}/acoes`), { type: "online", from: uid, t: db.serverTimestamp() });
      });
    },
    emoji(code, e) { return db.push(R(`salas/${code}/emojis`), { e, t: db.serverTimestamp() }); },
    onEmoji(code, cb) {
      const since = now() - 2000;
      return db.onChildAdded(R(`salas/${code}/emojis`), s => { const v = s.val(); if (v && v.t >= since) cb(v.e); });
    }
  };
}

function connectLocal() {
  let uid;
  try { uid = sessionStorage.getItem("fz-uid") || ("local-" + Math.random().toString(36).slice(2, 9)); sessionStorage.setItem("fz-uid", uid); }
  catch { uid = "local-" + Math.random().toString(36).slice(2, 9); }
  const bc = new BroadcastChannel("fascinados");
  const subs = [];
  bc.onmessage = ev => subs.forEach(fn => fn(ev.data));
  const listen = fn => { subs.push(fn); return () => subs.splice(subs.indexOf(fn), 1); };
  const emojiSubs = [];
  let seq = 0;
  const key = () => Date.now().toString(36).padStart(10, "0") + (seq++).toString(36).padStart(4, "0") + Math.random().toString(36).slice(2, 6);
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };
  return Promise.resolve({
    modo: "local", uid, now: () => Date.now(),
    async claimHost() { return true; },
    async getState(code) { return store.get("fz-estado-" + code); },
    setState(code, st) { store.set("fz-estado-" + code, st); bc.postMessage({ k: "state", code, st }); },
    onState(code, cb) {
      cb(store.get("fz-estado-" + code));
      return listen(m => { if (m.k === "state" && m.code === code) cb(m.st); });
    },
    send(code, action) { bc.postMessage({ k: "acao", code, key: key(), a: { ...action, from: uid } }); },
    onActions(code, afterKey, cb) { return listen(m => { if (m.k === "acao" && m.code === code) cb(m.key, m.a); }); },
    presence(code) {
      const send = type => bc.postMessage({ k: "acao", code, key: key(), a: { type, from: uid } });
      send("online");
      addEventListener("pagehide", () => send("offline"));
    },
    emoji(code, e) { bc.postMessage({ k: "emoji", code, e }); emojiSubs.forEach(fn => fn(e)); },
    onEmoji(code, cb) {
      emojiSubs.push(cb);
      return listen(m => { if (m.k === "emoji" && m.code === code) cb(m.e); });
    }
  });
}
