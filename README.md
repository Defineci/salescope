# SaleScope

**English** · [Türkçe](README.tr.md)

Your Roblox avatar item sales, your own and your groups', in one small browser popup: today, the last 7 and 30 days, per item, with the latest buyers.

> Unofficial project, not affiliated with Roblox. Screenshots show sample data.

![Overview](docs/overview-en.png)

## Contents

[Features](#features) · [Requirements](#requirements) · [Install](#install) · [How to use](#how-to-use) · [Notifications](#notifications) · [Updating](#updating) · [Uninstall](#uninstall) · [Troubleshooting](#troubleshooting) · [Privacy](#privacy)

## Features

- Earnings and sales count for today, 7 days and a month, compared with the period before.
- A chart of Robux earned or items sold. The 7 day view draws the previous week as a dashed line.
- Every item in your store with its own numbers, chart and recent buyers.
- Several sources at once: your account and the groups whose sales you can see.
- A notification for each new sale and for a sudden increase.
- Dark and light theme. Turkish, English, Spanish, Portuguese, German, French, Italian, Russian, Polish and Indonesian.

## Requirements

- A Chromium browser (Chrome, Edge, Brave, Opera and similar).
- Signed in to [roblox.com](https://www.roblox.com) in the same browser.
- For group sales: you own the group, or your role is allowed to view its revenue.
- The automatic installer and updater need Windows 10 or 11.

## Install

### Windows (recommended, updates itself)

1. Download [**SaleScope-Setup.cmd**](https://github.com/Defineci/salescope/releases/latest/download/SaleScope-Setup.cmd) and double-click it. If Windows shows a warning, choose **More info → Run anyway**. No administrator rights are needed.
2. The installer puts the extension in `%USERPROFILE%\SaleScope\extension`, sets up automatic updates and copies that path to your clipboard.
3. Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`, `opera://extensions`).
4. Turn on **Developer mode**, click **Load unpacked**, paste the path into the folder box and confirm.
5. Pin SaleScope from the puzzle-piece menu so the icon stays in the toolbar.

### Other systems (manual)

1. Download [salescope.zip](https://github.com/Defineci/salescope/releases/latest/download/salescope.zip).
2. Extract it into a folder you will keep.
3. Load that folder with **Load unpacked**, as in steps 3 to 5 above.

## How to use

### 1. Open the popup

Sign in on roblox.com, then click the SaleScope icon. The first load reads your store and the last 60 days of sales, so it can take a while for a large store.

On the left you see what you earned this month, today and in 7 days. **Earned / Sales** switches the chart between Robux and number of sales, **7 days / Month** changes the period. Point at the chart to read one day. The list on the right shows each item with its sales and earnings for 30 days.

### 2. Look at one item

Click an item in the list or a row under **Recent buyers**.

![Item page](docs/item-en.png)

You get that item's numbers, chart and last buyers. The two buttons at the top right open the item's Roblox store page and the Creator Hub analytics. The arrow at the top left goes back to the total.

### 3. Choose accounts

Click the name at the top to switch your account and your groups on or off. The numbers are the sum of everything switched on. The round arrow next to it reloads the data.

### 4. Settings

![Settings](docs/settings-en.png)

The sliders button opens the settings: theme, language, the two notification switches and **Check for updates**.

## Notifications

| Notification | When | Checked |
|---|---|---|
| New sale | An item of yours is bought. More than three at once are summed into one. | every minute |
| Sudden increase | An item sold at least 3 times in 24 hours and at least 3 times its usual daily amount. It also appears under the bell. | every 15 minutes |

Open the popup once after installing so the extension knows your store. The browser has to be running, and notifications have to be allowed for it in your operating system.

## Updating

With the Windows installer a scheduled task (`SaleScopeUpdate`) looks for a new release every minute, replaces the files, and the extension reloads itself. With a manual install, extract the new zip over the old folder and press reload on the extensions page.

## Uninstall

1. Remove SaleScope on the extensions page.
2. In a Command Prompt run `schtasks /delete /tn SaleScopeUpdate /f`.
3. Delete the `%USERPROFILE%\SaleScope` folder.

## Troubleshooting

| Problem | What to do |
|---|---|
| "Log in at roblox.com and try again." | Sign in on roblox.com in the same browser profile, then open the popup again. |
| "Manifest file is missing or unreadable" | Choose the folder that directly contains `manifest.json`. |
| A group is missing | Your role needs permission to view group revenue. |
| "Could not load (HTTP 429)" | Roblox is limiting requests. Wait a few minutes and press reload. |
| No notifications | Check the switches in settings and the notification permission in your operating system. |

## Privacy

SaleScope has no server and no analytics. Your browser reads your sales from Roblox with your own session, and the results are stored locally in the extension. The popup also loads its font from Google Fonts, and asks `api.github.com` for the latest version when you press **Check for updates**.

## For developers

The extension is plain JavaScript (Manifest V3) in `extension/`. To release, raise `version` in `extension/manifest.json` and push to `main`.
