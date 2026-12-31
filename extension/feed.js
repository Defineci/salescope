// popup add-ons: the store page button, the recent sales feed and the notification switches in settings

// Roblox's own site icon, as the browser has it
const robloxIcon = chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent("https://www.roblox.com/")}&size=32`);
const storeLink = (it) => `<a class="icon" style="margin-left:auto;margin-right:8px" target="_blank" title="Roblox" aria-label="Roblox" href="https://www.roblox.com/${it.type === "Bundle" ? "bundles" : "catalog"}/${it.id}/"><img src="${robloxIcon}" alt="" style="width:20px;height:20px;background:none"></a>`;

const overview = left;
left = (tx) => {
  const open = items.find((i) => i.uid === picked);
  // sits just before the Creator Hub button
  if (open) return overview(tx).replace('<a class="icon"', `${storeLink(open)}<a class="icon"`);
  const sales = items.flatMap((i) => i.all.map((t) => ({ t, i }))).sort((a, b) => b.t[1] - a.t[1]).slice(0, 12);
  const need = [...new Set(sales.map((s) => s.t[4]).filter((id) => id && !(id in faces)))];
  if (need.length) {
    need.forEach((id) => { faces[id] = ""; });
    thumbs(`users/avatar-headshot?userIds=${need}&size=48x48`, (id, url) => { faces[id] = url; }).then(render);
  }
  const rows = sales.map(({ t: [, at, r, who, uid], i }) => {
    const age = dayOf(at);
    return `<button class="buyer feed" data-a="item" data-v="${i.uid}"><img src="${esc(faces[uid] || "")}" alt=""><span class="cut">${esc(who)}<br><small>${esc(i.name)}</small></span><span class="date ${age <= 0 ? "g" : age <= 3 ? "o" : ""}">${shortDate(at)}</span><b>+${num(r)}</b></button>`;
  }).join("");
  return `${overview(tx)}<h3>${T.recent}</h3>${rows || `<small>${T.noSales}</small>`}`;
};

// [every new sale, sudden increase]
const SWITCH = {
  tr: ["Yeni satış bildirimi", "Ani artış bildirimi"],
  en: ["New sale notifications", "Sudden increase alerts"],
  es: ["Cada nueva venta", "Subidas repentinas"],
  pt: ["Cada nova venda", "Altas repentinas"],
  de: ["Jeder neue Verkauf", "Plötzlicher Anstieg"],
  fr: ["Chaque nouvelle vente", "Hausses soudaines"],
  it: ["Ogni nuova vendita", "Aumenti improvvisi"],
  ru: ["Каждая новая продажа", "Резкий рост"],
  pl: ["Każda nowa sprzedaż", "Nagły wzrost"],
  id: ["Setiap penjualan baru", "Lonjakan mendadak"],
};
const panelHtml = over;
over = () => {
  const html = panelHtml();
  if (panel !== "set") return html;
  const [sale, spike] = SWITCH[lang];
  const on = prefs.sale !== "off";
  return html.replace(`<span>${T.notify}</span>`, `<span>${spike}</span>`)
    .replace(`<h3>${T.news}</h3>`, `<h3>${T.news}</h3><button data-a="sale" class="row ${on ? "on" : ""}" aria-pressed="${on}"><span>${sale}</span><i></i></button>`);
};
document.addEventListener("click", (e) => {
  if (!e.target.closest('[data-a="sale"]')) return;
  prefs.sale = prefs.sale === "off" ? "on" : "off";
  store({ prefs });
  render();
});
