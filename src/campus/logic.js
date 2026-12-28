// Хід заняття без DOM: слайди → дослід (до 3 залікових спроб) → три запитання → залік. Дослід на приладі (course.study) – лише середина: одразу 'lab', потім 'done'.
import { PASS, scoreOf } from '../core/knowledge.js';
export const MAX_TRIALS = 3;
/** Частка досліду 0…1: 60 % – знайдене вікно (чим раніше, тим краще), 40 % – правильні передбачення. Спроби після першого успіху вільні */
export function labShare(trials) {
  if (!trials.length) return 0; const k = trials.findIndex(t => t.outcome === 'ok'), used = trials.slice(0, k < 0 ? MAX_TRIALS : k + 1);
  return 0.6 * (k < 0 ? 0.3 : 1 - 0.1 * k) + 0.4 * used.filter(t => t.guess === t.outcome).length / used.length;
}
export function createSession(course) {
  const s = {
    course, stage: course.study ? 'lab' : 'slides', slide: 0, trials: [], answers: [], q: 0, sent: false,
    next() { if (s.stage !== 'slides') return false; if (s.slide < course.slides.length - 1) s.slide++; else s.stage = 'lab'; return true; },
    back() { if (s.stage !== 'slides' || !s.slide) return false; s.slide--; return true; },
    trial(value, guess, outcome) { if (s.stage !== 'lab' || !guess || !s.canTry) return null; const t = { value, guess, outcome, free: s.found }; s.trials.push(t); return t; },
    get found() { return s.trials.some(t => t.outcome === 'ok'); },
    /** Після успіху можна пробувати далі, скільки цікаво; без успіху – три спроби */
    get canTry() { return s.found ? s.trials.length < 8 : s.trials.length < MAX_TRIALS; },
    get labDone() { return s.found || s.trials.length >= MAX_TRIALS; },
    toQuiz() { if (course.study || s.stage !== 'lab' || !s.labDone) return false; s.stage = 'quiz'; return true; },
    /** Дослід на приладі завершено: зараховує будь-який вибір, аби спроби були зроблені. true – лише один раз */
    finish() { if (!course.study || s.stage !== 'lab' || !s.labDone) return false; s.stage = 'done'; return (s.sent = true); },
    answer(i) { const q = course.quiz[s.q]; if (s.stage !== 'quiz' || s.answers.length > s.q || !(i >= 0 && i < q.a.length)) return null; const right = i === q.right; s.answers.push({ i, right }); return right; },
    nextQ() { if (s.stage !== 'quiz' || s.answers.length <= s.q) return false; if (s.q < course.quiz.length - 1) s.q++; else s.stage = 'done'; return true; },
    get right() { return s.answers.filter(a => a.right).length; },
    get score() { return scoreOf({ lab: labShare(s.trials), right: s.right, total: course.quiz.length }); },
    get passed() { return s.score >= PASS; }
  };
  return s;
}
