import GLib from 'gi://GLib';

// Source text → [Turkish, German, Russian]. The system language decides.
const STRINGS = {
    "Trash": [
        "Çöp kutusu",
        "Papierkorb",
        "Корзина",
    ],
    "Applications": [
        "Uygulamalar",
        "Anwendungen",
        "Приложения",
    ],
    "Which screen?": [
        "Hangi ekranda?",
        "Auf welchem Bildschirm?",
        "На каком экране?",
    ],
    "All screens": [
        "Tüm ekranlar",
        "Alle Bildschirme",
        "Все экраны",
    ],
    "Primary screen only": [
        "Sadece ana ekran",
        "Nur Hauptbildschirm",
        "Только основной экран",
    ],
    "Screen": [
        "Ekran",
        "Bildschirm",
        "Экран",
    ],
    "Colour": [
        "Renk",
        "Farbe",
        "Цвет",
    ],
    "Hacker green": [
        "Hacker yeşili",
        "Hacker-Grün",
        "Хакерский зелёный",
    ],
    "Ice blue": [
        "Buz mavisi",
        "Eisblau",
        "Ледяной синий",
    ],
    "Graphite": [
        "Siyah-gri",
        "Graphit",
        "Графит",
    ],
    "Pick a colour…": [
        "Renk seç…",
        "Farbe wählen…",
        "Выбрать цвет…",
    ],
    "Any colour you like": [
        "İstediğin herhangi bir renk",
        "Jede beliebige Farbe",
        "Любой цвет на ваш вкус",
    ],
    "HoloDock settings…": [
        "HoloDock ayarları…",
        "HoloDock-Einstellungen…",
        "Настройки HoloDock…",
    ],
    "Open": [
        "Aç",
        "Öffnen",
        "Открыть",
    ],
    "Empty trash…": [
        "Çöpü boşalt…",
        "Papierkorb leeren…",
        "Очистить корзину…",
    ],
    "Could not open the trash": [
        "Çöp kutusu açılamadı",
        "Papierkorb konnte nicht geöffnet werden",
        "Не удалось открыть корзину",
    ],
    "Could not empty the trash": [
        "Çöp boşaltılamadı",
        "Papierkorb konnte nicht geleert werden",
        "Не удалось очистить корзину",
    ],
    "Appearance": [
        "Görünüm",
        "Aussehen",
        "Внешний вид",
    ],
    "Glass darkness (%)": [
        "Cam koyuluğu (%)",
        "Glas-Tönung (%)",
        "Затемнение стекла (%)",
    ],
    "0 is fully transparent": [
        "0 tamamen şeffaf",
        "0 ist völlig durchsichtig",
        "0 — полностью прозрачно",
    ],
    "Icons": [
        "İkonlar",
        "Symbole",
        "Значки",
    ],
    "Icon style": [
        "İkon stili",
        "Symbolstil",
        "Стиль значков",
    ],
    "Smart": [
        "Akıllı",
        "Intelligent",
        "Умный",
    ],
    "Always in colour": [
        "Hep renkli",
        "Immer farbig",
        "Всегда цветные",
    ],
    "Always hologram": [
        "Hep hologram",
        "Immer Hologramm",
        "Всегда голограмма",
    ],
    "Smart: open apps in colour, closed ones as holograms": [
        "Akıllı: açık uygulamalar renkli, kapalılar hologram",
        "Intelligent: offene Apps farbig, geschlossene als Hologramm",
        "Умный: открытые в цвете, закрытые голограммой",
    ],
    "Icon size": [
        "İkon boyutu",
        "Symbolgröße",
        "Размер значков",
    ],
    "Shrinks by itself when it does not fit": [
        "Sığmazsa kendiliğinden küçülür",
        "Wird kleiner, wenn der Platz nicht reicht",
        "Уменьшается, если не помещается",
    ],
    "Magnification (%)": [
        "Büyüme (%)",
        "Vergrößerung (%)",
        "Увеличение (%)",
    ],
    "Under the pointer. 100 turns it off": [
        "Fareyle üstüne gelince. 100 = kapalı",
        "Unter dem Mauszeiger. 100 = aus",
        "Под курсором. 100 — выключено",
    ],
    "Details": [
        "Detaylar",
        "Details",
        "Детали",
    ],
    "Light and lightning": [
        "Işık ve elektrik",
        "Licht und Strom",
        "Свет и ток",
    ],
    "A light and an electric current take turns along the top edge": [
        "Üst kenardan sırayla bir ışık, bir elektrik akımı geçer",
        "Ein Licht und ein Stromstoß laufen abwechselnd über die Oberkante",
        "По верхнему краю по очереди пробегают свет и электрический ток",
    ],
    "CPU / RAM gauge": [
        "CPU / RAM göstergesi",
        "CPU-/RAM-Anzeige",
        "Индикатор CPU / RAM",
    ],
    "At the left end of the dock": [
        "Dock'un sol ucunda",
        "Am linken Ende des Docks",
        "На левом конце дока",
    ],
    "Screens": [
        "Ekranlar",
        "Bildschirme",
        "Экраны",
    ],
    "Show on": [
        "Göster",
        "Anzeigen auf",
        "Показывать",
    ],
    "On all screens": [
        "Tüm ekranlarda",
        "Auf allen Bildschirmen",
        "На всех экранах",
    ],
    "On the primary screen only": [
        "Sadece ana ekranda",
        "Nur auf dem Hauptbildschirm",
        "Только на основном экране",
    ],
    "On the screens I pick": [
        "Seçtiğim ekranlarda",
        "Auf ausgewählten Bildschirmen",
        "На выбранных экранах",
    ],
    "Pick screens": [
        "Ekran seç",
        "Bildschirme wählen",
        "Выбор экранов",
    ],
    "If none of them is connected, the dock moves to the primary screen.": [
        "Seçtiğin ekranlar takılı değilse dock ana ekrana geçer.",
        "Ist keiner davon angeschlossen, wechselt das Dock zum Hauptbildschirm.",
        "Если ни один не подключён, док перейдёт на основной экран.",
    ],
    "Behaviour": [
        "Davranış",
        "Verhalten",
        "Поведение",
    ],
    "Keep windows clear of the dock": [
        "Pencereler dock'un altına girmesin",
        "Fenster nicht unter das Dock legen",
        "Не перекрывать окна доком",
    ],
    "When off, the dock floats above windows": [
        "Kapalıyken dock pencerelerin üstünde yüzer",
        "Wenn aus, schwebt das Dock über den Fenstern",
        "Если выключено, док парит над окнами",
    ],
    "Stay on top in fullscreen": [
        "Tam ekranda da üstte kal",
        "Auch im Vollbild oben bleiben",
        "Поверх полноэкранных окон",
    ],
    "Also visible over videos and games": [
        "Video ve oyunlarda da görünür",
        "Auch über Videos und Spielen sichtbar",
        "Виден поверх видео и игр",
    ],
    "Gap at the bottom": [
        "Alttan boşluk",
        "Abstand unten",
        "Отступ снизу",
    ],
};
const COLUMN = {tr: 0, de: 1, ru: 2};

export function t(text) {
    const lang = GLib.get_language_names()[0].slice(0, 2);
    return STRINGS[text]?.[COLUMN[lang]] ?? text;
}
