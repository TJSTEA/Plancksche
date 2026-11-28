// 2D-Oberfläche: Info-Panel, Namensschild, Bauteil-Liste
let katex = null;
// KaTeX wird nachgeladen; fällt das CDN aus, wird die Formel als Text angezeigt.
const katexReady = import('katex')
  .then((m) => (katex = m.default ?? m))
  .catch(() => null);

/** Promise, die erfüllt ist, sobald KaTeX geladen ist (oder endgültig fehlt) */
export const whenKatex = () => katexReady;

const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function tex(src, displayMode) {
  if (!katex) return `<code>${esc(src)}</code>`;
  return katex.renderToString(src, { displayMode, throwOnError: false, output: 'htmlAndMathml' });
}

/** Mini-Markup aus content.js: **fett** und $Formel$ */
export function richText(src) {
  return src
    .split(/(\$[^$]+\$)/g)
    .map((part) =>
      part.startsWith('$') && part.endsWith('$')
        ? tex(part.slice(1, -1), false)
        : esc(part).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'),
    )
    .join('');
}

export class InfoPanel {
  constructor(root, { onBack }) {
    this.root = root;
    this.root.innerHTML = `
      <div class="panel-head">
        <h2 class="pixel" id="info-title" tabindex="-1"></h2>
        <button class="btn" type="button" data-back>← Zurück <kbd>Esc</kbd></button>
      </div>
      <div class="panel-body">
        <section>
          <h3>Funktion im Versuch</h3>
          <p data-f="funktion"></p>
        </section>
        <section>
          <h3>Warum brauchen wir das?</h3>
          <p data-f="warum"></p>
        </section>
        <div class="merksatz">
          <span class="pixel">Merksatz</span>
          <p data-f="merksatz"></p>
        </div>
        <div class="formel" data-f="formel"></div>
        <div class="panel-actions" data-actions></div>
      </div>`;
    this.root.querySelector('[data-back]').addEventListener('click', onBack);
    this.isOpen = false;
  }

  async open(entry, actions = []) {
    await katexReady;
    const $ = (k) => this.root.querySelector(`[data-f="${k}"]`);
    this.root.querySelector('#info-title').textContent = entry.name;
    $('funktion').innerHTML = richText(entry.funktion);
    $('warum').innerHTML = richText(entry.warum);
    $('merksatz').innerHTML = richText(entry.merksatz);
    $('formel').innerHTML = entry.formel ? tex(entry.formel, true) : '';
    $('formel').hidden = !entry.formel;

    const box = this.root.querySelector('[data-actions]');
    box.replaceChildren(
      ...actions.map(({ label, onClick }) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn btn-accent';
        b.textContent = label;
        b.addEventListener('click', onClick);
        return b;
      }),
    );
    box.hidden = actions.length === 0;

    this.root.hidden = false;
    this.root.scrollTop = 0;
    this.isOpen = true;
    requestAnimationFrame(() => this.root.classList.add('open'));
    this.root.querySelector('#info-title').focus({ preventScroll: true });
  }

  close() {
    this.isOpen = false;
    this.root.classList.remove('open');
    this.root.hidden = true;
  }

  /** Anteil des Bildes, der bei offenem Panel frei bleibt (schon vor dem Öffnen bekannt). */
  expectedFreeArea() {
    if (window.matchMedia('(max-width: 760px)').matches) return { w: 1, h: 0.45 };
    const pw = Math.min(420, window.innerWidth * 0.42) + 24;
    return { w: 1 - pw / window.innerWidth, h: 1 };
  }

  /** Wie viel Platz das Panel verdeckt – damit die Kamera das Bauteil im freien Bereich zentriert. */
  coverage() {
    if (!this.isOpen) return { x: 0, y: 0 };
    const r = this.root.getBoundingClientRect();
    const mobile = window.matchMedia('(max-width: 760px)').matches;
    return mobile ? { x: 0, y: r.height } : { x: r.width, y: 0 };
  }
}

export class Nameplate {
  constructor(el) {
    this.el = el;
  }
  show(text, x, y) {
    this.el.textContent = text;
    this.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -130%)`;
    this.el.hidden = false;
  }
  hide() {
    this.el.hidden = true;
  }
}

/** Tastatur-Alternative zum 3D-Klicken: Liste aller Bauteile als Buttons (wird je Ansicht neu gefüllt) */
export function fillComponentList(listEl, items, onSelect) {
  listEl.replaceChildren(
    ...items.map(({ id, name }) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-list';
      b.dataset.id = id;
      b.textContent = name;
      b.addEventListener('click', () => onSelect(id, b));
      li.append(b);
      return li;
    }),
  );
}

/** Auf-/Zuklappen der Liste; startet eingeklappt, damit sie die Szene nicht verdeckt */
export function initListToggle(listEl, toggleEl) {
  toggleEl.setAttribute('aria-expanded', 'false');
  listEl.hidden = true;
  toggleEl.addEventListener('click', () => {
    const open = toggleEl.getAttribute('aria-expanded') !== 'true';
    toggleEl.setAttribute('aria-expanded', String(open));
    listEl.hidden = !open;
  });
}

/** Kurze Meldung unten (z. B. „Rote LED eingesetzt“), wird auch von Screenreadern vorgelesen */
export class Toast {
  constructor(el) {
    this.el = el;
    this.timer = 0;
  }
  show(text, ms = 3200) {
    this.el.textContent = text;
    this.el.classList.remove('show');
    void this.el.offsetWidth; // Animation neu starten
    this.el.classList.add('show');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => (this.el.textContent = ''), ms);
  }
}
