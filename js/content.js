// Alle Lerntexte – getrennt vom Code, damit ihr sie leicht korrigieren könnt.
// Formatierung: **fett** für Fachbegriffe (beim ersten Auftreten), $...$ für Formeln im Text (KaTeX).
// `formel` wird als abgesetzte Formel gerendert (KaTeX-Syntax).

export const PROJEKT = {
  titel: 'Plancksches Wirkungsquantum mit LEDs',
  klasse: 'Klasse 12',
  gruppe: ['Tom', 'Tiedo', 'Alex', 'Lennard'],
};

export const KONSTANTEN = {
  h: 6.626e-34, // J·s
  e: 1.602e-19, // C
  c: 2.998e8, // m/s
};

// Farben des LED-Sortiments (Anzeigefarbe im 3D-Modell). Messwerte stehen in data/messwerte.json.
// lambdaTyp: typische Wellenlänge – nur als Ersatz für die Darstellung, falls messwerte.json fehlt.
export const LED_FARBEN = [
  { key: 'rot', name: 'Rote LED', kurzname: 'Rot', hex: '#ff2a2a', lambdaTyp: 630 },
  { key: 'gelb', name: 'Gelbe LED', kurzname: 'Gelb', hex: '#ffc400', lambdaTyp: 590 },
  { key: 'gruen', name: 'Grüne LED', kurzname: 'Grün', hex: '#22dd55', lambdaTyp: 525 },
  { key: 'blau', name: 'Blaue LED', kurzname: 'Blau', hex: '#2f6bff', lambdaTyp: 470 },
];

// Statuszeile im Versuch-Panel (Station 1)
export const VERSUCH_STATUS = {
  defekt: 'LED durchgebrannt! Ohne passenden Vorwiderstand wurde der Strom viel zu groß.',
  sperr: 'Sperrrichtung: Es fließt praktisch kein Strom – die LED bleibt dunkel. (Echte LEDs vertragen in Sperrrichtung oft nur ca. 5 V.)',
  aus: 'Die LED sperrt noch. Erhöhe die Spannung am Netzgerät langsam.',
  unter: 'Es fließt ein winziger Strom – noch unter dem Kriterium von 10 µA.',
  kriterium: 'Kriterium erreicht (I ≈ 10 µA): Jetzt die LED-Spannung als Uₛ notieren!',
  ueber: 'Über dem Kriterium – der Strom steigt jetzt steil an.',
  nenn: 'Achtung: über dem Nennstrom von 20 mA – die LED wird überlastet und kann durchbrennen!',
};

// Statuszeile in der Mikro-Ansicht (je nach Spannung U im Vergleich zu U_s)
export const MIKRO_STATUS = {
  aus: 'Keine Spannung: Die Raumladungszone sperrt. Schieb den Regler nach rechts!',
  unter: 'U < Uₛ: Die Raumladungszone ist noch zu breit – kaum Rekombination, kein Licht.',
  schwelle: 'U ≈ Uₛ: Erste Rekombinationen – die LED beginnt zu leuchten.',
  ueber: 'U > Uₛ: Viele Rekombinationen – helles Licht, der Strom steigt stark an.',
};

export const BAUTEILE = {
  netzgeraet: {
    name: 'Regelbares Netzgerät',
    kurz: 'Netzgerät',
    funktion:
      'Das **Netzgerät** liefert eine einstellbare **Gleichspannung**. Wir drehen sie langsam hoch, ' +
      'bis die LED unser Kriterium erreicht – dann lesen wir $U_s$ ab.',
    warum:
      'In **Sperrrichtung** fließt fast kein Strom. In Durchlassrichtung bleibt er zuerst winzig und ' +
      'steigt ab $U_s$ etwa **exponentiell** an (**Diodenkennlinie**). Deshalb in kleinen Schritten regeln!',
    merksatz: 'Langsam hochdrehen: Kurz nach $U_s$ steigt der Strom sehr schnell an.',
  },
  steckbrett: {
    name: 'Steckbrett (Breadboard)',
    kurz: 'Steckbrett',
    funktion: 'Auf dem **Steckbrett** stecken wir die Schaltung ohne Löten zusammen und können Bauteile schnell tauschen.',
    warum:
      'Die fünf Löcher einer kurzen Reihe sind innen durch einen Metallstreifen **leitend verbunden**. ' +
      'Beine in derselben Reihe sind also verbunden. Der **Mittelsteg** trennt beide Hälften voneinander.',
    merksatz: 'Gleiche Reihe = verbunden. Andere Reihe = getrennt.',
  },
  widerstand: {
    name: 'Vorwiderstand',
    kurz: 'Widerstand',
    funktion:
      'Der **Vorwiderstand** (100–330 Ω) liegt in Reihe vor der LED. Farbringe: 100 Ω = braun-schwarz-braun, ' +
      '220 Ω = rot-rot-braun, 330 Ω = orange-orange-braun. Im Versuch-Panel kannst du ihn wechseln.',
    warum:
      'Oberhalb von $U_s$ steigt der LED-Strom sehr steil an. Schon eine kleine Spannungserhöhung könnte ' +
      'einen viel zu großen Strom verursachen und die LED zerstören. Der Widerstand **begrenzt den Strom**.',
    merksatz: 'Der Vorwiderstand schützt die LED vor Überstrom.',
    formel: 'I = \\frac{U_{\\text{ges}} - U_{\\text{LED}}}{R}',
  },
  amperemeter: {
    name: 'Amperemeter',
    kurz: 'Amperemeter',
    funktion:
      'Das **Amperemeter** misst die **Stromstärke** durch die LED. Damit prüfen wir das Strom-Kriterium ' +
      '(z. B. 10 µA). Es ist **in Reihe** geschaltet.',
    warum:
      'In einer **Reihenschaltung** fließt durch alle Bauteile derselbe Strom – das Messgerät muss also ' +
      'mitten im Stromkreis liegen. Sein **Innenwiderstand** ist sehr klein, damit es den Strom kaum verändert.',
    merksatz: 'Strom misst man in Reihe.',
  },
  voltmeter: {
    name: 'Voltmeter',
    kurz: 'Voltmeter',
    funktion:
      'Das **Voltmeter** misst die Spannung direkt an der LED – also $U_s$. Es ist **parallel** zur LED geschaltet.',
    warum:
      'Parallel geschaltete Bauteile haben dieselbe Spannung. Am Netzgerät wäre der Spannungsabfall am ' +
      'Vorwiderstand mit drin. Der **Innenwiderstand** des Voltmeters ist sehr groß, damit kaum Strom an der LED vorbeifließt.',
    merksatz: 'Spannung misst man parallel.',
  },
  kabel: {
    name: 'Verkabelung',
    kurz: 'Kabel',
    funktion:
      'Die Kabel bilden einen geschlossenen **Stromkreis**: Netzgerät (+) → Vorwiderstand → Amperemeter → ' +
      'LED → zurück zum Netzgerät (−). Das Voltmeter hängt parallel an der LED.',
    warum:
      'Rot markiert die Plus-Seite, Schwarz die Rückleitung. Die LED muss in **Durchlassrichtung** stecken: ' +
      'langes Bein (**Anode**) Richtung Pluspol, abgeflachte Seite (**Kathode**) Richtung Minuspol.',
    merksatz: 'Amperemeter in Reihe, Voltmeter parallel.',
  },
  smartphone: {
    name: 'Smartphone mit phyphox',
    kurz: 'phyphox',
    funktion:
      'Das Smartphone misst mit der App **phyphox** und seinem **Lichtsensor** die Helligkeit direkt an der LED.',
    warum:
      '„Leuchtet gerade sichtbar“ ist **subjektiv**: Die Wahrnehmungsschwelle schwankt je nach Person, ' +
      'Umgebungslicht und LED-Farbe. Ein festes Kriterium – ein Sensorwert oder ein fester Strom ' +
      '(z. B. 10 µA) – ist **objektiver** und wiederholbar.',
    merksatz: 'Ein festes Messkriterium verkleinert eine wichtige Fehlerquelle.',
  },
  gitter: {
    name: 'Beugungsgitter',
    kurz: 'Gitter',
    funktion:
      'Mit dem **Beugungsgitter** bestimmen wir die **Wellenlänge** $\\lambda$ des LED-Lichts – falls keine Herstellerangaben vorliegen.',
    warum:
      'Für jede LED brauchen wir $f = c/\\lambda$. Das Gitter lenkt Licht je nach Wellenlänge unterschiedlich ' +
      'stark ab. Aus dem Winkel $\\alpha_k$ des $k$-ten Maximums und der **Gitterkonstante** $g$ folgt $\\lambda$.',
    merksatz: 'Rotes Licht wird stärker abgelenkt als blaues.',
    formel: 'g \\cdot \\sin\\alpha_k = k \\cdot \\lambda',
  },
  ledauswahl: {
    name: 'LED-Sortiment',
    kurz: 'LED-Sortiment',
    funktion:
      'Wir messen **mehrere Farben**. Jede Farbe entsteht durch ein anderes **Halbleitermaterial** mit ' +
      'anderer **Bandlücke**. Klicke eine LED an, um sie einzusetzen.',
    warum:
      'Für die Gerade $U_s(f)$ brauchen wir mehrere Messpunkte – aus einer einzigen LED lässt sich keine ' +
      'Steigung und damit kein $h$ bestimmen.',
    merksatz: 'Je kürzer die Wellenlänge (blau), desto größer die Photonenenergie – und desto höher $U_s$.',
    formel: 'E = h \\cdot f = \\frac{h \\cdot c}{\\lambda}',
  },
  led: {
    name: 'Leuchtdiode (LED)',
    kurz: 'LED',
    funktion:
      'Die **LED** ist unser Messobjekt. Sie ist eine **Halbleiterdiode**: In **Durchlassrichtung** ' +
      'rekombinieren **Elektronen** aus dem **n-Gebiet** mit **Löchern** im **p-Gebiet** am ' +
      '**pn-Übergang**. Die frei werdende Energie wird als **Photon** abgegeben.',
    warum:
      'Jede LED-Farbe hat ihre eigene **Schwellenspannung** $U_s$. Messen wir $U_s$ für mehrere ' +
      'Farben mit bekannter Frequenz $f$, können wir daraus $h$ bestimmen.',
    merksatz: 'Die Energie, die ein Elektron beim Rekombinieren abgibt, steckt im Photon.',
    formel: 'e \\cdot U_s = h \\cdot f, \\qquad f = \\frac{c}{\\lambda}',
  },

  // ---------- Station 2: Gitterversuch ----------
  spaltlampe: {
    name: 'LED hinter Spalt',
    kurz: 'LED + Spalt',
    funktion:
      'Die LED beleuchtet einen schmalen **Spalt**. So entsteht eine schmale Lichtquelle, deren Bild auf dem ' +
      'Schirm gut abzulesen ist.',
    warum:
      'Ein breiter Lichtfleck würde die Maxima verschmieren. Wechselst du die LED-Farbe, ändert sich der ' +
      'Ablenkwinkel – daran sieht man, dass jede Farbe eine andere **Wellenlänge** hat.',
    merksatz: 'Schmaler Spalt → schmale, gut ablesbare Maxima.',
  },
  schirm: {
    name: 'Schirm mit Maßstab',
    kurz: 'Schirm',
    funktion:
      'Auf dem **Schirm** erscheinen die **Hauptmaxima**: in der Mitte das 0. Maximum, links und rechts ' +
      'symmetrisch die Maxima 1. Ordnung. Am Maßstab liest man ihren Abstand $d$ zur Mitte ab.',
    warum:
      'Aus $d$ und dem Abstand $L$ zwischen Gitter und Schirm folgt der Winkel: $\\tan\\alpha_1 = d/L$. LEDs ' +
      'senden kein einfarbiges Licht aus, darum sind die Maxima etwas **verbreitert** – man liest die Mitte ab.',
    merksatz: 'Großes L wählen: Dann wird d größer und der Ablesefehler relativ kleiner.',
    formel: '\\tan\\alpha_1 = \\frac{d}{L}, \\qquad \\lambda = g \\cdot \\sin\\alpha_1',
  },

  // ---------- Mikro-Ebene: Blick in die LED ----------
  pgebiet: {
    name: 'p-Gebiet',
    kurz: 'p-Gebiet',
    funktion:
      'Das **p-Gebiet** ist mit **Akzeptoren** dotiert (**p-Dotierung**). Akzeptor-Atome haben ein ' +
      'Außenelektron weniger als das Atom, das sie im Kristall ersetzen – so entstehen **Löcher**, die sich wie positive Ladungen bewegen.',
    warum:
      'Die Löcher sind die Partner der Elektronen: Erst wenn ein Elektron in ein Loch fällt ' +
      '(**Rekombination**), wird Energie frei. Das p-Gebiet ist mit dem Pluspol (**Anode**) verbunden.',
    merksatz: 'p-Typ = Akzeptoren = Löcherüberschuss.',
  },
  ngebiet: {
    name: 'n-Gebiet',
    kurz: 'n-Gebiet',
    funktion:
      'Das **n-Gebiet** ist mit **Donatoren** dotiert (**n-Dotierung**). Donator-Atome haben ein ' +
      'Außenelektron mehr als das ersetzte Atom; es kann sich fast frei bewegen – es gibt einen **Elektronenüberschuss**.',
    warum:
      'Diese freien Elektronen liefern die Energie für das Licht. Der Minuspol (**Kathode**) drückt in ' +
      'Durchlassrichtung ständig neue Elektronen nach.',
    merksatz: 'n-Typ = Donatoren = Elektronenüberschuss.',
  },
  raumladungszone: {
    name: 'Raumladungszone',
    kurz: 'Raumladungszone',
    funktion:
      'An der Grenze wandern Elektronen ins p-Gebiet und Löcher ins n-Gebiet und rekombinieren. Zurück ' +
      'bleiben ortsfeste, geladene Atomrümpfe (− und +): die **Raumladungszone**, fast ohne freie Ladungsträger.',
    warum:
      'Ihr elektrisches Feld wirkt als **Sperre**. Die äußere Spannung muss sie erst weit genug abbauen – ' +
      'erst ab der **Schwellenspannung** $U_s$ fließt nennenswert Strom und die LED leuchtet.',
    merksatz: 'Mehr Spannung in Durchlassrichtung → schmalere Raumladungszone.',
  },
  elektron: {
    name: 'Elektron',
    kurz: 'Elektron',
    funktion:
      '**Elektronen** (blaue Würfel) sind negative **Ladungsträger**. Die freien Elektronen kommen aus dem ' +
      'n-Gebiet; in Durchlassrichtung treibt die Spannung sie zum pn-Übergang.',
    warum:
      'Ein freies Elektron im **Leitungsband** hat mehr Energie als ein gebundenes im **Valenzband**. Beim ' +
      'Rekombinieren gibt es genau diese Differenz ab – als Photon.',
    merksatz: 'Elektron fällt in ein Loch → Energie wird als Licht frei.',
  },
  loch: {
    name: 'Loch (Defektelektron)',
    kurz: 'Loch',
    funktion:
      'Ein **Loch** (Hohlwürfel) ist ein fehlendes Elektron im Kristall. Rückt ein Nachbarelektron nach, ' +
      'wandert das Loch weiter – es verhält sich wie eine **positive Ladung**.',
    warum:
      'Ohne Löcher könnten die Elektronen nicht „herunterfallen“: Ein Loch ist ein freier Platz im ' +
      '**Valenzband**. Die Löcher kommen aus dem p-Gebiet.',
    merksatz: 'Loch = fehlendes Elektron = positive Ladung.',
  },
  photon: {
    name: 'Photon',
    kurz: 'Photon',
    funktion:
      'Ein **Photon** ist ein Lichtteilchen mit der Energie $E = h \\cdot f$. Die Farbe der LED wird durch ' +
      'die **Bandlücke** ihres Materials bestimmt.',
    warum:
      'Nur **direkte Halbleiter** (z. B. GaAs, GaN) geben die Energie beim Rekombinieren effizient als ' +
      'Licht ab. In **indirekten Halbleitern** wie Silizium wird sie fast nur als Wärme frei – darum ' +
      'leuchten Silizium-Dioden praktisch nicht (und wenn, dann schwach im Infraroten).',
    merksatz: 'Große Bandlücke → energiereiches, blaues Licht.',
    formel: 'E = h \\cdot f \\approx e \\cdot U_s',
  },
  bandluecke: {
    name: 'Bändermodell & Bandlücke',
    kurz: 'Bandlücke',
    funktion:
      'Im **Bändermodell** liegen die erlaubten Energien der Elektronen in **Bändern**: unten das fast volle ' +
      '**Valenzband**, oben das **Leitungsband**. Dazwischen liegt die **Bandlücke** $E_g$ ohne erlaubte Zustände.',
    warum:
      'Bei **Halbleitern** ist die Lücke klein genug, dass Ladungsträger sie überwinden können. Fällt ein ' +
      'Elektron vom Leitungs- ins Valenzband, entsteht ein Photon mit $h \\cdot f \\approx E_g$.',
    merksatz: 'Blau = größte Bandlücke, Rot = kleinste.',
    formel: 'h \\cdot f \\approx E_g \\approx e \\cdot U_s',
  },
};

// ---------- Startbildschirm ----------
export const START = {
  text:
    'Erkunde unseren Versuchsaufbau in 3D, stell Spannung und Vorwiderstand selbst ein, zoom in die LED ' +
    'hinein – und bestimme daraus das **Plancksche Wirkungsquantum** $h$.',
};

// ---------- Bereich „Unsere Messung“ ----------
export const MESSUNG = {
  platzhalterHinweis:
    'Beispielwerte – noch nicht unsere Messung! Die $U_s$-Werte sind aus dem Literaturwert von $h$ berechnet. ' +
    'Darum liegt die Abweichung hier bei fast 0 % – mit echten Messwerten wird sie größer.',
  simHinweis:
    'Simulation: Das sind deine im virtuellen Versuch notierten Werte – berechnet, nicht gemessen.',
  auswertung:
    'Trägt man $U_s$ über $f$ auf, liegen die Punkte näherungsweise auf einer Geraden. Aus $e \\cdot U_s = h \\cdot f$ ' +
    'folgt $U_s = \\frac{h}{e} \\cdot f$ – die **Steigung** ist also $h/e$, und damit $h = e \\cdot \\text{Steigung}$. ' +
    'Echte Messpunkte liegen meist auf einer etwas verschobenen Geraden (Achsenabschnitt ≠ 0). Deshalb wird die Gerade ' +
    '**nicht durch den Ursprung gezwungen** – für $h$ zählt nur die Steigung.',
  fehlerquellen: [
    'Das Kriterium „LED leuchtet“ ist **subjektiv** – ein fester Strom (z. B. 10 µA) oder der Lichtsensor ist objektiver.',
    'LEDs leuchten nicht einfarbig: Die **Wellenlänge** hat eine Breite von etwa 20–30 nm, Herstellerangaben sind Nennwerte.',
    'Das Modell $e \\cdot U_s = h \\cdot f$ ist **vereinfacht**: Im Halbleiter geht Energie verloren, die Schwellenspannung ist nicht exakt $E_g/e$.',
    'Messgeräte haben eine begrenzte **Genauigkeit** (Ablesen, Auflösung des Displays).',
    'Schaltung: Der kleine Strom durch das Voltmeter fließt mit durch das Amperemeter. Bei 10 MΩ Innenwiderstand sind das ' +
      'bei 2 V etwa 0,2 µA – beim Kriterium 10 µA rund **2 %** Fehler im Strom.',
  ],
};

// ---------- Mini-Quiz ----------
export const QUIZ = [
  {
    frage: 'Wozu dient der Vorwiderstand vor der LED?',
    antworten: ['Er schützt die LED vor einem zu großen Strom.', 'Er macht die LED heller.', 'Er misst die Spannung an der LED.', 'Er ändert die Farbe der LED.'],
    richtig: 0,
    erklaerung: 'Oberhalb von $U_s$ steigt der Strom etwa exponentiell an. Der Widerstand begrenzt ihn, sonst brennt die LED durch.',
  },
  {
    frage: 'Wie muss das Voltmeter geschaltet werden, um $U_s$ zu messen?',
    antworten: ['In Reihe mit der LED', 'Parallel zur LED', 'Parallel zum Vorwiderstand', 'Direkt am Amperemeter'],
    richtig: 1,
    erklaerung: 'Parallel geschaltete Bauteile haben dieselbe Spannung – so misst das Voltmeter genau die Spannung an der LED.',
  },
  {
    frage: 'Welche LED hat die größte Schwellenspannung?',
    antworten: ['Rot', 'Gelb', 'Grün', 'Blau'],
    richtig: 3,
    erklaerung: 'Blaues Licht hat die größte Frequenz, also die größte Photonenenergie $h \\cdot f$ – und damit das größte $U_s$.',
  },
  {
    frage: 'Wie erhält man $h$ aus dem Diagramm $U_s$ über $f$?',
    antworten: ['$h$ = Achsenabschnitt', '$h$ = Steigung ÷ $e$', '$h = e \\cdot$ Steigung', '$h = f \\div U_s$ des ersten Messpunkts'],
    richtig: 2,
    erklaerung: 'Aus $e \\cdot U_s = h \\cdot f$ folgt $U_s = \\frac{h}{e} f$. Die Steigung ist $h/e$, also ist $h = e \\cdot$ Steigung.',
  },
  {
    frage: 'Warum ist ein fester Strom (z. B. 10 µA) ein besseres Kriterium als „die LED leuchtet gerade sichtbar“?',
    antworten: [
      'Weil die LED sonst durchbrennt',
      'Weil er objektiv und wiederholbar ist – die Wahrnehmung ist von Person zu Person verschieden',
      'Weil man dann kein Voltmeter braucht',
      'Weil sich dadurch die Wellenlänge ändert',
    ],
    richtig: 1,
    erklaerung: 'Die Wahrnehmungsschwelle ist subjektiv und hängt von Person, Umgebungslicht und LED-Farbe ab – eine wichtige Fehlerquelle.',
  },
];

// ---------- Geführte Tour ----------
// Jeder Schritt: Text für die Tour-Leiste. Die Aktionen (Kamera, Ansicht) stehen in js/tour.js.
export const TOUR = {
  netzgeraet: 'Mit dem Netzgerät stellen wir die Spannung ein. Probier es im Panel „Versuch steuern“ aus!',
  widerstand: 'Der Vorwiderstand begrenzt den Strom. Tipp: Stell im Panel „ohne“ ein und dreh auf – was passiert?',
  led: 'Die LED ist unser Messobjekt. Jede Farbe hat ihre eigene Schwellenspannung Uₛ.',
  amperemeter: 'Das Amperemeter misst den Strom – in Reihe. Bei 10 µA ist unser Kriterium erreicht.',
  voltmeter: 'Das Voltmeter misst die Spannung direkt an der LED – parallel. Dort lesen wir Uₛ ab.',
  mikro: 'Wir sind in der LED! Oberhalb von Uₛ rekombinieren Elektronen und Löcher – dabei entstehen Photonen.',
  band: 'Im Bändermodell fällt ein Elektron über die Bandlücke. Die frei werdende Energie ist h·f.',
  messung: 'Zum Schluss: Aus Uₛ und f aller LEDs ergibt sich eine Gerade – ihre Steigung liefert h.',
};
