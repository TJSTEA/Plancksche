// Virtueller Versuch (SIMULATION): Bedienpanel „Versuch steuern“ mit
//   Station 1 – Stromkreis: U₀, Vorwiderstand, Polung, LED-Farbe → Messgeräte, Helligkeit, Kennlinie
//   Station 2 – Gitter: Linienzahl, Abstand L, LED-Farbe → Maxima auf dem Schirm, Rechenweg für λ
import { LED_FARBEN, VERSUCH_STATUS } from './content.js';
import { stromkreis, helligkeit, beleuchtung, I_NENN, I_DEFEKT } from './sim.js';
import { richText, whenKatex } from './ui.js';

const $ = (id) => document.getElementById(id);
const komma = (x, n = 2) => x.toFixed(n).replace('.', ',');

/** Stromstärke passend formatiert: Text fürs Display, Einheit, Text fürs Panel */
function formatStrom(I) {
  const a = Math.abs(I);
  if (a < 1e-3) {
    const v = (I * 1e6).toFixed(1);
    return { disp: v === '-0.0' ? '0.0' : v, unit: 'µA', text: `${komma(Math.abs(I) < 5e-8 ? 0 : I * 1e6, 1)} µA` };
  }
  const n = a < 0.01 ? 2 : 1;
  return { disp: (I * 1e3).toFixed(n), unit: 'mA', text: `${komma(I * 1e3, n)} mA` };
}

/**
 * @param {object} o
 * @param {() => {f: object, Us: number|null, lambdaNm: number, iKrit: number}} o.aktuell  Daten der eingesetzten LED
 * @param {(key: string) => void} o.setzeFarbe  LED wechseln (zentral in main.js)
 * @param {(station: string) => void} o.onStation  Kamera zur Station fliegen
 */
export function createVersuch({ led, psu, amp, volt, widerstand, phone, gitterStation, aktuell, setzeFarbe, onStation, toast }) {
  const st = {
    U0: 2.1,
    R: 220,
    sperr: false,
    defekt: false,
    I: 0,
    U_LED: 0,
    punkte: [],
    usSim: {},
    skala: 'lin',
    station: 'strom',
    linien: 600,
    L: 0.6,
    luxT: 0,
  };

  // ---------- DOM ----------
  const root = $('versuch-ui');
  const slider = $('u0-slider');
  slider.value = st.U0;

  const farbButtons = (container) =>
    container.replaceChildren(
      ...LED_FARBEN.map((f) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn farbe-btn';
        b.style.setProperty('--c', f.hex);
        b.dataset.key = f.key;
        b.setAttribute('aria-label', f.name);
        b.title = f.name;
        b.addEventListener('click', () => setzeFarbe(f.key));
        return b;
      }),
    );
  farbButtons($('vu-farben'));
  farbButtons($('g-farben'));

  // Auf dem Handy startet das Panel eingeklappt
  const toggle = $('vu-toggle');
  function setZu(zu) {
    root.classList.toggle('zu', zu);
    toggle.setAttribute('aria-expanded', String(!zu));
  }
  setZu(window.matchMedia('(max-width: 760px)').matches);
  toggle.addEventListener('click', () => setZu(!root.classList.contains('zu')));

  slider.addEventListener('input', () => {
    st.U0 = Number(slider.value);
    rechne();
  });
  for (const b of root.querySelectorAll('[data-du]'))
    b.addEventListener('click', () => {
      st.U0 = Math.min(5, Math.max(0, Math.round((st.U0 + Number(b.dataset.du)) * 100) / 100));
      slider.value = st.U0;
      rechne();
    });
  for (const b of $('r-seg').children)
    b.addEventListener('click', () => {
      st.R = Number(b.dataset.r);
      widerstand.setWert(st.R);
      rechne();
    });
  $('polung').addEventListener('click', () => {
    st.sperr = !st.sperr;
    rechne();
  });
  $('btn-neu').addEventListener('click', () => {
    // Sonst brennt die neue LED bei gleicher Einstellung sofort wieder durch
    st.U0 = 0;
    slider.value = 0;
    neueLED();
    toast.show('Neue LED eingesetzt – Netzgerät auf 0 V zurückgedreht.');
  });
  $('btn-punkt').addEventListener('click', () => {
    if (st.defekt) return;
    st.punkte.push({ U: st.U_LED, I: st.I, hex: aktuell().f.hex });
    zeichneKennlinie();
    $('kennlinie-box').open = true;
    toast.show(`Messpunkt ${st.punkte.length}: U = ${komma(st.U_LED)} V, I = ${formatStrom(st.I).text}`);
  });
  $('btn-loeschen').addEventListener('click', () => {
    st.punkte = [];
    zeichneKennlinie();
  });
  for (const b of root.querySelectorAll('[data-scale]'))
    b.addEventListener('click', () => {
      st.skala = b.dataset.scale;
      for (const x of root.querySelectorAll('[data-scale]')) x.setAttribute('aria-pressed', String(x === b));
      zeichneKennlinie();
    });
  $('btn-us').addEventListener('click', () => {
    const { f, iKrit } = aktuell();
    const lo = iKrit * 0.8;
    const hi = iKrit * 1.2;
    if (st.defekt || st.sperr || st.I < lo || st.I > hi) {
      toast.show(`Stell zuerst das Kriterium ein: I ≈ ${komma(iKrit * 1e6, 0)} µA (gerade ${formatStrom(st.I).text}).`);
      return;
    }
    st.usSim[f.key] = st.U_LED;
    zeichneTabelle();
    toast.show(`${f.name}: Uₛ = ${komma(st.U_LED)} V notiert (Simulation)`);
  });

  for (const b of root.querySelectorAll('[data-station]')) b.addEventListener('click', () => setStation(b.dataset.station, true));

  const lSlider = $('l-slider');
  lSlider.value = st.L;
  lSlider.addEventListener('input', () => {
    st.L = Number(lSlider.value);
    gitterRechnen();
  });
  for (const b of $('g-seg').children)
    b.addEventListener('click', () => {
      st.linien = Number(b.dataset.linien);
      gitterRechnen();
    });

  // ---------- Station 1: Stromkreis ----------
  function neueLED() {
    st.defekt = false;
    led.setDefekt(false);
    rechne();
  }

  function rechne() {
    const { Us, iKrit } = aktuell();
    const us = Us ?? 2.0;
    if (st.defekt) {
      // Durchgebrannte LED = unterbrochener Stromkreis
      st.I = 0;
      st.U_LED = st.sperr ? -st.U0 : st.U0;
    } else {
      const r = stromkreis(st.U0, st.R, us, iKrit, st.sperr);
      st.I = r.I;
      st.U_LED = r.U_LED;
      if (st.I > I_DEFEKT) {
        st.defekt = true;
        led.setDefekt(true);
        toast.show('LED durchgebrannt! Der Strom war viel zu groß – dafür gibt es den Vorwiderstand.');
        return rechne();
      }
    }
    // Anzeigen im 3D-Labor
    psu.setVoltage(st.U0);
    volt.setValue(st.U_LED.toFixed(2));
    const fi = formatStrom(st.I);
    amp.setValue(fi.disp, fi.unit);
    led.setLevel(helligkeit(st.I));

    // Panel
    $('u0-wert').textContent = `${komma(st.U0)} V`;
    $('mw-u').textContent = `${komma(st.U_LED)} V`;
    $('mw-i').textContent = fi.text;
    for (const b of $('r-seg').children) b.setAttribute('aria-pressed', String(Number(b.dataset.r) === st.R));
    $('polung').setAttribute('aria-pressed', String(st.sperr));
    $('polung').textContent = st.sperr ? 'Polung: Sperr' : 'Polung: Durchlass';
    $('btn-neu').hidden = !st.defekt;

    const lo = iKrit * 0.8;
    const hi = iKrit * 1.2;
    const [key, cls] = st.defekt
      ? ['defekt', 'bad']
      : st.sperr
        ? ['sperr', '']
        : st.I < 1e-7
          ? ['aus', '']
          : st.I < lo
            ? ['unter', '']
            : st.I <= hi
              ? ['kriterium', 'ok']
              : st.I <= I_NENN
                ? ['ueber', '']
                : ['nenn', 'warn'];
    const status = $('vu-status');
    if (status.dataset.key !== key) {
      status.dataset.key = key;
      status.textContent = VERSUCH_STATUS[key];
      status.className = `mikro-status ${cls}`;
    }
    zeichneKennlinie();
  }

  function zeichneTabelle() {
    const tbody = $('us-tabelle').tBodies[0];
    tbody.replaceChildren(
      ...LED_FARBEN.map((f) => {
        const tr = document.createElement('tr');
        const d = aktuell(f.key);
        const us = st.usSim[f.key];
        tr.innerHTML = `<td><span class="farbpunkt" style="--c:${f.hex}"></span>${f.kurzname}</td><td>${d.lambdaNm}</td><td>${us != null ? komma(us) : '–'}</td>`;
        return tr;
      }),
    );
  }

  const canvas = $('kennlinie');
  const g = canvas.getContext('2d');
  function zeichneKennlinie() {
    const W = canvas.width;
    const H = canvas.height;
    const m = { l: 78, r: 16, t: 16, b: 58 };
    const log = st.skala === 'log';
    const Umax = 3.5;
    const x = (U) => m.l + (U / Umax) * (W - m.l - m.r);
    const yLin = (I) => H - m.b - (I / 0.025) * (H - m.t - m.b);
    const yLog = (I) => H - m.b - ((Math.log10(Math.max(I, 1e-8)) + 8) / 7) * (H - m.t - m.b); // 10 nA … 100 mA
    const y = log ? yLog : yLin;
    g.fillStyle = '#0f1226';
    g.fillRect(0, 0, W, H);
    g.font = '18px Nunito, system-ui, sans-serif';
    g.fillStyle = '#c3c6dd';
    g.strokeStyle = '#3a4063';
    g.lineWidth = 1;
    // Gitterlinien + Beschriftung
    for (let U = 0; U <= Umax + 1e-9; U += 0.5) {
      g.beginPath();
      g.moveTo(x(U), m.t);
      g.lineTo(x(U), H - m.b);
      g.stroke();
      g.textAlign = 'center';
      g.fillText(komma(U, 1), x(U), H - m.b + 22);
    }
    const ticks = log ? [1e-8, 1e-7, 1e-6, 1e-5, 1e-4, 1e-3, 1e-2, 1e-1] : [0, 0.005, 0.01, 0.015, 0.02, 0.025];
    const tickText = (I) => (log ? (I >= 1e-3 ? `${I * 1e3} mA` : I >= 1e-6 ? `${Math.round(I * 1e6)} µA` : `${Math.round(I * 1e9)} nA`) : `${I * 1e3}`);
    g.textAlign = 'right';
    for (const I of ticks) {
      g.beginPath();
      g.moveTo(m.l, y(I));
      g.lineTo(W - m.r, y(I));
      g.stroke();
      g.fillText(tickText(I), m.l - 8, y(I) + 6);
    }
    g.textAlign = 'center';
    g.fillText('U_LED in V', (m.l + W - m.r) / 2, H - 12);
    g.save();
    g.translate(18, (m.t + H - m.b) / 2);
    g.rotate(-Math.PI / 2);
    g.fillText(log ? 'I (logarithmisch)' : 'I in mA', 0, 0);
    g.restore();
    // Kriterium 10 µA (nur logarithmisch sichtbar)
    if (log) {
      const { iKrit } = aktuell();
      g.setLineDash([8, 6]);
      g.strokeStyle = '#ffd23f';
      g.beginPath();
      g.moveTo(m.l, y(iKrit));
      g.lineTo(W - m.r, y(iKrit));
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#ffd23f';
      g.textAlign = 'left';
      g.fillText('Kriterium', m.l + 6, y(iKrit) - 6);
    }
    // Messpunkte
    const inPlot = (p) => p.U >= 0 && p.U <= Umax && (log ? p.I > 1e-8 : p.I <= 0.025);
    for (const p of st.punkte) {
      if (!inPlot(p)) continue;
      g.fillStyle = p.hex;
      g.fillRect(x(p.U) - 6, y(p.I) - 6, 12, 12);
      g.strokeStyle = '#0c0e1c';
      g.lineWidth = 2;
      g.strokeRect(x(p.U) - 6, y(p.I) - 6, 12, 12);
    }
    // aktueller Zustand
    const live = { U: st.U_LED, I: st.I };
    if (!st.defekt && inPlot(live)) {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 3;
      g.strokeRect(x(live.U) - 9, y(live.I) - 9, 18, 18);
    }
  }

  // ---------- Station 2: Gitter ----------
  let rechenLauf = 0;
  async function gitterRechnen() {
    const { f, lambdaNm } = aktuell();
    for (const b of $('g-seg').children) b.setAttribute('aria-pressed', String(Number(b.dataset.linien) === st.linien));
    $('l-wert').textContent = `${komma(st.L * 100, 0)} cm`;
    const { d1 } = gitterStation.setParams({ linien: st.linien, L: st.L, hex: f.hex, lambdaNm });
    const lauf = ++rechenLauf;
    await whenKatex();
    if (lauf !== rechenLauf) return;
    const box = $('g-rechnung');
    if (d1 == null || d1 > 0.6) {
      box.innerHTML = richText('Das Maximum 1. Ordnung liegt außerhalb des Schirms – verkleinere **L** oder nimm das Gitter mit **300 Linien/mm**.');
      return;
    }
    // Ablesen am Maßstab: auf 0,5 cm genau
    const dCm = Math.round(d1 * 200) / 2;
    const gUm = 1000 / st.linien;
    const tanA = dCm / 100 / st.L;
    const alpha = Math.atan(tanA);
    const lam = gUm * 1000 * Math.sin(alpha);
    const k = (v, n) => komma(v, n).replace(',', '{,}');
    box.innerHTML = [
      `<p>${richText(`Gitterkonstante: $g = \\frac{1\\,\\text{mm}}{${st.linien}} = ${k(gUm, 3)}\\,\\mu\\text{m}$`)}</p>`,
      `<p>${richText(`Abgelesen: $d = ${k(dCm, 1)}\\,\\text{cm}$, $\\;L = ${k(st.L * 100, 0)}\\,\\text{cm}$`)}</p>`,
      `<p>${richText(`$\\tan\\alpha_1 = \\frac{d}{L} = ${k(tanA, 3)} \\;\\Rightarrow\\; \\alpha_1 = ${k((alpha * 180) / Math.PI, 1)}^\\circ$`)}</p>`,
      `<p>${richText(`$\\lambda = g \\cdot \\sin\\alpha_1 = \\mathbf{${Math.round(lam)}\\,\\text{nm}}$`)}</p>`,
      `<p class="hinweis">Eingestellt ist ${lambdaNm} nm (Wert aus messwerte.json${aktuell().platzhalter ? ', Beispielwert' : ''}). Die kleine Abweichung entsteht durch das Ablesen auf 0,5 cm genau.</p>`,
    ].join('');
  }

  function setStation(name, fliegen) {
    st.station = name;
    for (const b of root.querySelectorAll('[data-station]')) b.setAttribute('aria-selected', String(b.dataset.station === name));
    $('vu-strom').hidden = name !== 'strom';
    $('vu-gitter').hidden = name !== 'gitter';
    if (name === 'gitter') gitterRechnen();
    if (fliegen) onStation(name);
  }

  // ---------- Laufend ----------
  function update(dt) {
    st.luxT -= dt;
    if (st.luxT <= 0) {
      st.luxT = 0.2; // 5 Messwerte pro Sekunde, wie ein echter Sensor
      const lux = beleuchtung(st.defekt ? 0 : st.I);
      phone.setLux(lux);
      $('mw-e').textContent = `${lux < 10 ? komma(lux, 1) : Math.round(lux)} lx`;
    }
  }

  /** Nach einem Farbwechsel (oder wenn die Messwerte geladen sind) alles neu berechnen */
  function refresh() {
    for (const c of [$('vu-farben'), $('g-farben')])
      for (const b of c.children) b.setAttribute('aria-pressed', String(b.dataset.key === aktuell().f.key));
    if (st.defekt) neueLED(); // neue LED eingesetzt
    rechne();
    zeichneTabelle();
    if (st.station === 'gitter') gitterRechnen();
  }

  widerstand.setWert(st.R);
  return {
    root,
    update,
    refresh,
    setStation,
    get station() {
      return st.station;
    },
    /** für Tests/Tour */
    setU0(U) {
      st.U0 = U;
      slider.value = U;
      rechne();
    },
    setR(R) {
      st.R = R;
      widerstand.setWert(R);
      rechne();
    },
    get zustand() {
      return { ...st };
    },
  };
}
