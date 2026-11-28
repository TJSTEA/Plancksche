// Bereich „Unsere Messung“: Tabelle, Diagramm U_s über f mit Ausgleichsgerade, h und Abweichung.
// Die Regression wird hier selbst berechnet (kein Chart-Framework nötig).
import { KONSTANTEN, LED_FARBEN, MESSUNG } from './content.js';
import { richText, whenKatex } from './ui.js';

const komma = (x, n = 2) => x.toFixed(n).replace('.', ',');

/** Lineare Regression y = m·x + b (Methode der kleinsten Quadrate) */
export function regression(xs, ys) {
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  const m = sxy / sxx;
  const b = my - m * mx;
  const r2 = syy > 0 ? (sxy * sxy) / (sxx * syy) : 1;
  // Standardfehler der Steigung (statistische Unsicherheit aus der Streuung der Punkte, ab 3 Punkten)
  let sm = null;
  if (n >= 3) {
    let ssr = 0;
    for (let i = 0; i < n; i++) ssr += (ys[i] - (m * xs[i] + b)) ** 2;
    sm = Math.sqrt(ssr / (n - 2) / sxx);
  }
  return { m, b, r2, sm };
}

/** Zahl als a,bc · 10^k für KaTeX */
function wiss(x, n = 3) {
  const k = Math.floor(Math.log10(Math.abs(x)));
  const a = x / 10 ** k;
  return `${a.toFixed(n).replace('.', '{,}')} \\cdot 10^{${k}}`;
}

/**
 * @param {object} o
 * @param {HTMLDialogElement} o.dialog
 * @param {() => object|null} o.messdaten   Inhalt von messwerte.json
 * @param {() => Record<string, number>} o.simWerte  im virtuellen Versuch notierte U_s (key → V)
 */
export function createMessung({ dialog, messdaten, simWerte }) {
  const body = dialog.querySelector('#messung-body');
  let quelle = 'messung';
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());

  function punkte() {
    const d = messdaten();
    if (quelle === 'simulation') {
      const sim = simWerte();
      return LED_FARBEN.filter((f) => sim[f.key] != null).map((f) => {
        const lam = d?.messungen?.find((m) => m.farbe === f.key)?.lambda_nm ?? f.lambdaTyp;
        return { f, lambda: lam, U: sim[f.key] };
      });
    }
    return (d?.messungen ?? [])
      .map((m) => ({ f: LED_FARBEN.find((x) => x.key === m.farbe), lambda: m.lambda_nm, U: m.U_s_V, dU: m.U_s_fehler_V ?? null, dLambda: m.lambda_fehler_nm ?? null }))
      .filter((p) => p.f);
  }

  async function render() {
    await whenKatex();
    const d = messdaten();
    const simAnzahl = Object.keys(simWerte()).length;
    const pts = punkte().map((p) => ({
      ...p,
      freq: KONSTANTEN.c / (p.lambda * 1e-9),
      // Δf = c · Δλ / λ²
      dFreq: p.dLambda != null ? (KONSTANTEN.c * p.dLambda * 1e-9) / (p.lambda * 1e-9) ** 2 : null,
    }));
    const mitFehler = pts.some((p) => p.dU != null || p.dFreq != null);

    const hinweis =
      quelle === 'simulation'
        ? `<p class="warnbox simbox">${richText(MESSUNG.simHinweis)}</p>`
        : d?.platzhalter
          ? `<p class="warnbox">${richText(MESSUNG.platzhalterHinweis)}</p>`
          : '';

    const umschalter = `
      <div class="mikro-row" role="group" aria-label="Datenquelle">
        <span class="lbl">Daten:</span>
        <div class="seg">
          <button type="button" class="btn" data-quelle="messung" aria-pressed="${quelle === 'messung'}">Unsere Messung</button>
          <button type="button" class="btn" data-quelle="simulation" aria-pressed="${quelle === 'simulation'}" ${simAnzahl < 2 ? 'disabled title="Notiere im Versuch-Panel mindestens 2 U_s-Werte"' : ''}>Simulation (${simAnzahl} Werte)</button>
        </div>
      </div>`;

    const zeilen = pts
      .map(
        (p) => `<tr><td><span class="farbpunkt" style="--c:${p.f.hex}"></span>${p.f.kurzname}</td>` +
          `<td>${p.lambda}${p.dLambda != null ? ` ± ${p.dLambda}` : ''}</td>` +
          `<td>${komma(p.freq / 1e14, 3)}${p.dFreq != null ? ` ± ${komma(p.dFreq / 1e14, 3)}` : ''}</td>` +
          `<td>${komma(p.U)}${p.dU != null ? ` ± ${komma(p.dU)}` : ''}</td></tr>`,
      )
      .join('');
    const tabelle = `
      <table class="sim-tabelle">
        <caption>Messwerte ${quelle === 'simulation' ? '(Simulation)' : d?.platzhalter ? '(Beispielwerte)' : ''}</caption>
        <thead><tr><th scope="col">Farbe</th><th scope="col">λ (nm)</th><th scope="col">f (10<sup>14</sup> Hz)</th><th scope="col">U<sub>s</sub> (V)</th></tr></thead>
        <tbody>${zeilen || '<tr class="leer"><td colspan="4">Keine Werte vorhanden</td></tr>'}</tbody>
      </table>`;

    let ergebnis = `<p>${richText('Für eine Gerade werden mindestens **zwei** Messpunkte gebraucht.')}</p>`;
    let reg = null;
    if (pts.length >= 2) {
      reg = regression(
        pts.map((p) => p.freq),
        pts.map((p) => p.U),
      );
      const h = KONSTANTEN.e * reg.m;
      const abw = ((h - KONSTANTEN.h) / KONSTANTEN.h) * 100;
      ergebnis = [
        `<p>${richText(`Steigung: $m = \\frac{\\Delta U_s}{\\Delta f} = ${wiss(reg.m)}\\;\\text{V·s}$`)}</p>`,
        `<p class="h-wert">${richText(`$h = e \\cdot m = ${wiss(KONSTANTEN.e)}\\,\\text{C} \\cdot ${wiss(reg.m)}\\,\\text{V·s} = \\mathbf{${wiss(h)}\\;J{\\cdot}s}$`)}</p>`,
        reg.sm != null
          ? `<p>${richText(`Statistische Unsicherheit (aus der Streuung der Punkte um die Gerade): $\\Delta h = e \\cdot \\Delta m = ${wiss(KONSTANTEN.e * reg.sm, 2)}\\;\\text{J·s}$`)}</p>`
          : '',
        `<p>${richText(`Literaturwert: $h = ${wiss(KONSTANTEN.h)}\\;\\text{J·s}$ → Abweichung: **${komma(Math.abs(abw), 1)} %** ${abw >= 0 ? '(zu groß)' : '(zu klein)'}`)}</p>`,
        `<p>${richText(`Bestimmtheitsmaß der Geraden: $R^2 = ${reg.r2.toFixed(4).replace('.', '{,}')}$`)}</p>`,
      ].join('');
    }

    const konstanten = `
      <div class="konstanten">
        <h3>Konstanten (Literaturwerte)</h3>
        <p>${richText(`Plancksches Wirkungsquantum: $h = ${wiss(KONSTANTEN.h)}\\;\\text{J·s}$`)}</p>
        <p>${richText(`Elementarladung: $e = ${wiss(KONSTANTEN.e)}\\;\\text{C}$`)}</p>
        <p>${richText(`Lichtgeschwindigkeit: $c = ${wiss(KONSTANTEN.c)}\\;\\text{m/s}$`)}</p>
      </div>`;
    const fehlerHinweis = mitFehler
      ? ''
      : `<p class="hinweis-klein">${richText('Tipp: Tragt ihr in „messwerte.json“ Unsicherheiten ein (**U_s_fehler_V**, **lambda_fehler_nm**), erscheinen hier Fehlerbalken.')}</p>`;

    body.innerHTML = `
      ${hinweis}
      ${umschalter}
      <h3>Auswertung</h3>
      <p>${richText(MESSUNG.auswertung)}</p>
      <div class="messung-grid">
        ${tabelle}
        <div class="diagramm">
          <canvas width="760" height="460" role="img" aria-label="Diagramm: Schwellenspannung U_s über der Frequenz f mit Ausgleichsgerade. Die Werte stehen in der Tabelle."></canvas>
          <div class="tooltip" hidden></div>
          <div class="legende"><span class="lg-punkt">Messpunkte (Farbe = LED)</span><span class="lg-linie">Ausgleichsgerade</span></div>
        </div>
      </div>
      ${fehlerHinweis}
      <div class="ergebnis">${ergebnis}</div>
      ${konstanten}
      <h3>Fehlerquellen</h3>
      <ul class="fehler">${MESSUNG.fehlerquellen.map((t) => `<li>${richText(t)}</li>`).join('')}</ul>`;

    for (const b of body.querySelectorAll('[data-quelle]'))
      b.addEventListener('click', () => {
        quelle = b.dataset.quelle;
        render();
      });
    zeichne(body.querySelector('canvas'), body.querySelector('.tooltip'), pts, reg);
  }

  function zeichne(canvas, tip, pts, reg) {
    const g = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const m = { l: 86, r: 24, t: 20, b: 70 };
    const fs = pts.map((p) => p.freq / 1e14);
    const us = pts.map((p) => p.U);
    const x0 = Math.floor((Math.min(4.5, ...fs) - 0.2) * 2) / 2;
    const x1 = Math.ceil((Math.max(6.5, ...fs) + 0.2) * 2) / 2;
    const y0 = Math.floor((Math.min(1.8, ...us) - 0.2) * 5) / 5;
    const y1 = Math.ceil((Math.max(2.8, ...us) + 0.2) * 5) / 5;
    const X = (f) => m.l + ((f - x0) / (x1 - x0)) * (W - m.l - m.r);
    const Y = (u) => H - m.b - ((u - y0) / (y1 - y0)) * (H - m.t - m.b);

    g.fillStyle = '#0f1226';
    g.fillRect(0, 0, W, H);
    g.font = '20px Nunito, system-ui, sans-serif';
    g.lineWidth = 1;
    g.strokeStyle = '#2b3052';
    g.fillStyle = '#c3c6dd';
    g.textAlign = 'center';
    for (let f = x0; f <= x1 + 1e-9; f += 0.5) {
      g.beginPath();
      g.moveTo(X(f), m.t);
      g.lineTo(X(f), H - m.b);
      g.stroke();
      g.fillText(komma(f, 1), X(f), H - m.b + 26);
    }
    g.textAlign = 'right';
    for (let u = y0; u <= y1 + 1e-9; u += 0.2) {
      g.beginPath();
      g.moveTo(m.l, Y(u));
      g.lineTo(W - m.r, Y(u));
      g.stroke();
      g.fillText(komma(u, 1), m.l - 10, Y(u) + 7);
    }
    g.textAlign = 'center';
    g.fillText('Frequenz f in 10¹⁴ Hz', (m.l + W - m.r) / 2, H - 16);
    g.save();
    g.translate(22, (m.t + H - m.b) / 2);
    g.rotate(-Math.PI / 2);
    g.fillText('Schwellenspannung Uₛ in V', 0, 0);
    g.restore();

    // Ausgleichsgerade (2 px, Akzentfarbe)
    if (reg) {
      g.save();
      g.beginPath();
      g.rect(m.l, m.t, W - m.l - m.r, H - m.t - m.b);
      g.clip();
      g.strokeStyle = '#ffd23f';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(X(x0), Y(reg.m * x0 * 1e14 + reg.b));
      g.lineTo(X(x1), Y(reg.m * x1 * 1e14 + reg.b));
      g.stroke();
      g.restore();
    }
    // Messpunkte: Quadrate in LED-Farbe mit Ring in Hintergrundfarbe + direkte Beschriftung
    const hit = [];
    // Fehlerbalken (falls Unsicherheiten eingetragen sind)
    g.strokeStyle = '#c3c6dd';
    g.lineWidth = 2;
    for (const p of pts) {
      const px = X(p.freq / 1e14);
      const py = Y(p.U);
      const kappe = (x1, y1, x2, y2) => {
        g.beginPath();
        g.moveTo(x1, y1);
        g.lineTo(x2, y2);
        g.stroke();
      };
      if (p.dU != null) {
        const a = Y(p.U + p.dU);
        const b = Y(p.U - p.dU);
        kappe(px, a, px, b);
        kappe(px - 6, a, px + 6, a);
        kappe(px - 6, b, px + 6, b);
      }
      if (p.dFreq != null) {
        const a = X((p.freq - p.dFreq) / 1e14);
        const b = X((p.freq + p.dFreq) / 1e14);
        kappe(a, py, b, py);
        kappe(a, py - 6, a, py + 6);
        kappe(b, py - 6, b, py + 6);
      }
    }
    for (const p of pts) {
      const px = X(p.freq / 1e14);
      const py = Y(p.U);
      g.fillStyle = '#0f1226';
      g.fillRect(px - 10, py - 10, 20, 20);
      g.fillStyle = p.f.hex;
      g.fillRect(px - 7, py - 7, 14, 14);
      g.fillStyle = '#f3f1ea';
      g.textAlign = 'left';
      g.fillText(p.f.kurzname, px + 14, py + 22);
      hit.push({ px, py, p });
    }

    // Tooltip beim Überfahren eines Punktes
    const onMove = (e) => {
      const r = canvas.getBoundingClientRect();
      const sx = W / r.width;
      const mx = (e.clientX - r.left) * sx;
      const my = (e.clientY - r.top) * sx;
      const nah = hit.find((h) => Math.hypot(h.px - mx, h.py - my) < 22);
      if (!nah) {
        tip.hidden = true;
        return;
      }
      const p = nah.p;
      tip.innerHTML = `<b>${p.f.name}</b><br>λ = ${p.lambda}${p.dLambda != null ? ` ± ${p.dLambda}` : ''} nm · f = ${komma(p.freq / 1e14, 3)}·10¹⁴ Hz<br>U<sub>s</sub> = ${komma(p.U)}${p.dU != null ? ` ± ${komma(p.dU)}` : ''} V`;
      tip.style.left = `${nah.px / sx}px`;
      tip.style.top = `${nah.py / sx}px`;
      tip.hidden = false;
    };
    canvas.onpointermove = onMove;
    canvas.onpointerdown = onMove;
    canvas.onpointerleave = () => (tip.hidden = true);
  }

  return {
    open() {
      render();
      if (!dialog.open) dialog.showModal();
    },
  };
}
