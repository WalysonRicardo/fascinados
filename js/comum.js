// Utilidades usadas pela TV e pelo celular.

export async function loadCards() {
  const res = await fetch(new URL("../cartas.json", import.meta.url));
  const data = await res.json();
  const cats = {};
  for (const [k, v] of Object.entries(data.categorias)) cats[k] = { nome: v.nome.replace(/^Missionário /, ""), cor: v.cor };
  return { cards: data.cartas, cats };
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
