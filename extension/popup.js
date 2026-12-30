const $ = (s) => document.querySelector(s);
const TR = navigator.language.startsWith("tr");
const T = TR
  ? { today: "Bugün", month: "30 gün", n: "adet", price: "Fiyat", load: "Yükleniyor", refresh: "Yenile", login: "roblox.com'da giriş yapıp tekrar dene.", empty: "Bu seçimde satışta aksesuar yok.", denied: "gelir görme yetkin yok", fail: "yüklenemedi", none: "Son 30 günde satış yok." }
  : { today: "Today", month: "30 days", n: "sold", price: "Price", load: "Loading", refresh: "Refresh", login: "Log in at roblox.com and try again.", empty: "No accessories on sale here.", denied: "no permission to view revenue", fail: "could not load", none: "No sales in the last 30 days." };
const DAY = 864e5;
const midnight = () => new Date().setHours(0, 0, 0, 0);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n) => n.toLocaleString();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let sources = [], sel = [], cache = {}, busy = false;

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
    if (cursor) await wait(500);
  } while (cursor);
}

async function load(src) {
  const items = [], tx = [], since = midnight() - 29 * DAY;
  await pages(`https://catalog.roblox.com/v1/search/items/details?Category=11&CreatorType=${src.kind === "user" ? 1 : 2}&CreatorTargetId=${src.id}&Limit=30`,
    (x) => { items.push({ id: x.id, name: x.name, price: x.price ?? x.lowestPrice }); });
  const ids = new Set(items.map((i) => i.id));
  if (ids.size) await pages(`https://economy.roblox.com/v2/${src.kind}s/${src.id}/transactions?transactionType=Sale&limit=100`, (t) => {
    const at = Date.parse(t.created);
    if (at < since) return false;
    if (ids.has(t.details?.id)) tx.push([t.details.id, at, t.currency.amount, t.agent?.name || ""]);
  });
  for (let i = 0; i < items.length; i += 100) {
    try {
      const j = await api(`https://thumbnails.roblox.com/v1/assets?assetIds=${items.slice(i, i + 100).map((x) => x.id)}&size=150x150&format=Png`);
      for (const p of j.data) { const it = items.find((x) => x.id === p.targetId); if (it) it.img = p.imageUrl; }
    } catch (e) { /* pictures are optional */ }
  }
  return { t: Date.now(), items, tx };
}

function stats(tx) {
  const start = midnight(), first = start - 29 * DAY;
  const s = { dn: 0, dr: 0, mn: 0, mr: 0, days: Array(30).fill(0) };
  for (const [, at, r] of tx) {
    if (at < first) continue;
    s.mn++; s.mr += r;
    if (at >= start) { s.dn++; s.dr += r; }
    s.days[Math.min(29, Math.max(0, Math.round((new Date(at).setHours(0, 0, 0, 0) - first) / DAY)))] += r;
  }
  return s;
}

function bars(days) {
  const max = Math.max(...days, 1), first = midnight() - 29 * DAY;
  return days.map((v, i) => `<i style="height:${(v / max) * 100}%" title="${new Date(first + i * DAY + DAY / 2).toLocaleDateString()}: ${num(v)} R$"></i>`).join("");
}

function render() {
  $("#chips").innerHTML = sources.map((s) => `<button data-k="${s.key}" class="${sel.includes(s.key) ? "on" : ""}" aria-pressed="${sel.includes(s.key)}" ${busy ? "disabled" : ""}>${esc(s.name)}</button>`).join("");
  const data = sel.map((k) => cache[k]).filter(Boolean);
  const items = data.flatMap((d) => d.items), tx = data.flatMap((d) => d.tx);
  const all = stats(tx);
  $("#totals").innerHTML = [[T.today, all.dr, all.dn], [T.month, all.mr, all.mn]].map(([l, r, n]) => `<div><span>${l}</span><b>${num(r)} R$</b><span>${num(n)} ${T.n}</span></div>`).join("");
  $("#chart").innerHTML = bars(all.days);
  const open = new Set([...document.querySelectorAll("details[open]")].map((d) => d.dataset.id));
  const rows = items.map((it) => { const mine = tx.filter((t) => t[0] === it.id).sort((a, b) => b[1] - a[1]); return { it, mine, s: stats(mine) }; }).sort((a, b) => b.s.mr - a.s.mr);
  $("#list").innerHTML = rows.map(({ it, mine, s }) => `<details data-id="${it.id}" ${open.has(String(it.id)) ? "open" : ""}>
    <summary><img src="${esc(it.img || "")}" alt=""><div><b>${esc(it.name)}</b><small>${T.price}: ${it.price == null ? "-" : num(it.price) + " R$"}</small></div>
    <div class="num">${T.today}: ${s.dn} ${T.n}, ${num(s.dr)} R$<br><span class="mute">${T.month}: ${s.mn} ${T.n}, ${num(s.mr)} R$</span></div></summary>
    <div class="bars">${bars(s.days)}</div>
    <ul>${mine.slice(0, 10).map(([, at, r, who]) => `<li><span class="mute">${new Date(at).toLocaleString([], { dateStyle: "short", timeStyle: "short" })}</span><span>${esc(who)}</span><b>+${num(r)} R$</b></li>`).join("") || `<li class="mute">${T.none}</li>`}</ul>
  </details>`).join("") || (busy ? "" : `<p class="mute">${T.empty}</p>`);
}

async function sync(force) {
  if (busy) return;
  busy = true; $("#refresh").disabled = true;
  const errors = [];
  for (const s of sources.filter((x) => sel.includes(x.key))) {
    if (!force && cache[s.key] && Date.now() - cache[s.key].t < 3e5) continue;
    $("#msg").textContent = `${T.load}: ${s.name}`;
    render();
    try {
      cache[s.key] = await load(s);
      await chrome.storage.local.set({ cache });
    } catch (e) {
      errors.push(`${s.name}: ${e.status === 403 ? T.denied : T.fail + " (" + e.message + ")"}`);
    }
  }
  busy = false; $("#refresh").disabled = false;
  $("#msg").textContent = errors.join(". ");
  render();
}

$("#refresh").textContent = T.refresh;
$("#refresh").onclick = () => sync(true);
$("#chips").onclick = (e) => {
  const k = e.target.dataset.k;
  if (!k || busy) return;
  sel = sel.includes(k) ? sel.filter((x) => x !== k) : [...sel, k];
  chrome.storage.local.set({ sel });
  render();
  sync();
};

(async () => {
  try {
    const me = await api("https://users.roblox.com/v1/users/authenticated");
    const g = await api(`https://groups.roblox.com/v1/users/${me.id}/groups/roles`);
    const groups = g.data.sort((a, b) => b.role.rank - a.role.rank);
    sources = [{ kind: "user", id: me.id, name: me.displayName }, ...groups.map((x) => ({ kind: "group", id: x.group.id, name: x.group.name }))]
      .map((s) => ({ ...s, key: s.kind + s.id }));
    const saved = await chrome.storage.local.get(["sel", "cache", "owner"]);
    const same = saved.owner === me.id;
    cache = (same && saved.cache) || {};
    sel = (same && saved.sel) || ["user" + me.id, ...groups.filter((x) => x.role.rank === 255).map((x) => "group" + x.group.id)];
    await chrome.storage.local.set({ owner: me.id, sel, cache });
    render();
    sync();
  } catch (e) {
    $("#msg").textContent = e.status === 401 ? T.login : `SaleScope ${T.fail} (${e.message})`;
  }
})();
