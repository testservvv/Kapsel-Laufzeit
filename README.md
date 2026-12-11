# Richtwirkung aus Laufzeiten

Interaktive Lernseite zu zwei Richtmikrofon-Bauformen, die ihre Richtwirkung aus Laufzeitunterschieden gewinnen.

- **Nierenkapsel mit Laufzeitglied:** Querschnitt einer Druckgradientenkapsel. Ein Impuls oder Dauerton trifft aus wählbarer Richtung auf Membran und rückwärtige Öffnung, das Laufzeitglied hinter der Membran verzögert den Schall von hinten. Dazu ein Zeitdiagramm (außen/innen), der Wegunterschied, das RC-Ersatzschaltbild und das Polardiagramm, umschaltbar auf Superniere, Hyperniere und Acht.
- **Interferenzrohr-Mikrofon:** Rohr mit seitlichen, bedämpften Schlitzen vor der Kapsel. Die Teilwellen laufen im Rohr zur Kapsel; Zeigerdiagramm, Richtcharakteristik in dB und Rohrdämpfung über der Frequenz. Einfallswinkel, Frequenz und Rohrlänge sind einstellbar.

Reines HTML, CSS und JavaScript ohne Build-Schritt und ohne Abhängigkeiten. Nur die Schrift *Figtree* wird von Google Fonts geladen; ohne Netz greift die Systemschrift.

## Starten

`index.html` direkt im Browser öffnen oder einen lokalen Server nutzen:

```bash
git clone https://github.com/testservvv/Kapsel-Laufzeit.git
cd Kapsel-Laufzeit
python3 -m http.server 8000
# danach http://localhost:8000 aufrufen
```

## Aufbau

```
index.html        Seite mit beiden Kapiteln
css/style.css     Gestaltung, Farben für hell und dunkel, Layout
js/common.js      gemeinsame Helfer: Farben, Zahlenformat, Zeichnen, Animationsschleife
js/niere.js       Nierenkapsel: Szene, Zeitdiagramm, Wegunterschied, Polardiagramm
js/rohr.js        Interferenzrohr: Szene, Zeigerdiagramm, Polardiagramm in dB, Frequenzgang
```

Die Skripte sind klassische Skripte (keine ES-Module), damit die Seite auch per Doppelklick ohne Server läuft. `common.js` stellt `window.Mic` bereit und muss zuerst geladen werden. Jedes Kapitel animiert nur, solange es im Bild ist.

## Physikalisches Modell

**Nierenkapsel** (Zeit in d/c, d = akustisch wirksamer Abstand zwischen Membran und Öffnung)

- Ankunft vorn `tF = −½ · cos θ`, an der Öffnung `tR = +½ · cos θ`
- Ankunft hinten nach dem Laufzeitglied `tH = tR + τi`
- Versatz `Δt = d/c · cos θ + τi`; Niere `τi = d/c`, Superniere `0,577 · d/c`, Hyperniere `⅓ · d/c`, Acht `0`
- Bei tiefen Frequenzen ist die Membrankraft proportional zu Δt, die Empfindlichkeit also `(τi/τa + cos θ) / (τi/τa + 1)` mit `τa = d/c`

**Interferenzrohr** (Zeit in L/c, L = Rohrlänge)

- 24 Einlässe (23 Schlitze und die vordere Öffnung) bei `x_i = i/24` vor der Kapsel
- Verzögerung der Teilwelle i an der Kapsel `t_i = x_i · (1 − cos θ)`
- Rohrfaktor `R = |Σ exp(−j · 2π · f · t_i)| / 24`; für dicht liegende Schlitze gilt näherungsweise `R = |sin X / X|` mit `X = π · L/λ · (1 − cos θ)`
- Die erste Nullstelle erreicht 180° bei `f = c / (2L)`; darunter bestimmt die Kapsel (meist Super- oder Hyperniere) die Richtwirkung

Vereinfachungen: ebene Wellen ohne Beugung, ideale Verzögerung statt RC-Netzwerk, gleich starke Rohr-Einlässe ohne Verluste und Reflexionen, c = 343 m/s.

## Mit GitHub Pages veröffentlichen

Nach dem Push unter *Settings → Pages* als Quelle den Branch `main` und den Ordner `/ (root)` wählen. Die Seite braucht keinen Build.

## Quellen

- Shure: [Das passende Richtrohrmikrofon finden](https://www.shure.com/de-CH/insights/das-passende-richtrohrmikrofon-finden)
- Sound On Sound: [How do shotgun mics work?](https://www.soundonsound.com/sound-advice/q-how-do-shotgun-mics-work)
