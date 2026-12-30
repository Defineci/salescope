const $ = (s) => document.querySelector(s);
const DAY = 864e5;
const ACC = [8, 41, 42, 43, 44, 45, 46, 47, 57, 58, 64, 65, 66, 67, 68, 69, 70, 71, 72, 76, 77];
const EARN = { tr: "Kazanç", en: "Earned", es: "Ganado", pt: "Ganho", de: "Erlös", fr: "Gains", it: "Ricavo", ru: "Доход", pl: "Zysk", id: "Hasil" };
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
let me, groups = [], sel = [], cache = {}, perm = {}, faces = {}, icons = {}, prefs = { lang: "auto", theme: "dark" }, T = {}, lang = "en", busy = false, openKey = "";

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

// only what is in the creator's store counts; other sales (e.g. commissions on other people's items) are ignored
async function load(src) {
  const items = new Map(), tx = [], since = midnight() - 29 * DAY;
  await pages(`https://catalog.roblox.com/v1/search/items/details?Category=1&CreatorType=${src.kind === "user" ? 1 : 2}&CreatorTargetId=${src.id}&Limit=30`, (x) => {
    if (x.creatorTargetId && x.creatorTargetId !== src.id) return;
    const key = x.itemType + x.id;
    items.set(key, { key, id: x.id, type: x.itemType, name: x.name, acc: ACC.includes(x.assetType) });
  });
  if (items.size) await pages(txUrl(src, 100), (t) => {
    const at = Date.parse(t.created), d = t.details || {};
    if (at < since) return false;
    if (items.has(d.type + d.id)) tx.push([d.type + d.id, at, t.currency.amount, t.agent?.name || "", t.agent?.id]);
  });
  const list = [...items.values()];
  for (const [type, path, param] of [["Asset", "assets", "assetIds"], ["Bundle", "bundles/thumbnails", "bundleIds"]]) {
    for (const part of chunks(list.filter((i) => i.type === type))) {
      await thumbs(`${path}?${param}=${part.map((x) => x.id)}&size=150x150`, (id, url) => { const it = part.find((x) => x.id === id); if (it) it.img = url; });
    }
  }
  return { t: Date.now(), src: src.key, gid: src.kind === "group" ? src.id : 0, items: list, tx };
}

function bars(tx) {
  const first = midnight() - 29 * DAY, days = Array(30).fill(0);
  for (const t of tx) { const i = Math.round((new Date(t[1]).setHours(0, 0, 0, 0) - first) / DAY); if (i >= 0 && i < 30) days[i] += t[2]; }
  const max = Math.max(...days, 1);
  return `<div class="bars">${days.map((v, i) => `<i style="height:${(v / max) * 100}%" title="${new Date(first + i * DAY + DAY / 2).toLocaleDateString(lang)}: ${num(v)} R$"></i>`).join("")}</div>`;
}
const sum = (tx) => tx.reduce((a, t) => a + t[2], 0);
const today = (tx) => tx.filter((t) => t[1] >= midnight());

function card(it) {
  const rows = it.tx.slice(0, 6).map(([, at, r, who, uid]) => {
    const age = Math.round((midnight() - new Date(at).setHours(0, 0, 0, 0)) / DAY);
    return `<li class="${age <= 0 ? "g" : age <= 3 ? "o" : ""}"><img src="${esc(faces[uid] || "")}" alt=""><span>${esc(who)}</span><small>${new Date(at).toLocaleDateString(lang, { day: "numeric", month: "short" })}</small><b>+${num(r)}</b></li>`;
  }).join("");
  const cell = (label, v, cls = "") => `<div class="${cls}"><small>${label}</small><b>${v}</b></div>`;
  return `<details data-k="${it.uid}" ${openKey === it.uid ? "open" : ""}><summary><img class="pic" src="${esc(it.img || "")}" alt=""><div class="name" title="${esc(it.name)}">${esc(it.name)}</div>${cell(T.today, today(it.tx).length)}${cell(T.month, it.tx.length)}${cell(EARN[lang], num(sum(it.tx)) + " R$", "earn")}</summary>
    <div class="more">${bars(it.tx)}${rows ? `<ul>${rows}</ul>` : `<p>${T.noSales}</p>`}<a class="go" target="_blank" title="${T.details}" aria-label="${T.details}" href="https://create.roblox.com/dashboard/analytics${it.gid ? "?groupId=" + it.gid : ""}">↗</a></div></details>`;
}

function render() {
  const list = sources(), picked = list.filter((s) => sel.includes(s.key));
  const data = picked.map((s) => cache[s.key]).filter(Boolean);
  const tx = data.flatMap((d) => d.tx);
  const items = data.flatMap((d) => d.items.map((i) => ({ ...i, uid: d.src + i.key, gid: d.gid, tx: d.tx.filter((t) => t[0] === i.key).sort((a, b) => b[1] - a[1]) })))
    .sort((a, b) => b.tx.length - a.tx.length || b.acc - a.acc || sum(b.tx) - sum(a.tx));
  const tile = (label, l) => `<div class="tile">${label}<b>${num(sum(l))} R$</b>${num(l.length)} ${T.sold}</div>`;
  $("#top").innerHTML = tile(T.today, today(tx)) + tile(T.month, tx) + `<div class="tile">${bars(tx)}</div>`;
  const scroll = $("#list").scrollTop;
  $("#list").innerHTML = items.map(card).join("") || (busy ? "" : `<p>${T.empty}</p>`);
  $("#list").scrollTop = scroll;
  const pic = (s) => `<img src="${esc(icons[s.key] || "")}" alt="">`;
  $("#pick").innerHTML = picked.slice(0, 3).map(pic).join("") + `<span>${picked.length} ▾</span>`;
  $("#srcs").innerHTML = list.map((s) => `<button class="row" data-k="${s.key}" aria-pressed="${sel.includes(s.key)}">${pic(s)}<span>${esc(s.name)}</span><i></i></button>`).join("");
  loadPictures(list, items);
}

async function loadPictures(list, items) {
  const ids = [...new Set(items.flatMap((i) => i.tx.slice(0, 6).map((t) => t[4])).filter((id) => id && !(id in faces)))];
  const need = list.filter((s) => !(s.key in icons));
  if (!ids.length && !need.length) return;
  ids.forEach((id) => { faces[id] = ""; });
  need.forEach((s) => { icons[s.key] = ""; });
  for (const part of chunks(ids)) await thumbs(`users/avatar-headshot?userIds=${part}&size=48x48`, (id, url) => { faces[id] = url; });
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
  // picks can change while loading, so look for the next one each time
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
    render();
    await wait(300);
  }
  if (!fresh) perm.t = Date.now();
  await store({ perm2: perm });
}

function apply() {
  lang = prefs.lang === "auto" ? navigator.language.slice(0, 2) : prefs.lang;
  if (!LANGS[lang]) lang = "en";
  const keys = "name today month sold price loading login empty noSales failed accessories other details language auto theme light dark check upToDate newVersion refresh".split(" ");
  T = Object.fromEntries(LANGS[lang].split("|").map((v, i) => [keys[i], v]));
  const theme = prefs.theme === "light" ? "light" : "dark";
  document.documentElement.dataset.theme = theme;
  $("#refresh").title = T.refresh;
  const opts = (name, list, cur) => `<div class="opts">${list.map(([v, l]) => `<button data-p="${name}" data-v="${v}" class="${v === cur ? "on" : ""}">${l}</button>`).join("")}</div>`;
  $("#prefs").innerHTML = `<h2>${T.language}</h2>${opts("lang", [["auto", T.auto], ...Object.entries(LANGS).map(([k, v]) => [k, v.split("|")[0]])], prefs.lang)}
    <h2>${T.theme}</h2>${opts("theme", [["dark", T.dark], ["light", T.light]], theme)}
    <button id="check" class="row">${T.check}</button><small id="ver">v${chrome.runtime.getManifest().version}</small>`;
}

async function checkUpdate() {
  const cur = chrome.runtime.getManifest().version;
  try {
    const j = await (await fetch("https://api.github.com/repos/Defineci/salescope/releases/latest")).json();
    const v = j.tag_name.slice(1);
    $("#ver").textContent = v.localeCompare(cur, undefined, { numeric: true }) > 0 ? `${T.newVersion}: v${v}` : `${T.upToDate}: v${cur}`;
  } catch (e) { $("#ver").textContent = T.failed; }
}

// one click handler; composedPath still works after a panel re-renders itself
document.addEventListener("click", (e) => {
  const path = e.composedPath(), hit = (sel) => path.find((n) => n.matches?.(sel));
  const srcs = $("#srcs"), box = $("#prefs");
  if (hit("#pick")) { srcs.hidden = !srcs.hidden; box.hidden = true; return; }
  if (hit("#gear")) { box.hidden = !box.hidden; srcs.hidden = true; return; }
  if (!hit(".over")) srcs.hidden = box.hidden = true;
  if (hit("#refresh")) sync(true);
  if (hit("#check")) checkUpdate();
  const row = hit("[data-k].row"), opt = hit("[data-p]"), head = hit("summary");
  if (row) {
    const k = row.dataset.k;
    sel = sel.includes(k) ? sel.filter((x) => x !== k) : [...sel, k];
    store({ sel });
    render();
    sync();
  }
  if (opt) { prefs[opt.dataset.p] = opt.dataset.v; store({ prefs }); apply(); render(); }
  if (head) {
    e.preventDefault();
    const d = head.parentElement;
    openKey = d.open ? "" : d.dataset.k;
    document.querySelectorAll("details").forEach((x) => { x.open = x.dataset.k === openKey; });
    if (openKey) d.scrollIntoView({ block: "nearest" });
  }
});

(async () => {
  const saved = await chrome.storage.local.get(["prefs", "sel", "c3", "perm2", "owner"]);
  prefs = { ...prefs, ...saved.prefs };
  apply();
  try {
    me = await api("https://users.roblox.com/v1/users/authenticated");
    const g = await api(`https://groups.roblox.com/v1/users/${me.id}/groups/roles`);
    groups = g.data.sort((a, b) => b.role.rank - a.role.rank).map((x) => ({ kind: "group", id: x.group.id, name: x.group.name, owner: x.role.rank === 255 }));
    const same = saved.owner === me.id;
    cache = (same && saved.c3) || {};
    perm = (same && saved.perm2) || {};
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
