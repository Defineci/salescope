const $ = (s) => document.querySelector(s);
const DAY = 864e5;
const ACC = [8, 41, 42, 43, 44, 45, 46, 47, 57, 58, 64, 65, 66, 67, 68, 69, 70, 71, 72, 76, 77];
const midnight = () => new Date().setHours(0, 0, 0, 0);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n) => n.toLocaleString();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const chunks = (a, n = 100) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const store = (o) => chrome.storage.local.set(o);
let me, groups = [], sel = [], cache = {}, perm = {}, faces = {}, prefs = { lang: "auto", theme: "auto" }, T = {}, busy = false, lang = "en";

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

async function load(src) {
  const items = new Map(), tx = [], since = midnight() - 29 * DAY;
  await pages(`https://catalog.roblox.com/v1/search/items/details?Category=1&CreatorType=${src.kind === "user" ? 1 : 2}&CreatorTargetId=${src.id}&Limit=30`, (x) => {
    const key = x.itemType + x.id;
    items.set(key, { key, id: x.id, type: x.itemType, name: x.name, price: x.price ?? x.lowestPrice, acc: ACC.includes(x.assetType) });
  });
  await pages(txUrl(src, 100), (t) => {
    const at = Date.parse(t.created), d = t.details || {};
    if (at < since) return false;
    if (d.type !== "Asset" && d.type !== "Bundle") return;
    const key = d.type + d.id;
    // sold but not in the catalog results (off sale)
    if (!items.has(key)) items.set(key, { key, id: d.id, type: d.type, name: d.name, price: null, acc: false });
    tx.push([key, at, t.currency.amount, t.agent?.name || "", t.agent?.id]);
  });
  const list = [...items.values()];
  for (const [type, path, param] of [["Asset", "assets", "assetIds"], ["Bundle", "bundles/thumbnails", "bundleIds"]]) {
    for (const part of chunks(list.filter((i) => i.type === type))) {
      try {
        const j = await api(`https://thumbnails.roblox.com/v1/${path}?${param}=${part.map((x) => x.id)}&size=150x150&format=Png`);
        for (const p of j.data) { const it = part.find((x) => x.id === p.targetId); if (it) it.img = p.imageUrl; }
      } catch (e) { /* pictures are optional */ }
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

function card(it) {
  const today = it.tx.filter((t) => t[1] >= midnight());
  const rows = it.tx.slice(0, 6).map(([, at, r, who, uid]) => {
    const age = Math.round((midnight() - new Date(at).setHours(0, 0, 0, 0)) / DAY);
    return `<li class="${age <= 0 ? "g" : age <= 3 ? "o" : "x"}"><img src="${esc(faces[uid] || "")}" alt=""><span>${esc(who)}</span><small>${new Date(at).toLocaleDateString(lang, { day: "numeric", month: "short" })}</small><b>+${num(r)}</b></li>`;
  }).join("");
  return `<details data-k="${it.uid}"><summary><img class="pic" src="${esc(it.img || "")}" alt=""><div class="info"><b title="${esc(it.name)}">${esc(it.name)}</b><small>${T.price}: ${it.price == null ? "-" : num(it.price) + " R$"}</small>
    <div class="pills"><span>${T.today} <b>${today.length}</b></span><span>${T.month} <b>${it.tx.length}</b></span><span class="rb">${num(sum(it.tx))} R$</span></div></div></summary>
    <div class="more">${bars(it.tx)}<ul>${rows}</ul>${rows ? "" : `<p><small>${T.noSales}</small></p>`}<a class="go" target="_blank" title="${T.details}" aria-label="${T.details}" href="https://create.roblox.com/dashboard/analytics${it.gid ? "?groupId=" + it.gid : ""}">↗</a></div></details>`;
}

function render() {
  const data = sel.map((k) => cache[k]).filter((d) => d && sources().some((s) => s.key === d.src));
  const tx = data.flatMap((d) => d.tx);
  const items = data.flatMap((d) => d.items.map((i) => ({ ...i, uid: d.src + i.key, gid: d.gid, tx: d.tx.filter((t) => t[0] === i.key).sort((a, b) => b[1] - a[1]) })))
    .sort((a, b) => b.tx.length - a.tx.length || sum(b.tx) - sum(a.tx));
  const tile = (label, list) => `<div class="tile"><span>${label}</span><b>${num(sum(list))} R$</b><span>${num(list.length)} ${T.sold}</span></div>`;
  $("#top").innerHTML = tile(T.today, tx.filter((t) => t[1] >= midnight())) + tile(T.month, tx) + `<div class="tile">${bars(tx)}</div>`;
  const open = new Set([...document.querySelectorAll("details[open]")].map((d) => d.dataset.k));
  $("#list").innerHTML = [[T.accessories, items.filter((i) => i.acc)], [T.other, items.filter((i) => !i.acc)]]
    .map(([h, l]) => l.length ? `<h2>${h} (${l.length})</h2><div class="grid">${l.map(card).join("")}</div>` : "").join("") || (busy ? "" : `<p>${T.empty}</p>`);
  document.querySelectorAll("details").forEach((d) => { d.open = open.has(d.dataset.k); });
  const names = sources().filter((s) => sel.includes(s.key)).map((s) => s.name);
  $("#pick").textContent = (names.length > 1 ? `${names[0]} +${names.length - 1}` : names[0] || "-") + " ▾";
  $("#srcs").innerHTML = sources().map((s) => `<label><span>${esc(s.name)}</span><input type="checkbox" value="${s.key}" ${sel.includes(s.key) ? "checked" : ""} ${busy ? "disabled" : ""}></label>`).join("");
  loadFaces(items);
}

async function loadFaces(items) {
  const ids = [...new Set(items.flatMap((i) => i.tx.slice(0, 6).map((t) => t[4])).filter((id) => id && !(id in faces)))];
  if (!ids.length) return;
  ids.forEach((id) => { faces[id] = ""; });
  for (const part of chunks(ids)) {
    try {
      const j = await api(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${part}&size=48x48&format=Png`);
      j.data.forEach((p) => { faces[p.targetId] = p.imageUrl; });
    } catch (e) { /* pictures are optional */ }
  }
  render();
}

async function sync(force) {
  if (busy || !me) return;
  busy = true;
  const errors = [];
  for (const s of sources().filter((x) => sel.includes(x.key))) {
    if (!force && cache[s.key] && Date.now() - cache[s.key].t < 3e5) continue;
    $("#msg").textContent = `${T.loading}: ${s.name}`;
    render();
    try { cache[s.key] = await load(s); await store({ c2: cache }); }
    catch (e) { errors.push(`${s.name}: ${T.failed} (${e.message})`); }
  }
  busy = false;
  $("#msg").textContent = errors.join(". ");
  render();
}

// keep only groups whose sales the account is allowed to read
async function checkGroups() {
  for (const g of groups) {
    const known = perm[g.id] !== undefined && Date.now() - (perm.t || 0) < DAY;
    if (g.owner) perm[g.id] = true;
    else if (!known) {
      try { await api(txUrl(g, 10)); perm[g.id] = true; }
      catch (e) { if (e.status === 403 || e.status === 401) perm[g.id] = false; }
      render();
      await wait(300);
    }
  }
  if (!perm.t || Date.now() - perm.t >= DAY) perm.t = Date.now();
  await store({ perm });
}

function apply() {
  lang = prefs.lang === "auto" ? navigator.language.slice(0, 2) : prefs.lang;
  if (!LANGS[lang]) lang = "en";
  const keys = "name today month sold price loading login empty noSales failed accessories other details language auto theme light dark check upToDate newVersion refresh".split(" ");
  T = Object.fromEntries(LANGS[lang].split("|").map((v, i) => [keys[i], v]));
  document.documentElement.dataset.theme = prefs.theme === "auto" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : prefs.theme;
  $("#refresh").title = T.refresh;
  const opts = (list, cur) => list.map(([v, l]) => `<option value="${v}" ${v === cur ? "selected" : ""}>${l}</option>`).join("");
  $("#prefs").innerHTML = `<label>${T.language}<select id="lang">${opts([["auto", T.auto], ...Object.entries(LANGS).map(([k, v]) => [k, v.split("|")[0]])], prefs.lang)}</select></label>
    <label>${T.theme}<select id="theme">${opts([["auto", T.auto], ["light", T.light], ["dark", T.dark]], prefs.theme)}</select></label>
    <button id="check">${T.check}</button><small id="ver">v${chrome.runtime.getManifest().version}</small>`;
}

async function checkUpdate() {
  const cur = chrome.runtime.getManifest().version;
  try {
    const j = await (await fetch("https://api.github.com/repos/Defineci/salescope/releases/latest")).json();
    const v = j.tag_name.slice(1);
    $("#ver").textContent = v.localeCompare(cur, undefined, { numeric: true }) > 0 ? `${T.newVersion}: v${v}` : `${T.upToDate}: v${cur}`;
  } catch (e) { $("#ver").textContent = T.failed; }
}

for (const [btn, box, other] of [["#pick", "#srcs", "#prefs"], ["#gear", "#prefs", "#srcs"]]) {
  $(btn).onclick = () => { $(box).hidden = !$(box).hidden; $(other).hidden = true; };
}
$("#list").onclick = () => { $("#srcs").hidden = $("#prefs").hidden = true; };
$("#refresh").onclick = () => sync(true);
$("#srcs").onchange = (e) => {
  const k = e.target.value;
  sel = e.target.checked ? [...sel, k] : sel.filter((x) => x !== k);
  store({ sel });
  render();
  sync();
};
$("#prefs").onchange = (e) => { prefs[e.target.id] = e.target.value; store({ prefs }); apply(); render(); };
$("#prefs").onclick = (e) => { if (e.target.id === "check") checkUpdate(); };

(async () => {
  const saved = await chrome.storage.local.get(["prefs", "sel", "c2", "perm", "owner"]);
  prefs = { ...prefs, ...saved.prefs };
  apply();
  try {
    me = await api("https://users.roblox.com/v1/users/authenticated");
    const g = await api(`https://groups.roblox.com/v1/users/${me.id}/groups/roles`);
    groups = g.data.sort((a, b) => b.role.rank - a.role.rank).map((x) => ({ kind: "group", id: x.group.id, name: x.group.name, owner: x.role.rank === 255 }));
    const same = saved.owner === me.id;
    cache = (same && saved.c2) || {};
    perm = (same && saved.perm) || {};
    groups.forEach((x) => { if (x.owner) perm[x.id] = true; });
    sel = (same && saved.sel) || ["user" + me.id, ...groups.filter((x) => x.owner).map((x) => "group" + x.id)];
    await store({ owner: me.id, sel });
    render();
    await sync();
    await checkGroups();
    render();
  } catch (e) {
    $("#msg").textContent = e.status === 401 ? T.login : `${T.failed} (${e.message})`;
  }
})();
