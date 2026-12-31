const $ = (s) => document.querySelector(s);
const DAY = 864e5;
const ACC = [8, 41, 42, 43, 44, 45, 46, 47, 57, 58, 64, 65, 66, 67, 68, 69, 70, 71, 72, 76, 77];
const KEYS = "earn sales week total news noNews notify recent vsDay vsWeek vsMonth items accounts settings updates".split(" ");
const MORE = {
  tr: "Kazanç|Satış|7 gün|Toplam|Duyurular|Henüz hareket yok.|Masaüstü bildirimi|Son alanlar|düne göre|geçen haftaya|önceki aya|ürün|Hesaplar|Ayarlar|Güncelleme",
  en: "Earned|Sales|7 days|Total|Alerts|No unusual activity yet.|Desktop notifications|Recent buyers|vs yesterday|vs last week|vs last month|items|Accounts|Settings|Updates",
  es: "Ganado|Ventas|7 días|Total|Avisos|Sin actividad inusual.|Notificaciones|Últimos compradores|vs ayer|vs semana ant.|vs mes ant.|artículos|Cuentas|Ajustes|Actualización",
  pt: "Ganho|Vendas|7 dias|Total|Avisos|Nada incomum ainda.|Notificações|Compradores recentes|vs ontem|vs semana ant.|vs mês ant.|itens|Contas|Ajustes|Atualização",
  de: "Erlös|Verkäufe|7 Tage|Gesamt|Meldungen|Noch nichts Auffälliges.|Benachrichtigungen|Letzte Käufer|zu gestern|zur Vorwoche|zum Vormonat|Artikel|Konten|Einstellungen|Updates",
  fr: "Gains|Ventes|7 jours|Total|Alertes|Rien d'inhabituel.|Notifications|Derniers acheteurs|vs hier|vs sem. préc.|vs mois préc.|articles|Comptes|Réglages|Mises à jour",
  it: "Ricavo|Vendite|7 giorni|Totale|Avvisi|Nessuna attività insolita.|Notifiche|Ultimi acquirenti|vs ieri|vs sett. scorsa|vs mese scorso|articoli|Account|Impostazioni|Aggiornamenti",
  ru: "Доход|Продажи|7 дней|Итого|Уведомления|Пока ничего необычного.|Оповещения|Последние покупатели|ко вчера|к прошлой неделе|к прошлому месяцу|товаров|Аккаунты|Настройки|Обновления",
  pl: "Zysk|Sprzedaż|7 dni|Razem|Alerty|Brak nietypowej aktywności.|Powiadomienia|Ostatni kupujący|vs wczoraj|vs zeszły tydz.|vs zeszły mies.|przedmiotów|Konta|Ustawienia|Aktualizacje",
  id: "Hasil|Penjualan|7 hari|Total|Info|Belum ada aktivitas aneh.|Notifikasi|Pembeli terbaru|vs kemarin|vs minggu lalu|vs bulan lalu|item|Akun|Pengaturan|Pembaruan",
};
const svg = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
const I = {
  open: svg('<path d="M8 4h10a2 2 0 0 1 2 2v10"/><rect x="4" y="8" width="12" height="12" rx="2.5"/><path d="M8 16l4-4M9 11.5h3.5V15"/>'),
  bell: svg('<path d="M6 16V10a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>'),
  gear: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  sync: svg('<path d="M20 12a8 8 0 1 1-2.5-5.8M20 3v4h-4"/>'),
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
};
const midnight = () => new Date().setHours(0, 0, 0, 0);
const dayOf = (at) => Math.round((midnight() - new Date(at).setHours(0, 0, 0, 0)) / DAY); // 0 = today
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n) => n.toLocaleString(lang);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const chunks = (a, n = 100) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const store = (o) => chrome.storage.local.set(o);
const thumbs = async (path, fill) => {
  try { (await api(`https://thumbnails.roblox.com/v1/${path}&format=Png`)).data.forEach((p) => fill(p.targetId, p.imageUrl)); }
  catch (e) { /* pictures are optional */ }
};
let me, groups = [], sel = [], cache = {}, perm = {}, faces = {}, icons = {}, news = [], items = [];
let prefs = { lang: "auto", theme: "dark", notify: "on" }, T = {}, lang = "en", busy = false;
let picked = "", metric = "r", range = 7, panel = "", shown = "", langOpen = false;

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
  // tx: last 30 days, old: the 30 days before (for month-over-month)
  const map = new Map(), tx = [], old = [], month = midnight() - 29 * DAY, since = month - 30 * DAY;
  await pages(`https://catalog.roblox.com/v1/search/items/details?Category=1&CreatorType=${src.kind === "user" ? 1 : 2}&CreatorTargetId=${src.id}&Limit=30`, (x) => {
    if (x.creatorTargetId && x.creatorTargetId !== src.id) return;
    const key = x.itemType + x.id;
    map.set(key, { key, id: x.id, type: x.itemType, name: x.name, acc: ACC.includes(x.assetType) });
  });
  if (map.size) await pages(txUrl(src, 100), (t) => {
    const at = Date.parse(t.created), d = t.details || {};
    if (at < since) return false;
    if (map.has(d.type + d.id)) (at >= month ? tx : old).push([d.type + d.id, at, t.currency.amount, t.agent?.name || "", t.agent?.id]);
  });
  const list = [...map.values()];
  for (const [type, path, param] of [["Asset", "assets", "assetIds"], ["Bundle", "bundles/thumbnails", "bundleIds"]]) {
    for (const part of chunks(list.filter((i) => i.type === type))) {
      await thumbs(`${path}?${param}=${part.map((x) => x.id)}&size=150x150`, (id, url) => { const it = part.find((x) => x.id === id); if (it) it.img = url; });
    }
  }
  return { t: Date.now(), src: src.key, gid: src.kind === "group" ? src.id : 0, items: list, tx, old };
}

const sum = (tx) => tx.reduce((a, t) => a + t[2], 0);
// sales within `days` days, ending `back` days ago
const within = (tx, days, back = 0) => tx.filter((t) => { const d = dayOf(t[1]); return d >= back && d < back + days; });
const delta = (cur, prev) => prev ? `<span class="${cur >= prev ? "up" : "dn"}">${cur >= prev ? "↑" : "↓"} ${Math.abs(Math.round((cur / prev - 1) * 100))}%</span>` : "";
const shortDate = (at) => new Date(at).toLocaleDateString(lang, { day: "numeric", month: "short" });
const seg = (act, list, cur) => `<div class="seg">${list.map(([v, l]) => `<button data-a="${act}" data-v="${v}" class="${v === cur ? "on" : ""}">${l}</button>`).join("")}</div>`;

function chart(tx, h) {
  const series = (back, pick) => { const a = Array(range).fill(0); for (const t of within(tx, range, back)) a[range - 1 + back - dayOf(t[1])] += pick(t); return a; };
  const money = series(0, (t) => t[2]), count = series(0, () => 1);
  const value = metric === "r" ? (t) => t[2] : () => 1;
  const now = series(0, value), prev = range === 7 ? series(7, value) : null;
  const max = Math.max(...now, ...(prev || []), 1), x = (i) => 8 + (i * 316) / (range - 1), y = (v) => 20 + (1 - v / max) * (h - 36);
  const base = y(0), line = (a) => a.map((v, i) => i ? `S${(x(i - 1) + x(i)) / 2},${y(v)} ${x(i)},${y(v)}` : `M${x(0)},${y(v)}`).join("");
  const day = (i) => shortDate(midnight() - (range - 1 - i) * DAY + DAY / 2);
  const dots = now.map((v, i) => {
    const w = 316 / (range - 1), tx0 = Math.min(Math.max(x(i), 78), 254);
    return `<g class="pt"><rect x="${x(i) - w / 2}" y="0" width="${w}" height="${base}" fill="transparent"/><circle cx="${x(i)}" cy="${y(v)}" r="${range === 7 ? 3.5 : 2}" fill="var(--acc)"/>
      <g class="tip"><line x1="${x(i)}" x2="${x(i)}" y1="20" y2="${base}" stroke="var(--mute)" stroke-opacity=".4"/><circle cx="${x(i)}" cy="${y(v)}" r="5" fill="var(--acc)" stroke="var(--text)" stroke-width="2"/>
      <rect x="${tx0 - 78}" y="-6" width="156" height="22" rx="7" fill="var(--text)"/><text x="${tx0}" y="9" text-anchor="middle" style="fill:var(--bg);font-weight:800">${day(i)} · ${count[i]} ${T.sold} · ${num(money[i])} R$</text></g></g>`;
  }).join("");
  return `<div class="segs">${seg("metric", [["r", T.earn], ["s", T.sales]], metric)}${seg("range", [[7, T.week], [30, T.month]], range)}</div>
  <svg class="chart" viewBox="0 0 332 ${h}" role="img" aria-label="${metric === "r" ? T.earn : T.sales}">
  <path d="M0 ${y(max)}H332M0 ${y(max / 2)}H332M0 ${base}H332" stroke="var(--soft)"/><path d="${line(now)}L324,${base}L8,${base}Z" fill="var(--acc)" fill-opacity=".14"/>
  ${prev ? `<path d="${line(prev)}" fill="none" stroke="var(--mute)" stroke-opacity=".7" stroke-width="1.5" stroke-dasharray="3 4"/>` : ""}<path d="${line(now)}" fill="none" stroke="var(--acc)" stroke-width="2.5"/>
  ${[0, Math.floor((range - 1) / 2), range - 1].map((i, n) => `<text x="${x(i)}" y="${h - 2}" text-anchor="${["start", "middle", "end"][n]}">${day(i)}</text>`).join("")}${dots}</svg>`;
}

const card = (label, value, extra) => `<div class="card"><span class="m">${label}</span><b>${value}</b>${extra || "&nbsp;"}</div>`;
function left(tx) {
  const it = items.find((i) => i.uid === picked);
  if (!it) {
    const money = (days, back) => sum(within(tx, days, back));
    return `<div class="m">${T.month} · ${T.earn}</div><div class="big">${num(money(30))} R$</div>
      <div class="m">${delta(money(30), money(30, 30))} ${money(30, 30) ? T.vsMonth + " · " : ""}${num(within(tx, 30).length)} ${T.sold}</div>
      <div class="cards">${card(T.today, num(money(1)) + " R$", money(1, 1) ? `${delta(money(1), money(1, 1))} <small>${T.vsDay}</small>` : "")}${card(T.week, num(money(7)) + " R$", money(7, 7) ? `${delta(money(7), money(7, 7))} <small>${T.vsWeek}</small>` : "")}</div>${chart(tx, 190)}`;
  }
  const stat = (label, days) => card(label, within(it.all, days).length, delta(within(it.all, days).length, within(it.all, days, days).length));
  const rows = it.all.slice(0, 6).map(([, at, r, who, uid]) => {
    const age = dayOf(at);
    return `<div class="buyer"><img src="${esc(faces[uid] || "")}" alt=""><span class="cut">${esc(who)}</span><span class="date ${age <= 0 ? "g" : age <= 3 ? "o" : ""}">${shortDate(at)}</span><b>+${num(r)}</b></div>`;
  }).join("");
  return `<div class="flex" style="justify-content:space-between"><button class="icon" data-a="back" aria-label="${T.total}">${I.back}</button><a class="icon" target="_blank" title="${T.details}" aria-label="${T.details}" href="https://create.roblox.com/dashboard/analytics${it.gid ? "?groupId=" + it.gid : ""}">${I.open}</a></div>
    <div class="flex" style="margin-top:10px"><img class="thumb" src="${esc(it.img || "")}" alt=""><div><div style="font-size:18px;font-weight:800">${esc(it.name)}</div><div class="m">${it.acc ? T.accessories : T.other} · ${esc(it.owner)}<br>${T.month}: <span class="money">${num(sum(it.tx))} R$</span></div></div></div>
    <div class="cards">${stat(T.today, 1)}${stat(T.week, 7)}${stat(T.month, 30)}</div>${chart(it.all, 118)}
    <h3>${T.recent}</h3>${rows || `<small>${T.noSales}</small>`}`;
}

function over() {
  const onoff = (on) => `class="row ${on ? "on" : ""}" aria-pressed="${on}"`;
  const title = (t) => `<div class="title">${t}<button class="icon" data-a="close" aria-label="×">${I.close}</button></div>`;
  if (panel === "src") return title(T.accounts) + sources().map((s) => `<button data-a="src" data-v="${s.key}" ${onoff(sel.includes(s.key))}><img src="${esc(icons[s.key] || "")}" alt=""><span class="cut">${esc(s.name)}</span><i></i></button>`).join("");
  if (panel === "news") return title(T.news) + (news.map((n) => `<button class="row ${n.fresh ? "new" : ""}" data-a="item" data-v="${n.uid}"><img src="${esc(n.img || "")}" alt=""><span class="cut">${esc(n.name)}<br><small>${shortDate(n.at)}</small></span><b class="up">+${n.n} / 24h</b></button>`).join("") || `<div class="empty"><div class="icon" style="margin:0 auto 12px">${I.bell}</div>${T.noNews}</div>`);
  const names = [["auto", T.auto], ...Object.entries(LANGS).map(([k, v]) => [k, v.split("|")[0]])];
  return `${title(T.settings)}<h3>${T.theme}</h3>${seg("theme", [["dark", T.dark], ["light", T.light]], prefs.theme)}
    <h3>${T.language}</h3><button class="row" data-a="langs" aria-expanded="${langOpen}"><span>${names.find((n) => n[0] === prefs.lang)?.[1]}</span>${langOpen ? "▴" : "▾"}</button>
    ${langOpen ? `<div class="menu">${names.map(([v, l]) => `<button data-a="lang" data-v="${v}" class="${v === prefs.lang ? "on" : ""}">${l}</button>`).join("")}</div>` : ""}
    <h3>${T.news}</h3><button data-a="notify" ${onoff(prefs.notify !== "off")}><span>${T.notify}</span><i></i></button>
    <h3>${T.updates}</h3><button data-a="check" class="row"><span>${T.check}<br><small id="ver">SaleScope v${chrome.runtime.getManifest().version}</small></span>${I.sync.replace("<svg", '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"')}</button>`;
}

function render() {
  const list = sources(), chosen = list.filter((s) => sel.includes(s.key));
  const data = chosen.map((s) => ({ ...cache[s.key], owner: s.name })).filter((d) => d.items);
  items = data.flatMap((d) => d.items.map((i) => {
    const mine = (l) => (l || []).filter((t) => t[0] === i.key).sort((a, b) => b[1] - a[1]);
    const tx = within(mine(d.tx), 30);
    return { ...i, uid: d.src + i.key, gid: d.gid, owner: d.owner, tx, all: [...mine(d.tx), ...mine(d.old)] };
  })).sort((a, b) => b.tx.length - a.tx.length || b.acc - a.acc || sum(b.tx) - sum(a.tx));
  const scroll = ["#left", "#list", "#over"].map((s) => [s, $(s).scrollTop]);
  const unread = news.filter((n) => !n.read).length;
  const tool = (p, icon, label, badge = "") => `<button class="icon" data-a="panel" data-v="${p}" aria-label="${label}">${icon}${badge}</button>`;
  $("#head").innerHTML = `<img src="icons/icon128.png" alt=""><h1>SaleScope</h1><button id="pick" data-a="panel" data-v="src">${chosen.slice(0, 3).map((s) => `<img src="${esc(icons[s.key] || "")}" alt="">`).join("")}<span class="cut">${esc(chosen[0]?.name || "-")}${chosen.length > 1 ? " +" + (chosen.length - 1) : ""}</span>▾</button>
    <button class="icon" data-a="sync" aria-label="${T.refresh}">${I.sync}</button>${tool("news", I.bell, T.news, unread ? `<span class="badge">${unread}</span>` : "")}${tool("set", I.gear, T.settings)}`;
  $("#left").innerHTML = left(data.flatMap((d) => [...d.tx, ...(d.old || [])]));
  $("#cap").innerHTML = `<span>${items.length} ${T.items}</span><span>${T.sales}</span><span class="right">${T.earn}</span>`;
  $("#list").innerHTML = items.map((i) => `<button class="item ${i.uid === picked ? "on" : ""}" data-a="item" data-v="${i.uid}"><img src="${esc(i.img || "")}" alt=""><span class="cut" title="${esc(i.name)}">${esc(i.name)}<small>${T.today} ${within(i.tx, 1).length}</small></span><span>${i.tx.length}</span><span class="right money">${num(sum(i.tx))} R$</span></button>`).join("") || (busy ? "" : `<div class="empty">${T.empty}</div>`);
  // slide in only when the drawer opens, not on every redraw
  $("#over").hidden = !panel;
  $("#over").className = panel && panel !== shown ? "enter" : "";
  shown = panel;
  $("#over").innerHTML = panel ? over() : "";
  scroll.forEach(([s, v]) => { $(s).scrollTop = v; });
  loadPictures(list);
}

async function loadPictures(list) {
  const ids = [...new Set((items.find((i) => i.uid === picked)?.all.slice(0, 6) || []).map((t) => t[4]).filter((id) => id && !(id in faces)))];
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
    if (!force && cache[s.key]?.old && Date.now() - cache[s.key].t < 3e5) continue;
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
  const base = "name today month sold price loading login empty noSales failed accessories other details language auto theme light dark check upToDate newVersion refresh".split(" ");
  T = Object.fromEntries([...LANGS[lang].split("|").map((v, i) => [base[i], v]), ...MORE[lang].split("|").map((v, i) => [KEYS[i], v])]);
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
      news.forEach((n) => { n.fresh = !n.read; n.read = true; });
      store({ news });
      chrome.action.setBadgeText({ text: "" });
    }
  } else if (!inside) panel = "";
  if (a === "close") panel = "";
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
