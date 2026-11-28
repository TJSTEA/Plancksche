// Geführte Tour: fliegt Bauteil für Bauteil ab (Netzgerät → Widerstand → LED → Messgeräte →
// in die LED → Bändermodell → Messung). Texte stehen in content.js (TOUR).
import { TOUR } from './content.js';

/**
 * @param {object} api  Funktionen aus main.js
 * @param {(id: string) => void} api.select
 * @param {() => string} api.welt  'labor' | 'mikro'
 * @param {() => Promise<void>} api.betreteMikro
 * @param {() => Promise<void>} api.verlasseMikro
 * @param {(mode: string) => void} api.setzeAnsicht
 * @param {(U: number) => void} api.setzeSpannung
 * @param {() => number} api.us  Schwellenspannung der eingesetzten LED
 * @param {() => void} api.oeffneMessung
 * @param {() => void} api.goHome
 */
export function createTour(api) {
  const bar = document.getElementById('tour-bar');
  const schritt = document.getElementById('tour-schritt');
  const text = document.getElementById('tour-text');
  const btnZurueck = document.getElementById('tour-zurueck');
  const btnWeiter = document.getElementById('tour-weiter');

  const labor = (id) => ({
    welt: 'labor',
    text: TOUR[id],
    run: () => api.select(id),
  });
  const SCHRITTE = [
    labor('netzgeraet'),
    labor('widerstand'),
    labor('led'),
    labor('amperemeter'),
    labor('voltmeter'),
    {
      welt: 'mikro',
      text: TOUR.mikro,
      run: () => {
        api.setzeAnsicht('pn');
        api.setzeSpannung(Math.round((api.us() + 0.3) * 100) / 100);
        api.select('raumladungszone');
      },
    },
    {
      welt: 'mikro',
      text: TOUR.band,
      run: () => {
        api.setzeAnsicht('band');
        api.select('bandluecke');
      },
    },
    { welt: 'labor', text: TOUR.messung, run: () => api.goHome(), ende: true },
  ];

  let index = -1;
  let busy = false;

  async function gehe(i) {
    if (busy || i < 0 || i >= SCHRITTE.length) return;
    busy = true;
    index = i;
    const s = SCHRITTE[i];
    schritt.textContent = `Tour · Schritt ${i + 1} von ${SCHRITTE.length}`;
    text.textContent = s.text;
    btnZurueck.disabled = i === 0;
    btnWeiter.textContent = s.ende ? 'Messung öffnen →' : 'Weiter →';
    bar.hidden = false;
    try {
      if (s.welt === 'mikro' && api.welt() !== 'mikro') await api.betreteMikro();
      if (s.welt === 'labor' && api.welt() !== 'labor') await api.verlasseMikro();
      s.run();
    } finally {
      busy = false;
    }
  }

  function beenden() {
    if (index < 0) return;
    index = -1;
    bar.hidden = true;
  }

  btnZurueck.addEventListener('click', () => gehe(index - 1));
  btnWeiter.addEventListener('click', () => {
    if (SCHRITTE[index]?.ende) {
      beenden();
      api.oeffneMessung();
    } else gehe(index + 1);
  });
  document.getElementById('tour-ende').addEventListener('click', () => {
    beenden();
    api.goHome();
  });

  return {
    start: () => gehe(0),
    beenden,
    get aktiv() {
      return index >= 0;
    },
    get busy() {
      return busy;
    },
  };
}
