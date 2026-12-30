// Reload once the updater's new files have been on disk for two checks in a row.
chrome.alarms.get("disk").then((a) => a || chrome.alarms.create("disk", { periodInMinutes: 1 }));
chrome.alarms.onAlarm.addListener(async () => {
  try {
    const m = await (await fetch(chrome.runtime.getURL("manifest.json"), { cache: "no-store" })).json();
    if (m.version === chrome.runtime.getManifest().version) return chrome.storage.local.remove("disk");
    const { disk } = await chrome.storage.local.get("disk");
    if (disk === m.version) return chrome.runtime.reload();
    await chrome.storage.local.set({ disk: m.version });
  } catch (e) { /* file is still being written */ }
});
