// Mini-Quiz: 5 Multiple-Choice-Fragen mit sofortigem Feedback (Fragen in content.js)
import { QUIZ } from './content.js';
import { richText, whenKatex } from './ui.js';

export function createQuiz(dialog) {
  const body = dialog.querySelector('#quiz-body');
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  let antworten = [];

  async function render() {
    await whenKatex();
    antworten = QUIZ.map(() => null);
    body.innerHTML = `
      <p>${richText('Teste dich! Die Fragen passen zu den Info-Panels der Seite.')}</p>
      ${QUIZ.map(
        (q, i) => `
        <section class="frage" aria-labelledby="frage-${i}">
          <h3 id="frage-${i}">${i + 1}. ${richText(q.frage)}</h3>
          <div class="antworten" role="group" aria-labelledby="frage-${i}">
            ${q.antworten.map((a, j) => `<button type="button" class="btn" data-q="${i}" data-a="${j}">${richText(a)}</button>`).join('')}
          </div>
          <p class="feedback" aria-live="polite" hidden></p>
        </section>`,
      ).join('')}
      <p class="quiz-score" aria-live="polite"></p>
      <button type="button" class="btn btn-accent" id="quiz-neu">Nochmal von vorn</button>`;
    for (const b of body.querySelectorAll('[data-q]')) b.addEventListener('click', () => antworte(Number(b.dataset.q), Number(b.dataset.a)));
    body.querySelector('#quiz-neu').addEventListener('click', render);
    score();
  }

  function antworte(i, j) {
    if (antworten[i] != null) return;
    antworten[i] = j;
    const q = QUIZ[i];
    const sec = body.querySelectorAll('.frage')[i];
    for (const b of sec.querySelectorAll('[data-a]')) {
      const a = Number(b.dataset.a);
      b.disabled = true;
      if (a === q.richtig) b.classList.add('richtig');
      else if (a === j) b.classList.add('falsch');
      if (a === q.richtig) b.insertAdjacentText('afterbegin', '✓ ');
      else if (a === j) b.insertAdjacentText('afterbegin', '✗ ');
    }
    const fb = sec.querySelector('.feedback');
    fb.innerHTML = (j === q.richtig ? 'Richtig! ' : 'Leider falsch. ') + richText(q.erklaerung);
    fb.hidden = false;
    score();
  }

  function score() {
    const beantwortet = antworten.filter((a) => a != null).length;
    const richtig = antworten.filter((a, i) => a === QUIZ[i].richtig).length;
    const el = body.querySelector('.quiz-score');
    el.textContent =
      beantwortet < QUIZ.length
        ? `Beantwortet: ${beantwortet} von ${QUIZ.length}`
        : `Ergebnis: ${richtig} von ${QUIZ.length} richtig${richtig === QUIZ.length ? ' – super!' : richtig >= 3 ? ' – gut gemacht!' : ' – lies dir die Panels noch einmal durch.'}`;
  }

  return {
    open() {
      render();
      if (!dialog.open) dialog.showModal();
    },
  };
}
