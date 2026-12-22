// NATAL: tema da expansão de Natal (neve caindo + classe "natal" no <body>).
// Para remover a expansão: apague este arquivo, cartas-natal.json e os trechos marcados com NATAL.

let anim = null, flakes = [], canvas = null, on = false;

export function setNatal(active, cv) {
  if (active === on && cv === canvas) return;
  on = active; canvas = cv;
  document.body.classList.toggle("natal", active);
  if (!active || !cv || matchMedia("(prefers-reduced-motion: reduce)").matches) { stop(); return; }
  start();
}

function stop() {
  if (anim) cancelAnimationFrame(anim);
  anim = null;
  if (canvas) canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
}

function start() {
  if (anim) return;
  const ctx = canvas.getContext("2d");
  let w = 0, h = 0, last = performance.now();
  const size = () => {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    w = r.width; h = r.height;
    canvas.width = Math.max(1, w * dpr); canvas.height = Math.max(1, h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(160, w * h / 9000));
    while (flakes.length < n) flakes.push(flake(true));
    flakes.length = n;
  };
  const flake = (anywhere) => ({
    x: Math.random() * (w || 1000), y: anywhere ? Math.random() * (h || 600) : -10,
    r: 1 + Math.random() * 2.6, v: 18 + Math.random() * 40, drift: Math.random() * Math.PI * 2, a: .45 + Math.random() * .5
  });
  size();
  addEventListener("resize", size);
  const frame = t => {
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    if (canvas.getBoundingClientRect().width !== w) size();
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.y += f.v * dt * (1 + f.r / 3); f.drift += dt; f.x += Math.sin(f.drift) * 12 * dt;
      if (f.y > h + 6) Object.assign(f, flake(false), { x: Math.random() * w });
      ctx.globalAlpha = f.a; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill();
    }
    anim = requestAnimationFrame(frame);
  };
  anim = requestAnimationFrame(frame);
}
