# SaleScope

Your Roblox accessory sales (your own and your groups') in one small popup: today and last 30 days, per item.

Unofficial, not affiliated with Roblox.

## Install (Windows, updates itself)

Download [SaleScope-Setup.cmd](https://github.com/Defineci/salescope/releases/latest/download/SaleScope-Setup.cmd), run it, then load the copied folder in `chrome://extensions` with **Load unpacked**.

Log in at roblox.com in the same browser. Group sales need permission to view group revenue.

## Release

Bump `version` in `extension/manifest.json` and push to `main`.

## Uninstall

Remove the extension, run `schtasks /delete /tn SaleScopeUpdate /f`, delete `%USERPROFILE%\SaleScope`.
