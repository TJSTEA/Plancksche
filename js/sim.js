// Rechenmodell für den virtuellen Versuch (SIMULATION – keine Messdaten!)
//
// LED als Diode nach der Shockley-Gleichung:  I(U) = I_s · (e^(U / (n·U_T)) − 1)
// I_s wird so gewählt, dass bei U = U_s genau der Kriteriumsstrom (z. B. 10 µA) fließt.
// Stromkreis: U₀ = U_LED + I · R  (Innenwiderstände der Messgeräte vernachlässigt)

export const N_UT = 0.052; // n · U_T in V (Idealitätsfaktor n ≈ 2, U_T ≈ 26 mV bei Raumtemperatur)
export const I_NENN = 0.02; // 20 mA: typischer Nennstrom einer 5-mm-LED
export const I_DEFEKT = 0.04; // ab 40 mA brennt die LED im Modell durch

/** Strom durch die LED (A) bei der Spannung U (V) direkt an der LED */
export function diodenstrom(U, Us, iKrit) {
  const Is = iKrit / Math.expm1(Us / N_UT);
  return Is * Math.expm1(U / N_UT);
}

/**
 * Löst den Stromkreis Netzgerät → Vorwiderstand → LED.
 * @param {number} U0 Spannung am Netzgerät (V)
 * @param {number} R Vorwiderstand (Ω), 0 = ohne
 * @param {number} Us Schwellenspannung der LED (V)
 * @param {number} iKrit Kriteriumsstrom (A)
 * @param {boolean} sperr true = LED in Sperrrichtung gepolt
 * @returns {{U_LED: number, I: number}}
 */
export function stromkreis(U0, R, Us, iKrit, sperr = false) {
  if (sperr) {
    // In Sperrrichtung fließt nur der winzige Sperrstrom – praktisch 0
    return { U_LED: -U0, I: diodenstrom(-U0, Us, iKrit) };
  }
  if (R <= 0) return { U_LED: U0, I: diodenstrom(U0, Us, iKrit) };
  // U_LED + R·I(U_LED) = U0 → Bisektion (die linke Seite steigt monoton)
  let lo = 0;
  let hi = U0;
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2;
    if (mid + R * diodenstrom(mid, Us, iKrit) > U0) hi = mid;
    else lo = mid;
  }
  const U_LED = (lo + hi) / 2;
  return { U_LED, I: diodenstrom(U_LED, Us, iKrit) };
}

/** Helligkeit 0…1 für die Darstellung (logarithmisch, wie das Auge wahrnimmt) */
export function helligkeit(I) {
  if (!(I > 1e-6)) return 0;
  return Math.min(1, Math.log10(I / 1e-6) / 4.3);
}

/** Simulierte Beleuchtungsstärke am Handy-Sensor (lx): proportional zum Strom + Umgebungslicht mit Rauschen */
export function beleuchtung(I) {
  const umgebung = 0.3 + (Math.random() - 0.5) * 0.3;
  return Math.max(0, 50_000 * Math.max(0, I)) + umgebung; // 50 lx pro mA
}

/** Gitter: Ablenkwinkel der Maxima k-ter Ordnung (rad) oder null, wenn es sie nicht gibt */
export function beugungswinkel(k, lambdaNm, linienProMm) {
  const g = 1e-3 / linienProMm; // Gitterkonstante in m
  const s = (k * lambdaNm * 1e-9) / g;
  return Math.abs(s) < 1 ? Math.asin(s) : null;
}
