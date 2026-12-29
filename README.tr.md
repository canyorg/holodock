# HoloDock

[English](README.md) | **Türkçe** | [Deutsch](README.de.md) | [Русский](README.ru.md)

GNOME için şeffaf, neon bir dock. Hep üstte durur ve senin seçtiğin ekranlarda görünür.

![HoloDock yeşil, buz mavisi ve siyah-gri, ikonlar farenin altında büyüyor](docs/demo.gif)

![Dock'un üstünden geçen elektrik akımı](docs/current.gif)

## Kısaca

- Hacker yeşili, buz mavisi, siyah-gri ya da seçtiğin herhangi bir renkte şeffaf cam panel
- Kapalı uygulamalar tema renginde hologram, açık olanlar kendi renginde
- Fare geçtikçe ikonlar büyür ve renklenir
- Üst kenardan birkaç saniyede bir sırayla bir ışık, bir elektrik akımı geçer
- Tüm ekranlarda, sadece ana ekranda ya da tek tek seçtiğin ekranlarda
- Pencerelerin hep üstünde, ama onları kapatmadan
- Sol uçta küçük CPU ve RAM göstergesi
- GNOME'da sabitlediğin uygulamaları aynen kullanır
- Türkçe, İngilizce, Almanca ve Rusça; dil sistemden gelir

## Kurulum

Wayland üzerinde GNOME 49, 50 veya 51 gerekir (Fedora 43, 44 veya 45). sudo gerekmez.

**1.** İndir ve kur:

```bash
git clone https://github.com/canyorg/holodock.git
bash holodock/install.sh
```

**2.** **Oturumu kapatıp aç.** Dock gelmiş olacak.

İki dock üst üste binmesin diye kurulum Dash to Dock, Dash to Panel ve benzerlerini kapatır.

**Güncelleme:** indirdiğin klasöre girip çalıştır

```bash
cd holodock
git pull
bash install.sh
```

Sonra oturumu kapatıp aç.

**Kaldırma:** eski dock'unu da geri açar.

```bash
bash uninstall.sh
```

## Kullanım

| Ne yaparsan | Ne olur |
| --- | --- |
| Tıkla | Uygulamayı açar, öne getirir ya da küçültür |
| Birden fazla pencere varken tekrar tıkla | Sıradaki pencereye geçer |
| Orta tık veya Ctrl + tık | Yeni pencere açar |
| İkon üstünde tekerlek | Pencereler arasında gezer |
| İkona sağ tık | Sabitle, sabitlemeyi kaldır, kapat |
| İkonu sürükle | Sırayı değiştirir ya da açık uygulamayı sabitler |
| Dock'un boş yerine sağ tık | Ekran, renk ve ayarlar |

Seçtiğin ekranlardan hiçbiri takılı değilse dock ana ekrana geçer, kaybolmaz.

## Rengi değiştirme

Dock'un boş bir yerine sağ tıkla ve **Hacker yeşili**, **Buz mavisi** ya da **Siyah-gri**'yi seç. **Renk seç…** bir palet açar, oradan istediğin rengi alabilirsin. Değişiklik anında görünür.

![Üç tema](docs/themes.png)

## Ayarlar

Dock'un boş bir yerine sağ tıkla, **HoloDock ayarları…**'nı seç.

- **Görünüm:** renk, cam koyuluğu, ikon boyutu, büyüme, ikon stili, ışık ve elektrik, CPU / RAM göstergesi, çöp kutusu
- **Ekranlar:** dock'un nerede çıkacağı, pencerelerin altına girip girmeyeceği, tam ekranda görünüp görünmeyeceği, alttan boşluk

## Bilmen gerekenler

- Dock sadece alt kenarda durur.
- Otomatik gizlenme yok. Tam ekran pencerelerde gizlenir, istersen bunu ayarlardan kapatabilirsin.
- Panel şeffaf olduğu için duvar kâğıdı rengini biraz etkiler. Daha net bir renk için **Cam koyuluğu**'nu artır.
- Bir sorun görürsen `journalctl --user -b | grep -i holodock` çıktısıyla bir issue aç.

## Lisans

[MIT](LICENSE)
