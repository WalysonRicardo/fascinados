// Utilidades usadas pela TV e pelo celular.

export async function loadCards() {
  const get = f => fetch(new URL("../" + f, import.meta.url)).then(r => r.json());
  const data = await get("cartas.json");
  const cats = {};
  for (const [k, v] of Object.entries(data.categorias)) cats[k] = { nome: v.nome.replace(/^Missionário /, ""), cor: v.cor };
  const cards = data.cartas.map(c => ({ ...c, modo: "normal" }));
  // NATAL: cartas da expansão (apagar esta linha e o arquivo cartas-natal.json para remover)
  try { (await get("cartas-natal.json")).cartas.forEach(c => cards.push({ ...c, modo: "natal" })); } catch {}
  return { cards, cats };
}

export function floatEmoji(layer, e, size) {
  if (!layer) return;
  const s = document.createElement("span");
  s.className = "float"; s.textContent = e;
  s.style.left = (8 + Math.random() * 80) + "%";
  s.style.setProperty("--sz", size);
  s.style.setProperty("--rot", (Math.random() * 60 - 30) + "deg");
  layer.appendChild(s);
  setTimeout(() => s.remove(), 2700);
}
