# Planck-Labor – Plancksches Wirkungsquantum mit LEDs

Interaktive 3D-Lernseite im Voxel-Look zu unserem Physikprojekt „Bestimmung des Planckschen Wirkungsquantums mit LEDs“
(Klasse 12 – Tom, Tiedo, Alex, Lennard). Sie ergänzt unser Versuchsprotokoll.

## Starten

### Per Doppelklick (ohne Internet, ohne Server)

`offline.html` im Browser öffnen – fertig. Die Datei enthält alles: Code, three.js, KaTeX, Schriften und Messwerte.
`index.html` per Doppelklick geht auch; sie leitet automatisch auf `offline.html` weiter.
Man kann `offline.html` auch allein weitergeben (USB-Stick, E-Mail).

### Mit lokalem Server (zum Entwickeln)

```bash
cd planck-led
python -m http.server 8000      # oder: npx http-server -p 8000
```

Dann `http://localhost:8000` öffnen. Hier werden die einzelnen Dateien geladen – Änderungen sind nach dem Neuladen sofort sichtbar.

## Auf GitHub Pages veröffentlichen

1. Alles auf den Branch `main` bringen (Pull Request mergen).
2. Auf GitHub im Repository: **Settings → Pages**.
3. Bei **Build and deployment**: Source **Deploy from a branch**, Branch **main**, Ordner **/ (root)** → **Save**.
4. Nach ein bis zwei Minuten ist die Seite erreichbar unter
   `https://<benutzername>.github.io/<repository>/planck-led/`
   (für dieses Repository also `https://tjstea.github.io/Main-One/planck-led/`).

Es ist kein Build-Schritt nötig: GitHub Pages liefert `index.html` mit den einzelnen Dateien aus.
Alle Bibliotheken liegen in `lib/`, es wird nichts von fremden Servern geladen.

## Unsere Messwerte eintragen

Die Werte stehen in `data/messwerte.json`. **Im Moment sind es Platzhalter** – sie sind aus dem Literaturwert
von h berechnet und deshalb auf der Seite deutlich als „Beispielwerte“ markiert.

```json
{
  "platzhalter": false,
  "kriterium": "Strom I = 10 µA",
  "strom_kriterium_uA": 10,
  "vorwiderstand_ohm": 220,
  "messungen": [
    { "farbe": "rot",   "lambda_nm": 630, "U_s_V": 1.97 },
    { "farbe": "gelb",  "lambda_nm": 590, "U_s_V": 2.10 },
    { "farbe": "gruen", "lambda_nm": 525, "U_s_V": 2.36 },
    { "farbe": "blau",  "lambda_nm": 470, "U_s_V": 2.64 }
  ]
}
```

- Eigene Werte eintragen und `"platzhalter"` auf `false` setzen – dann verschwindet der Hinweis.
- Farben: `rot`, `gelb`, `gruen`, `blau`. Dezimalpunkt verwenden (`1.97`, nicht `1,97`).
- **Optional: Messunsicherheiten** je Messung mit `"U_s_fehler_V"` (z. B. `0.03`) und `"lambda_fehler_nm"` (z. B. `10`).
  Dann zeigt das Diagramm Fehlerbalken und die Tabelle die Werte mit ±.
  Ab drei Messpunkten berechnet die Seite außerdem die statistische Unsicherheit Δh aus der Streuung der Punkte um die Gerade.
- Danach **`offline.html` neu bauen** (siehe unten), sonst zeigt die Doppelklick-Version noch die alten Werte.

## Nach Änderungen: offline.html neu bauen

Nötig nach jeder Änderung an Code, Texten (`js/content.js`) oder Messwerten. Einmalig [Node.js](https://nodejs.org) installieren, dann:

```bash
cd planck-led
npm install        # nur beim ersten Mal
npm run offline    # schreibt offline.html neu
```

## Was die Seite kann

- **Versuchsaufbau in 3D:** Netzgerät, Steckbrett, Vorwiderstand, LED, Amperemeter, Voltmeter, Kabel, Smartphone mit phyphox,
  LED-Sortiment. Drehen, zoomen, verschieben; Bauteil anklicken → Info-Panel mit Funktion, „Warum brauchen wir das?“, Merksatz und Formel.
- **Versuch steuern (Simulation):**
  - Station 1 „Stromkreis“: Netzgerät-Spannung, Vorwiderstand (100/220/330 Ω oder „ohne“ → LED brennt durch), Polung und LED-Farbe
    einstellen; Voltmeter, Amperemeter und Lichtsensor ablesen; U_s beim Kriterium 10 µA notieren; Kennlinie zeichnen.
  - Station 2 „Gitter“: Gitter (300/600 Linien/mm) und Abstand L wählen, Maxima am Maßstab ablesen, λ berechnen.
- **Blick in die LED:** pn-Übergang mit Elektronen, Löchern, Raumladungszone und Photonen; Spannungs-Slider; Bändermodell.
- **Unsere Messung:** Tabelle, Diagramm U_s über f mit Ausgleichsgerade (lineare Regression), h und Abweichung vom Literaturwert, Fehlerquellen.
- **Mini-Quiz** (5 Fragen), **geführte Tour**, **Startbildschirm**.
- **Barrierearm:** Alles ist auch per Tastatur erreichbar (Menü → Bauteile), Esc schließt Panels und Dialoge.

> **Wichtig:** Die Werte im Panel „Versuch steuern“ sind **berechnet (Simulation)**, keine Messdaten. Sie gehören nicht als
> Messergebnis ins Protokoll. Das Rechenmodell steht in `js/sim.js`.

## Projektstruktur

```
planck-led/
├── index.html            Seite (lädt die Module einzeln – für Server/GitHub Pages)
├── offline.html          automatisch erzeugt: alles in einer Datei (Doppelklick)
├── style.css
├── data/messwerte.json   unsere Messwerte (derzeit Platzhalter)
├── js/
│   ├── main.js           Szene, Kamera, Auswahl, Übergänge
│   ├── content.js        ALLE Texte (Panels, Quiz, Tour) – hier korrigieren!
│   ├── voxel.js          Voxel-Hilfsfunktion voxel(x, y, z, farbe) + Outline
│   ├── sim.js            Rechenmodell des virtuellen Versuchs
│   ├── versuch.js        Panel „Versuch steuern“
│   ├── messung.js        Bereich „Unsere Messung“ (Regression)
│   ├── quiz.js, tour.js, ui.js, display.js, textsprite.js
│   └── scene/            ein Modul pro Bauteil (led.js, netzgeraet.js, …, mikro.js, gitterstation.js)
├── lib/                  three.js, KaTeX, Schriften (lokale Kopien, Lizenzen beigelegt)
└── tools/build-offline.mjs
```

## Getestet

Chromium (Chrome/Edge) auf Desktop-Breite und Handy-Breite (390 px), per Doppelklick und über einen Server – ohne Konsolenfehler.
Firefox und Safari wurden nicht getestet.

## Lizenzen der Bibliotheken

three.js (MIT), KaTeX (MIT), Schriften „Press Start 2P“ und „Nunito“ (SIL Open Font License) – siehe Dateien in `lib/`.
