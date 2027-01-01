import sys

S = '.github/screenshots'


def add(f, marker, text, after=False):
    s = open(f, encoding='utf-8').read()
    assert s.count(marker) == 1, (f, marker)
    open(f, 'w', encoding='utf-8', newline='').write(s.replace(marker, marker + text if after else text + marker))


def rolimons_auto_ad():
    add('README.md', '## Features\n', """## Screenshots

| Your offer | Your request |
|---|---|
| ![Add to offer tab](docs/offer.png) | ![Add to request tab](docs/request.png) |
| **Settings** | **Announcements** |
| ![Settings panel](docs/settings.png) | ![Announcements panel](docs/announcements.png) |

<sub>Screenshots show sample data with placeholder pictures.</sub>

""")


def video_yakala():
    add('README.md', 'to see the file in its folder.\n', f"""
| A video was found | Downloading |
|---|---|
| ![Popup with a found video]({S}/found.png) | ![Popup showing download progress]({S}/downloading.png) |

<sub>Screenshots show sample data.</sub>
""", after=True)
    add('README.md', '*Details → Extension options*).\n',
        f'\n<img src="{S}/settings.png" width="600" alt="Settings page">\n', after=True)


def battery_me():
    add('README.md', '## What it writes and sends', """## How to use

**Tray icon.** It sits next to the clock and shows the lowest battery. If you cannot see it, open the `^` arrow
and drag it onto the taskbar.

| Action | Result |
|---|---|
| Left click | Quick panel with your devices |
| Double click | Dashboard |
| Right click | Menu: **Open dashboard**, **Refresh now**, **Tray icon** (lowest percentage or one bar per device), **Devices**, **Add device**, **Start with Windows**, **Settings**, **Quit** |

**A device page.** Click a device to see its 24 hour or 7 day history, time left, drain per hour, last charge and
last reading. There you can rename it, set **Alert below (%)**, hide it or forget it (which also deletes its history).

**Settings.** Start with Windows, low battery notifications and the default alert level, how often batteries are
read, tray icon style, language, theme, which device families are read, update check, and **Copy reading log** /
**Copy diagnostics** for bug reports.

**Adding an unsupported device**

1. Choose **Add device**, pick the device and its type, type its current battery % if you know it, and press **Start**.
2. Turn the device off and on while the app listens.
3. Pick the value that matches the real battery level and press **Save**.

If nothing is found, press **Copy report** and attach it to an issue.

""")
    add('README.tr.md', '## Neyi kaydeder, neyi gönderir', """## Kullanım

**Tepsi simgesi.** Saatin yanında durur ve en düşük pili gösterir. Görünmüyorsa `^` okunu açıp simgeyi görev
çubuğuna sürükle.

| İşlem | Sonuç |
|---|---|
| Sol tık | Cihazlarının olduğu hızlı panel |
| Çift tık | Pano |
| Sağ tık | Menü: **Panoyu aç**, **Şimdi yenile**, tepsi simgesi görünümü (en düşük yüzde ya da cihaz başına çubuk), **Cihazlar**, **Cihaz ekle**, **Windows ile başlat**, **Ayarlar**, **Çıkış** |

**Cihaz sayfası.** Bir cihaza tıklayınca 24 saatlik ya da 7 günlük geçmişi, kalan süreyi, saatlik tüketimi, son
şarjı ve son okumayı görürsün. Burada adını değiştirebilir, uyarı yüzdesini ayarlayabilir, cihazı gizleyebilir ya
da unutturabilirsin (geçmişi de silinir).

**Ayarlar.** Windows ile başlatma, düşük pil bildirimi ve varsayılan uyarı yüzdesi, okuma sıklığı, tepsi simgesi
görünümü, dil, tema, hangi cihaz ailelerinin okunacağı, güncelleme denetimi ve hata bildirimi için okuma kaydı ile
tanı bilgisini kopyalama.

**Desteklenmeyen bir cihazı ekleme**

1. **Cihaz ekle**'yi seç, cihazı ve türünü işaretle, biliyorsan şu anki pil yüzdesini yaz ve başlat.
2. Uygulama dinlerken cihazı kapatıp aç.
3. Gerçek pil seviyesine uyan değeri seçip kaydet.

Hiçbir şey bulunmazsa raporu kopyalayıp bir issue'ya ekle.

""")


def claude_profiles():
    add('README.md', '## How it works\n', """## How to use

**Open the app.** Left-click the tray icon for the quick panel, where you can open an account or the app window. Right-click it for the menu: **Add account**, **Skill library**, **Sync settings**, **Close all profiles**, **Start with Windows**, **Open** and **Exit**. Closing the window leaves the app running in the tray.

**Accounts (Profiles page).**

1. Press **Add account**. A new Claude window opens; sign in there.
2. Click a card to open that account.
3. Each card lets you rename the profile, choose its color, close it or remove it. Removing permanently deletes that profile's sign-in, settings and local data.

**Skills (Skill library page).**

1. Press **Add zip** or **Add folder**, or drag a skill `.zip` onto the window. It must contain a `SKILL.md`.
2. If the bridge is not connected everywhere, press **Connect to all profiles**.
3. Close the Claude windows and open them again.

**MCP servers (MCP servers page).**

1. Paste the server's JSON, or a one-line command such as `npx -y @playwright/mcp` with a name.
2. Press **Add and apply to all profiles**.
3. Reopen the Claude windows. To bring in servers you already have, use **Import from existing settings**.

**Sync (Sync page).** Press **Preview changes** first to see what would happen. **Sync now** closes open Claude windows, so finish unsaved writing before you press it.

**Settings and help.** On **Settings** you can change the language, the profile folder, the location of `claude.exe`, start with Windows and per-profile choice. On **Diagnostics** you can copy a report or use **Report a problem**.

""")
    add('README.tr.md', '## Nasıl çalışır\n', """## Kullanım

**Uygulamayı açma.** Tepsi simgesine sol tıklayınca hızlı panel açılır; buradan bir hesabı ya da uygulama penceresini açabilirsin. Sağ tıklayınca menü gelir: **Yeni hesap ekle**, **Skill kütüphanesi**, **Ayarları senkronla**, **Tüm profilleri kapat**, **Windows ile başlat**, **Aç** ve **Çıkış**. Pencereyi kapatınca uygulama tepside çalışmaya devam eder.

**Hesaplar (Profiller sayfası).**

1. **Yeni hesap ekle**'ye bas. Açılan Claude penceresinde giriş yap.
2. Bir hesabı açmak için kartına tıkla.
3. Her karttan profilin adını ve rengini değiştirebilir, kapatabilir ya da kaldırabilirsin. Kaldırmak o profilin oturumunu, ayarlarını ve yerel verilerini kalıcı olarak siler.

**Skill'ler (Skill kütüphanesi sayfası).**

1. **Zip ekle** ya da **Klasör ekle**'ye bas, ya da bir skill `.zip` dosyasını pencereye sürükle. İçinde `SKILL.md` olmalı.
2. Köprü her profile bağlı değilse **Tüm profillere bağla**'ya bas.
3. Claude pencerelerini kapatıp yeniden aç.

**MCP sunucuları (MCP sunucuları sayfası).**

1. Sunucunun JSON kodunu ya da `npx -y @playwright/mcp` gibi tek satırlık bir komutu (adıyla birlikte) yapıştır.
2. **Ekle ve tüm profillere uygula**'ya bas.
3. Claude pencerelerini yeniden aç. Zaten kurulu sunucuları almak için **Mevcut ayarlardan içe aktar**'ı kullan.

**Senkron (Senkron sayfası).** Önce **Değişiklikleri önizle** ile neler olacağına bak. **Şimdi senkronla** açık Claude pencerelerini kapatır; basmadan önce yazdıklarını tamamla.

**Ayarlar ve yardım.** **Ayarlar** sayfasından dili, profil klasörünü, `claude.exe` konumunu, Windows ile başlatmayı ve profil bazlı seçimi değiştirebilirsin. **Tanı** sayfasından raporu kopyalayabilir ya da **Sorun bildir**'i kullanabilirsin.

""")


fn = {'rolimons-auto-ad': rolimons_auto_ad, 'video-yakala': video_yakala,
      'battery-me': battery_me, 'claude-profiles': claude_profiles}.get(sys.argv[1])
if fn:
    fn()
