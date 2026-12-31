const DAY = 864e5;
const NEW = { tr: "Yeni satış", en: "New sale", es: "Nueva venta", pt: "Nova venda", de: "Neuer Verkauf", fr: "Nouvelle vente", it: "Nuova vendita", ru: "Новая продажа", pl: "Nowa sprzedaż", id: "Penjualan baru" };
const get = (k) => chrome.storage.local.get(k);
const set = (o) => chrome.storage.local.set(o);
function ensure() {
  for (const [name, periodInMinutes] of [["disk", 0.5], ["sales", 1], ["watch", 15]]) {
    chrome.alarms.get(name).then((a) => (a && a.periodInMinutes === periodInMinutes) || chrome.alarms.create(name, { periodInMinutes }));
  }
}
ensure();
chrome.runtime.onStartup.addListener(ensure);
chrome.runtime.onInstalled.addListener(ensure);

// newest sales of one account or group (newest first), or null if they cannot be read
async function latest(key, limit) {
  const kind = key.startsWith("user") ? "user" : "group";
  const r = await fetch(`https://economy.roblox.com/v2/${kind}s/${key.slice(kind.length)}/transactions?transactionType=Sale&limit=${limit}`, { credentials: "include" });
  return r.ok ? (await r.json()).data : null;
}
const itemOf = (d, t) => d.items.find((i) => i.key === t.details?.type + t.details?.id);
const notify = (id, title, message) => chrome.notifications.create(id, { type: "basic", iconUrl: "icons/icon128.png", title, message });

// reload once the updater's new files have been on disk for two checks in a row
async function disk() {
  try {
    const m = await (await fetch(chrome.runtime.getURL("manifest.json"), { cache: "no-store" })).json();
    if (m.version === chrome.runtime.getManifest().version) return chrome.storage.local.remove("disk");
    if ((await get("disk")).disk === m.version) return chrome.runtime.reload();
    await set({ disk: m.version });
  } catch (e) { /* file is still being written */ }
}

// one notification per new sale of a store item; more than three are summed into one
async function sales() {
  const { c3 = {}, sel = [], seen = {}, prefs = {} } = await get(["c3", "sel", "seen", "prefs"]);
  if (prefs.sale === "off") return chrome.storage.local.remove("seen");
  const fresh = [];
  for (const key of sel) {
    const d = c3[key];
    if (!d) continue;
    try {
      const data = await latest(key, 25);
      if (!data) continue;
      // the first check of an account only records where to start
      const last = seen[key] ?? Infinity;
      for (const t of data) {
        const it = Date.parse(t.created) > last && itemOf(d, t);
        if (!it) continue;
        fresh.push({ id: key + t.created, name: it.name, robux: t.currency.amount, who: t.agent?.name || "" });
        d.t = 0; // makes the popup reload this account next time
      }
      seen[key] = data.length ? Math.max(...data.map((t) => Date.parse(t.created))) : seen[key] ?? Date.now();
    } catch (e) { /* next round */ }
  }
  await set({ seen });
  if (!fresh.length) return;
  await set({ c3 });
  const lang = prefs.lang && prefs.lang !== "auto" ? prefs.lang : navigator.language.slice(0, 2);
  const title = NEW[lang] || NEW.en;
  if (fresh.length > 3) {
    const total = fresh.reduce((a, f) => a + f.robux, 0);
    notify("sales" + Date.now(), `${title} ×${fresh.length}: +${total} R$`, [...new Set(fresh.map((f) => f.name))].join(", "));
  } else {
    for (const f of fresh) notify(f.id, `${title}: +${f.robux} R$`, `${f.name} · ${f.who}`);
  }
}

// alert when an item sells far more in 24 hours than its usual daily amount
async function watch() {
  const { c3 = {}, sel = [], news = [], prefs = {} } = await get(["c3", "sel", "news", "prefs"]);
  for (const key of sel) {
    const d = c3[key];
    if (!d) continue;
    try {
      const data = await latest(key, 100);
      if (!data) continue;
      const since = Date.now() - DAY;
      const recent = data.filter((t) => Date.parse(t.created) > since);
      for (const it of d.items) {
        const n = recent.filter((t) => t.details?.type + t.details?.id === it.key).length;
        const avg = d.tx.filter((t) => t[0] === it.key && t[1] <= since).length / 29;
        const id = new Date().toDateString() + key + it.key;
        if (n < 3 || n < avg * 3 || news.some((x) => x.id === id)) continue;
        news.unshift({ id, uid: key + it.key, name: it.name, img: it.img, n, at: Date.now(), read: false });
        if (prefs.notify !== "off") notify(id, it.name, `+${n} / 24h 📈`);
      }
    } catch (e) { /* next round */ }
  }
  await set({ news: news.slice(0, 30) });
  const unread = news.filter((x) => !x.read).length;
  await chrome.action.setBadgeBackgroundColor({ color: "#9d5cff" });
  await chrome.action.setBadgeText({ text: unread ? String(unread) : "" });
}

const jobs = { disk, sales, watch };
chrome.alarms.onAlarm.addListener((a) => jobs[a.name]?.());
chrome.runtime.onMessage.addListener((m) => { if (m === "watch") watch(); });
