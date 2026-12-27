# HoloDock

[English](README.md) | **Türkçe**

GNOME için şeffaf, neon bir dock. Hep üstte durur ve senin seçtiğin ekranlarda görünür.

![HoloDock yeşil ve buz mavisi, ikonlar farenin altında büyüyor](docs/demo.gif)

## Kısaca

- Hacker yeşili, buz mavisi ya da seçtiğin herhangi bir renkte şeffaf cam panel
- Kapalı uygulamalar tema renginde hologram, açık olanlar kendi renginde
- Fare geçtikçe ikonlar büyür ve renklenir
- Tüm ekranlarda, sadece ana ekranda ya da tek tek seçtiğin ekranlarda
- Pencerelerin hep üstünde, ama onları kapatmadan
- Sol uçta küçük CPU ve RAM göstergesi
- GNOME'da sabitlediğin uygulamaları aynen kullanır
- Türkçe, İngilizce, Almanca ve Rusça; dil sistemden gelir

## Kurulum

Wayland üzerinde GNOME 49, 50 veya 51 gerekir (Fedora 43, 44 veya 45). sudo gerekmez.

```bash
git clone https://github.com/canyorg/holodock.git
bash holodock/install.sh
```

Sonra **oturumu kapatıp aç**. İki dock üst üste binmesin diye kurulum Dash to Dock, Dash to Panel ve benzerlerini kapatır.

**Güncelleme:** klasörde `git pull`, sonra `bash install.sh`, sonra oturumu kapatıp aç.

**Kaldırma:** `bash uninstall.sh`. Eski dock'unu da geri açar.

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

## Bilmen gerekenler

- Dock sadece alt kenarda durur.
- Otomatik gizlenme yok. Tam ekran pencerelerde gizlenir, istersen bunu ayarlardan kapatabilirsin.
- GNOME 49, 50 ve 51'de sanal ekranlarla test edildi. Senin bilgisayarında bir sorun görürsen `journalctl --user -b | grep -i holodock` çıktısıyla bir issue aç.

## Lisans

[MIT](LICENSE)
