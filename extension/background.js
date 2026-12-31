const DAY = 864e5;
const get = (k) => chrome.storage.local.get(k);
const set = (o) => chrome.storage.local.set(o);
function ensure() {
  for (const [name, periodInMinutes] of [["disk", 0.5], ["watch", 15]]) {
    chrome.alarms.get(name).then((a) => (a && a.periodInMinutes === periodInMinutes) || chrome.alarms.create(name, { periodInMinutes }));
  }
}
ensure();
chrome.runtime.onStartup.addListener(ensure);
chrome.runtime.onInstalled.addListener(ensure);

// reload once the updater's new files have been on disk for two checks in a row
async function disk() {
  try {
    const m = await (await fetch(chrome.runtime.getURL("manifest.json"), { cache: "no-store" })).json();
    if (m.version === chrome.runtime.getManifest().version) return chrome.storage.local.remove("disk");
    if ((await get("disk")).disk === m.version) return chrome.runtime.reload();
    await set({ disk: m.version });
  } catch (e) { /* file is still being written */ }
}

// alert when an item sells far more in 24 hours than its usual daily amount
async function watch() {
  const { c3 = {}, sel = [], news = [], prefs = {} } = await get(["c3", "sel", "news", "prefs"]);
  for (const key of sel) {
    const d = c3[key];
    if (!d) continue;
    const kind = key.startsWith("user") ? "user" : "group";
    try {
      const r = await fetch(`https://economy.roblox.com/v2/${kind}s/${key.slice(kind.length)}/transactions?transactionType=Sale&limit=100`, { credentials: "include" });
      if (!r.ok) continue;
      const since = Date.now() - DAY;
      const recent = (await r.json()).data.filter((t) => Date.parse(t.created) > since);
      for (const it of d.items) {
        const n = recent.filter((t) => t.details?.type + t.details?.id === it.key).length;
        const avg = d.tx.filter((t) => t[0] === it.key && t[1] <= since).length / 29;
        const id = new Date().toDateString() + key + it.key;
        if (n < 3 || n < avg * 3 || news.some((x) => x.id === id)) continue;
        news.unshift({ id, uid: key + it.key, name: it.name, img: it.img, n, at: Date.now(), read: false });
        if (prefs.notify !== "off") chrome.notifications.create(id, { type: "basic", iconUrl: "icons/icon128.png", title: it.name, message: `+${n} / 24h 📈` });
      }
    } catch (e) { /* next round */ }
  }
  await set({ news: news.slice(0, 30) });
  const unread = news.filter((x) => !x.read).length;
  await chrome.action.setBadgeBackgroundColor({ color: "#9d5cff" });
  await chrome.action.setBadgeText({ text: unread ? String(unread) : "" });
}

chrome.alarms.onAlarm.addListener((a) => (a.name === "watch" ? watch() : disk()));
chrome.runtime.onMessage.addListener((m) => { if (m === "watch") watch(); });
