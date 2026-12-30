const $ = (s) => document.querySelector(s);
const DAY = 864e5;
const ACC = [8, 41, 42, 43, 44, 45, 46, 47, 57, 58, 64, 65, 66, 67, 68, 69, 70, 71, 72, 76, 77];
const MORE = {
  tr: "Kazanç|Satış|7 gün|Toplam|Duyurular|Henüz hareket yok.|Masaüstü bildirimi|Son alanlar",
  en: "Earned|Sales|7 days|Total|Alerts|No unusual activity yet.|Desktop notifications|Recent buyers",
  es: "Ganado|Ventas|7 días|Total|Avisos|Sin actividad inusual.|Notificaciones|Últimos compradores",
  pt: "Ganho|Vendas|7 dias|Total|Avisos|Nada incomum ainda.|Notificações|Compradores recentes",
  de: "Erlös|Verkäufe|7 Tage|Gesamt|Meldungen|Noch nichts Auffälliges.|Benachrichtigungen|Letzte Käufer",
  fr: "Gains|Ventes|7 jours|Total|Alertes|Rien d'inhabituel.|Notifications|Derniers acheteurs",
  it: "Ricavo|Vendite|7 giorni|Totale|Avvisi|Nessuna attività insolita.|Notifiche|Ultimi acquirenti",
  ru: "Доход|Продажи|7 дней|Итого|Уведомления|Пока ничего необычного.|Оповещения|Последние покупатели",
  pl: "Zysk|Sprzedaż|7 dni|Razem|Alerty|Brak nietypowej aktywności.|Powiadomienia|Ostatni kupujący",
  id: "Hasil|Penjualan|7 hari|Total|Info|Belum ada aktivitas aneh.|Notifikasi|Pembeli terbaru",
};
const svg = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
const I = {
  open: svg('<path d="M8 4h10a2 2 0 0 1 2 2v10"/><rect x="4" y="8" width="12" height="12" rx="2.5"/><path d="M8 16l4-4M9 11.5h3.5V15"/>'),
  bell: svg('<path d="M6 16V10a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>'),
  gear: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  sync: svg('<path d="M20 12a8 8 0 1 1-2.5-5.8M20 3v4h-4"/>'),
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
};
const midnight = () => new Date().setHours(0, 0, 0, 0);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n) => n.toLocaleString();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const chunks = (a, n = 100) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const store = (o) => chrome.storage.local.set(o);
const thumbs = async (path, fill) => {
  try { (await api(`https://thumbnails.roblox.com/v1/${path}&format=Png`)).data.forEach((p) => fill(p.targetId, p.imageUrl)); }
  catch (e) { /* pictures are optional */ }
};
let me, groups = [], sel = [], cache = {}, perm = {}, faces = {}, icons = {}, news = [], items = [];
let prefs = { lang: "auto", theme: "dark", notify: "on" }, T = {}, lang = "en", busy = false;
let picked = "", metric = "r", range = 7, panel = "", langOpen = false;

async function api(url, tries = 4) {
  const r = await fetch(url, { credentials: "include" });
  if (r.status === 429 && tries) { await wait((5 - tries) * 5000); return api(url, tries - 1); }
  if (!r.ok) throw Object.assign(new Error("HTTP " + r.status), { status: r.status });
  return r.json();
}

async function pages(url, each) {
  let cursor = "";
  do {
    const j = await api(url + "&cursor=" + encodeURIComponent(cursor));
    if (j.data.some((x) => each(x) === false)) return;
    cursor = j.nextPageCursor;
    if (cursor) await wait(400);
  } while (cursor);
}

const txUrl = (s, limit) => `https://economy.roblox.com/v2/${s.kind}s/${s.id}/transactions?transactionType=Sale&limit=${limit}`;
const sources = () => me ? [{ kind: "user", id: me.id, name: me.displayName }, ...groups.filter((g) => perm[g.id])].map((s) => ({ ...s, key: s.kind + s.id })) : [];

// only what is in the creator's store counts
async function load(src) {
  const map = new Map(), tx = [], since = midnight() - 29 * DAY;
  await pages(`https://catalog.roblox.com/v1/search/items/details?Category=1&CreatorType=${src.kind === "user" ? 1 : 2}&CreatorTargetId=${src.id}&Limit=30`, (x) => {
    if (x.creatorTargetId && x.creatorTargetId !== src.id) return;
    const key = x.itemType + x.id;
    map.set(key, { key, id: x.id, type: x.itemType, name: x.name, acc: ACC.includes(x.assetType) });
  });
  if (map.size) await pages(txUrl(src, 100), (t) => {
    const at = Date.parse(t.created), d = t.details || {};
    if (at < since) return false;
    if (map.has(d.type + d.id)) tx.push([d.type + d.id, at, t.currency.amount, t.agent?.name || "", t.agent?.id]);
  });
  const list = [...map.values()];
  for (const [type, path, param] of [["Asset", "assets", "assetIds"], ["Bundle", "bundles/thumbnails", "bundleIds"]]) {
    for (const part of chunks(list.filter((i) => i.type === type))) {
      await thumbs(`${path}?${param}=${part.map((x) => x.id)}&size=150x150`, (id, url) => { const it = part.find((x) => x.id === id); if (it) it.img = url; });
    }
  }
  return { t: Date.now(), src: src.key, gid: src.kind === "group" ? src.id : 0, items: list, tx };
}

const sum = (tx) => tx.reduce((a, t) => a + t[2], 0);
const since = (tx, days) => tx.filter((t) => t[1] >= midnight() - (days - 1) * DAY);
// daily totals for n days, ending `back` days ago
function series(tx, n, back) {
  const a = Array(n).fill(0), first = midnight() - (n - 1 + back) * DAY;
  for (const t of tx) { const i = Math.round((new Date(t[1]).setHours(0, 0, 0, 0) - first) / DAY); if (i >= 0 && i < n) a[i] += metric === "r" ? t[2] : 1; }
  return a;
}
const shortDate = (at) => new Date(at).toLocaleDateString(lang, { day: "numeric", month: "short" });

function chart(tx) {
  const now = series(tx, range, 0), prev = range === 7 ? series(tx, 7, 7) : null;
  const max = Math.max(...now, ...(prev || []), 1), x = (i) => 26 + (i * 266) / (range - 1), y = (v) => 10 + (1 - v / max) * 110;
  const line = (a) => a.map((v, i) => i ? `C${(x(i - 1) + x(i)) / 2},${y(a[i - 1])} ${(x(i - 1) + x(i)) / 2},${y(v)} ${x(i)},${y(v)}` : `M${x(0)},${y(v)}`).join("");
  const day = (i) => shortDate(midnight() - (range - 1 - i) * DAY + DAY / 2);
  const total = now.reduce((a, b) => a + b, 0), old = prev?.reduce((a, b) => a + b, 0);
  const diff = old ? Math.round((total / old - 1) * 100) : null;
  const seg = (act, list, cur) => `<div class="seg">${list.map(([v, l]) => `<button data-a="${act}" data-v="${v}" class="${v === cur ? "on" : ""}">${l}</button>`).join("")}</div>`;
  return `${seg("metric", [["r", T.earn], ["s", T.sales]], metric)}<span class="big">${num(total)}${metric === "r" ? " R$" : ""}</span>${diff === null ? "" : `<span class="chip">${diff >= 0 ? "↑" : "↓"} ${Math.abs(diff)}%</span>`}
  <svg class="chart" viewBox="0 0 300 140" role="img"><defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#9d5cff" stop-opacity=".55"/><stop offset="1" stop-color="#9d5cff" stop-opacity="0"/></linearGradient></defs>
  ${[max, max / 2, 0].map((v) => `<line x1="26" x2="292" y1="${y(v)}" y2="${y(v)}" stroke="#9d5cff33" stroke-dasharray="3 4"/><text x="20" y="${y(v) + 3}" text-anchor="end">${Math.round(v)}</text>`).join("")}
  <path d="${line(now)}L292,120L26,120Z" fill="url(#f)"/>${prev ? `<path d="${line(prev)}" fill="none" stroke="#9d5cff" stroke-opacity=".55" stroke-width="1.5" stroke-dasharray="2 4"/>` : ""}
  <path d="${line(now)}" fill="none" stroke="#a970ff" stroke-width="2.5"/>${now.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="${range === 7 ? 4 : 2.5}" fill="#cdb8ff"><title>${day(i)}: ${num(v)}</title></circle>`).join("")}
  ${[0, Math.floor((range - 1) / 2), range - 1].map((i) => `<text x="${x(i)}" y="136" text-anchor="middle">${day(i)}</text>`).join("")}</svg>
  ${seg("range", [[7, T.week], [30, T.month]], range)}`;
}

const stat = (label, v) => `<div class="stat">${label}<b>${v}</b></div>`;
function left(tx) {
  const it = items.find((i) => i.uid === picked);
  if (!it) {
    const today = since(tx, 1);
    return `<div class="bar"><img class="logo" src="icons/icon128.png" alt=""><h1>SaleScope</h1></div><h3>${T.total}</h3>
      <div class="stats two">${stat(T.today, num(sum(today)) + " R$")}${stat(T.month, num(sum(tx)) + " R$")}${stat(`${T.today} · ${T.sold}`, num(today.length))}${stat(`${T.month} · ${T.sold}`, num(tx.length))}</div>${chart(tx)}`;
  }
  const rows = it.tx.slice(0, 6).map(([, at, r, who, uid]) => {
    const age = Math.round((midnight() - new Date(at).setHours(0, 0, 0, 0)) / DAY);
    return `<div class="buyer ${age <= 0 ? "g" : age <= 3 ? "o" : ""}"><img src="${esc(faces[uid] || "")}" alt=""><span>${esc(who)}</span><small>${shortDate(at)}</small><b>+${num(r)}</b></div>`;
  }).join("");
  return `<div class="bar"><button class="icon" data-a="back" aria-label="${T.total}">${I.back}</button><h3>${T.total}</h3><a class="icon" target="_blank" title="${T.details}" aria-label="${T.details}" href="https://create.roblox.com/dashboard/analytics${it.gid ? "?groupId=" + it.gid : ""}">${I.open}</a></div>
    <div class="bar" style="margin-top:10px"><img class="hero" src="${esc(it.img || "")}" alt=""><h2>${esc(it.name)}</h2></div>
    <div class="stats">${stat(T.today, since(it.tx, 1).length)}${stat(T.week, since(it.tx, 7).length)}${stat(T.month, it.tx.length)}</div>${chart(it.tx)}
    <h3>${T.recent}</h3>${rows || `<small>${T.noSales}</small>`}`;
}

function over() {
  const onoff = (on) => `class="row ${on ? "on" : ""}" aria-pressed="${on}"`;
  if (panel === "src") return sources().map((s) => `<button data-a="src" data-v="${s.key}" ${onoff(sel.includes(s.key))}><img src="${esc(icons[s.key] || "")}" alt=""><span>${esc(s.name)}</span><i></i></button>`).join("");
  if (panel === "news") return `<h3>${T.news}</h3>${news.map((n) => `<button class="row" data-a="item" data-v="${n.uid}"><img src="${esc(n.img || "")}" alt=""><span>${esc(n.name)}<br><small>+${n.n} / 24h, ${shortDate(n.at)}</small></span></button>`).join("") || `<small>${T.noNews}</small>`}`;
  const names = [["auto", T.auto], ...Object.entries(LANGS).map(([k, v]) => [k, v.split("|")[0]])];
  return `<h3>${T.language}</h3><button class="row" data-a="langs" aria-expanded="${langOpen}"><span>${names.find((n) => n[0] === prefs.lang)?.[1]}</span>${langOpen ? "▴" : "▾"}</button>
    ${langOpen ? `<div class="menu">${names.map(([v, l]) => `<button data-a="lang" data-v="${v}" class="${v === prefs.lang ? "on" : ""}">${l}</button>`).join("")}</div>` : ""}
    <h3>${T.theme}</h3><div class="seg">${[["dark", T.dark], ["light", T.light]].map(([v, l]) => `<button data-a="theme" data-v="${v}" class="${prefs.theme === v ? "on" : ""}">${l}</button>`).join("")}</div>
    <button data-a="notify" ${onoff(prefs.notify !== "off")}><span>${T.notify}</span><i></i></button>
    <button data-a="check" class="row"><span>${T.check}</span></button><small id="ver">v${chrome.runtime.getManifest().version}</small>`;
}

function render() {
  const list = sources(), chosen = list.filter((s) => sel.includes(s.key));
  const data = chosen.map((s) => cache[s.key]).filter(Boolean);
  items = data.flatMap((d) => d.items.map((i) => ({ ...i, uid: d.src + i.key, gid: d.gid, tx: d.tx.filter((t) => t[0] === i.key).sort((a, b) => b[1] - a[1]) })))
    .sort((a, b) => b.tx.length - a.tx.length || b.acc - a.acc || sum(b.tx) - sum(a.tx));
  const scroll = ["#left", "#list", "#over"].map((s) => [s, $(s).scrollTop]);
  $("#left").innerHTML = left(data.flatMap((d) => d.tx));
  $("#list").innerHTML = items.map((i) => `<button class="item ${i.uid === picked ? "on" : ""}" data-a="item" data-v="${i.uid}"><img src="${esc(i.img || "")}" alt=""><span class="name" title="${esc(i.name)}">${esc(i.name)}<small>${T.today}: ${since(i.tx, 1).length}</small></span><span class="n">${i.tx.length}<small>${num(sum(i.tx))} R$</small></span></button>`).join("") || (busy ? "" : `<p>${T.empty}</p>`);
  const unread = news.filter((n) => !n.read).length;
  const tool = (p, icon, label, badge = "") => `<button class="icon" data-a="panel" data-v="${p}" aria-label="${label}">${icon}${badge}</button>`;
  $("#tools").innerHTML = `<button id="pick" data-a="panel" data-v="src">${chosen.slice(0, 3).map((s) => `<img src="${esc(icons[s.key] || "")}" alt="">`).join("")}<span class="name">${esc(chosen[0]?.name || "-")}${chosen.length > 1 ? " +" + (chosen.length - 1) : ""}</span>▾</button>
    <button class="icon" data-a="sync" aria-label="${T.refresh}">${I.sync}</button>${tool("news", I.bell, T.news, unread ? `<span class="badge">${unread}</span>` : "")}${tool("set", I.gear, T.theme)}`;
  $("#over").hidden = !panel;
  $("#over").innerHTML = panel ? over() : "";
  scroll.forEach(([s, v]) => { $(s).scrollTop = v; });
  loadPictures(list);
}

async function loadPictures(list) {
  const ids = [...new Set((items.find((i) => i.uid === picked)?.tx.slice(0, 6) || []).map((t) => t[4]).filter((id) => id && !(id in faces)))];
  const need = list.filter((s) => !(s.key in icons));
  if (!ids.length && !need.length) return;
  ids.forEach((id) => { faces[id] = ""; });
  need.forEach((s) => { icons[s.key] = ""; });
  if (ids.length) await thumbs(`users/avatar-headshot?userIds=${ids}&size=48x48`, (id, url) => { faces[id] = url; });
  const gids = need.filter((s) => s.kind === "group").map((s) => s.id);
  if (gids.length) await thumbs(`groups/icons?groupIds=${gids}&size=150x150`, (id, url) => { icons["group" + id] = url; });
  if (need.some((s) => s.kind === "user")) await thumbs(`users/avatar-headshot?userIds=${me.id}&size=48x48`, (id, url) => { icons["user" + id] = url; });
  render();
}

async function sync(force) {
  if (busy || !me) return;
  busy = true;
  const errors = [], done = new Set();
  let s;
  while ((s = sources().find((x) => sel.includes(x.key) && !done.has(x.key)))) {
    done.add(s.key);
    if (!force && cache[s.key] && Date.now() - cache[s.key].t < 3e5) continue;
    $("#msg").textContent = `${T.loading}: ${s.name}`;
    try { cache[s.key] = await load(s); await store({ c3: cache }); render(); }
    catch (e) { errors.push(`${s.name}: ${T.failed} (${e.message})`); }
  }
  busy = false;
  $("#msg").textContent = errors.join(". ");
  render();
  chrome.runtime.sendMessage("watch").catch(() => {});
}

// a group is listed only if you own it, or your role has a revenue or item permission and its sales are readable
async function checkGroups() {
  const fresh = Date.now() - (perm.t || 0) < DAY;
  for (const g of groups) {
    if (g.owner) { perm[g.id] = true; continue; }
    if (fresh && perm[g.id] !== undefined) continue;
    let ok = true;
    try {
      const p = (await api(`https://groups.roblox.com/v1/groups/${g.id}/membership`)).permissions?.groupEconomyPermissions;
      if (p) ok = !!(p.viewGroupPayouts || p.spendGroupFunds || p.manageItems || p.createItems);
    } catch (e) { /* fall back to the sales check below */ }
    if (ok) {
      try { await api(txUrl(g, 10)); } catch (e) { ok = false; }
    }
    perm[g.id] = ok;
    await wait(300);
  }
  if (!fresh) perm.t = Date.now();
  await store({ perm2: perm });
}

function apply() {
  lang = prefs.lang === "auto" ? navigator.language.slice(0, 2) : prefs.lang;
  if (!LANGS[lang]) lang = "en";
  if (prefs.theme !== "light") prefs.theme = "dark";
  const keys = "name today month sold price loading login empty noSales failed accessories other details language auto theme light dark check upToDate newVersion refresh".split(" ");
  T = Object.fromEntries([...LANGS[lang].split("|").map((v, i) => [keys[i], v]), ...MORE[lang].split("|").map((v, i) => ["earn sales week total news noNews notify recent".split(" ")[i], v])]);
  document.documentElement.dataset.theme = prefs.theme;
}

async function checkUpdate() {
  const cur = chrome.runtime.getManifest().version;
  try {
    const j = await (await fetch("https://api.github.com/repos/Defineci/salescope/releases/latest")).json();
    const v = j.tag_name.slice(1);
    $("#ver").textContent = v.localeCompare(cur, undefined, { numeric: true }) > 0 ? `${T.newVersion}: v${v}` : `${T.upToDate}: v${cur}`;
  } catch (e) { $("#ver").textContent = T.failed; }
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-a]"), inside = e.target.closest("#over");
  if (!el) { if (!inside && panel) { panel = ""; render(); } return; }
  const { a, v } = el.dataset;
  if (a === "check") return checkUpdate();
  if (a === "panel") {
    panel = panel === v ? "" : v;
    langOpen = false;
    if (panel === "news") {
      news.forEach((n) => { n.read = true; });
      store({ news });
      chrome.action.setBadgeText({ text: "" });
    }
  } else if (!inside) panel = "";
  if (a === "item") { picked = v; panel = ""; $("#left").scrollTop = 0; }
  if (a === "back") picked = "";
  if (a === "metric") metric = v;
  if (a === "range") range = Number(v);
  if (a === "langs") langOpen = !langOpen;
  if (a === "lang" || a === "theme") { prefs[a] = v; langOpen = false; store({ prefs }); apply(); }
  if (a === "notify") { prefs.notify = prefs.notify === "off" ? "on" : "off"; store({ prefs }); }
  if (a === "src") { sel = sel.includes(v) ? sel.filter((x) => x !== v) : [...sel, v]; store({ sel }); picked = ""; }
  render();
  if (a === "src") sync();
  if (a === "sync") sync(true);
});
chrome.storage.onChanged.addListener((c) => { if (c.news) { news = c.news.newValue || []; if (me) render(); } });

(async () => {
  const saved = await chrome.storage.local.get(["prefs", "sel", "c3", "perm2", "owner", "news"]);
  prefs = { ...prefs, ...saved.prefs };
  apply();
  try {
    me = await api("https://users.roblox.com/v1/users/authenticated");
    const g = await api(`https://groups.roblox.com/v1/users/${me.id}/groups/roles`);
    groups = g.data.sort((a, b) => b.role.rank - a.role.rank).map((x) => ({ kind: "group", id: x.group.id, name: x.group.name, owner: x.role.rank === 255 }));
    const same = saved.owner === me.id;
    cache = (same && saved.c3) || {};
    perm = (same && saved.perm2) || {};
    news = (same && saved.news) || [];
    groups.forEach((x) => { if (x.owner) perm[x.id] = true; });
    sel = (same && saved.sel) || ["user" + me.id, ...groups.filter((x) => x.owner).map((x) => "group" + x.id)];
    await store({ owner: me.id, sel });
    render();
    await sync();
    await checkGroups();
    render();
    sync();
  } catch (e) {
    $("#msg").textContent = e.status === 401 ? T.login : `${T.failed} (${e.message})`;
  }
})();
