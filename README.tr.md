# SaleScope

[English](README.md) · **Türkçe**

Roblox avatar ürünü satışların, hem kendinin hem gruplarının, küçük bir tarayıcı penceresinde: bugün, son 7 ve 30 gün, ürün ürün ve son alanlarla birlikte.

> Resmî olmayan bir projedir, Roblox ile bağlantısı yoktur. Görsellerde örnek veriler kullanılmıştır.

![Genel görünüm](docs/overview-tr.png)

## İçindekiler

[Özellikler](#özellikler) · [Gereksinimler](#gereksinimler) · [Kurulum](#kurulum) · [Kullanım](#kullanım) · [Bildirimler](#bildirimler) · [Güncelleme](#güncelleme) · [Kaldırma](#kaldırma) · [Sorun giderme](#sorun-giderme) · [Gizlilik](#gizlilik)

## Özellikler

- Bugün, 7 gün ve bir ay için kazanç ve satış adedi, önceki dönemle karşılaştırmalı.
- Kazanılan Robux ya da satış adedi grafiği. 7 günlük görünümde önceki hafta kesik çizgiyle çizilir.
- Mağazandaki her ürünün kendi sayıları, grafiği ve son alanları.
- Aynı anda birden çok kaynak: hesabın ve satışlarını görebildiğin gruplar.
- Her yeni satış ve ani artış için bildirim.
- Koyu ve açık tema. Türkçe dahil 10 dil.

## Gereksinimler

- Chromium tabanlı bir tarayıcı (Chrome, Edge, Brave, Opera vb.).
- Aynı tarayıcıda [roblox.com](https://www.roblox.com) oturumu açık olmalı.
- Grup satışları için: grubun sahibi olmalısın ya da rolünün gelir görme izni olmalı.
- Otomatik kurulum ve güncelleme Windows 10 veya 11 ister.

## Kurulum

### Windows (önerilen, kendini günceller)

1. [**SaleScope-Setup.cmd**](https://github.com/Defineci/salescope/releases/latest/download/SaleScope-Setup.cmd) dosyasını indirip çift tıkla. Windows uyarı gösterirse **Ek bilgi → Yine de çalıştır**. Yönetici izni gerekmez.
2. Kurulum eklentiyi `%USERPROFILE%\SaleScope\extension` klasörüne koyar, otomatik güncellemeyi kurar ve bu yolu panoya kopyalar.
3. `chrome://extensions` adresini aç (ya da `edge://extensions`, `brave://extensions`, `opera://extensions`).
4. **Geliştirici modu**nu aç, **Paketlenmemiş öğe yükle**'ye bas, yolu klasör kutusuna yapıştır ve onayla.
5. Simge araç çubuğunda kalsın diye yapboz parçası menüsünden SaleScope'u sabitle.

### Diğer sistemler (elle)

1. [salescope.zip](https://github.com/Defineci/salescope/releases/latest/download/salescope.zip) dosyasını indir.
2. Silmeyeceğin bir klasöre çıkart.
3. Yukarıdaki 3-5. adımlardaki gibi o klasörü yükle.

## Kullanım

### 1. Pencereyi aç

roblox.com'da giriş yap, sonra SaleScope simgesine tıkla. İlk açılışta mağazan ve son 60 günün satışları okunur; büyük mağazalarda biraz sürebilir.

Solda bu ayki, bugünkü ve 7 günlük kazancın görünür. **Kazanç / Satış** grafiği Robux ile satış adedi arasında değiştirir, **7 gün / Ay** dönemi değiştirir. Tek bir günü okumak için grafiğin üzerine gel. Sağdaki listede her ürünün 30 günlük satış ve kazancı vardır.

### 2. Tek bir ürüne bak

Listeden bir ürüne ya da **Son alanlar** altındaki bir satıra tıkla.

![Ürün sayfası](docs/item-tr.png)

O ürünün sayıları, grafiği ve son alanları açılır. Sağ üstteki iki düğme ürünün Roblox mağaza sayfasını ve Creator Hub analizlerini açar. Sol üstteki ok toplam görünüme döner.

### 3. Hesapları seç

Üstteki isme tıklayıp hesabını ve gruplarını açıp kapat. Sayılar açık olanların toplamıdır. Yanındaki dairesel ok verileri yeniden yükler.

### 4. Ayarlar

![Ayarlar](docs/settings-tr.png)

Sürgü simgesi ayarları açar: tema, dil, iki bildirim anahtarı ve **Güncellemeyi denetle**.

## Bildirimler

| Bildirim | Ne zaman | Denetim sıklığı |
|---|---|---|
| Yeni satış | Bir ürünün satın alınınca. Aynı anda üçten fazlaysa tek bildirimde toplanır. | dakikada bir |
| Ani artış | Bir ürün 24 saatte en az 3 kez ve her zamanki günlük satışının en az 3 katı sattığında. Zil menüsünde de görünür. | 15 dakikada bir |

Eklentinin mağazanı tanıması için kurulumdan sonra pencereyi bir kez aç. Tarayıcının açık olması ve işletim sisteminde tarayıcı bildirimlerine izin verilmiş olması gerekir.

## Güncelleme

Windows kurulumunda bir zamanlanmış görev (`SaleScopeUpdate`) dakikada bir yeni sürüme bakar, dosyaları değiştirir ve eklenti kendini yeniden yükler. Elle kurulumda yeni zip'i eski klasörün üzerine çıkartıp eklentiler sayfasında yenile düğmesine bas.

## Kaldırma

1. Eklentiler sayfasından SaleScope'u kaldır.
2. Komut İstemi'nde `schtasks /delete /tn SaleScopeUpdate /f` çalıştır.
3. `%USERPROFILE%\SaleScope` klasörünü sil.

## Sorun giderme

| Sorun | Çözüm |
|---|---|
| "roblox.com'da giriş yapıp tekrar dene." | Aynı tarayıcı profilinde roblox.com'a giriş yapıp pencereyi yeniden aç. |
| "Manifest file is missing or unreadable" | Doğrudan `manifest.json` içeren klasörü seç. |
| Bir grup görünmüyor | Rolünün grup gelirini görme izni olmalı. |
| "Yüklenemedi (HTTP 429)" | Roblox istekleri sınırlıyor. Birkaç dakika bekleyip yenile. |
| Bildirim gelmiyor | Ayarlardaki anahtarları ve işletim sistemindeki bildirim iznini kontrol et. |

## Gizlilik

SaleScope'un sunucusu ve analiz aracı yoktur. Satışların kendi oturumunla tarayıcın tarafından Roblox'tan okunur ve eklentide yerel olarak saklanır. Pencere ayrıca yazı tipini Google Fonts'tan yükler ve **Güncellemeyi denetle**'ye bastığında son sürümü `api.github.com` adresine sorar.

## Geliştiriciler için

Eklenti `extension/` klasöründe düz JavaScript'tir (Manifest V3). Sürüm çıkarmak için `extension/manifest.json` içindeki `version` değerini yükseltip `main`'e gönder.
