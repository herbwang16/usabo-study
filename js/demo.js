// Fake data for ?demo. Real questions live in the database.
import { AREAS } from './logic.js?v=ca9ac9e7'
export function data() {
  const concepts = [], questions = [], attempts = [], names = { cell: ['Membranes and transport', 'Enzymes and energy', 'Cell signaling'], genetics: ['Mendelian genetics', 'Population genetics'], animal: ['Kidney and osmoregulation', 'Circulation', 'Hormones', 'Immunity'], plant: ['Plant transport', 'Plant hormones and responses'], ecology: ['Population ecology'], ethology: ['Behavior: causes and learning'], biosystematics: ['Phylogenetics'] }
  let n = 0
  for (const area of Object.keys(AREAS)) for (const topic of names[area]) for (let c = 0; c < 4; c++) {
    const id = `d${n++}`; concepts.push({ id, area, topic, title: `Sample concept ${c + 1}`, sort: n, refs: [{ book: 'Sample', page: '1' }], prereqs: [] })
    for (let q = 0; q < 8; q++) { const a = 2 + (n * 7 + q * 3) % 40, b = 3 + q; questions.push({ id: `${id}-${q}`, concept_id: id, kind: 'recall', status: 'live', diagnostic: q === 0, stem: `Demo question. What is ${a} + ${b}?`, options: [a + b, a + b + 1, a + b - 1, a + b + 10, a * b + 90].map(String), answer: 0, why: ['That is the sum.', 'One too many.', 'One too few.', 'Ten too many.', 'That is not a sum.'], ref: 'Sample, p. 1' }) }
  }
  questions.forEach((q, i) => { const k = +q.id.split('-')[1], c = +q.concept_id.slice(1); if (k > 3 || (k && c % 3 === 0)) return; const ok = (i * 7 + c) % 10 > (c % 4); attempts.push({ id: 'x' + i, question_id: q.id, chosen: ok ? 0 : 1, correct: ok, confidence: ok ? 'sure' : 'unsure', mode: k ? 'focus' : 'diagnostic', ms: 20000, answered_at: new Date(Date.now() - (k ? 5 - k : 6) * 864e5).toISOString() }) })
  return { role: 'student', concepts, questions, attempts, reports: [], mocks: [{ id: 'm', paper: '2018 Open', taken_on: '2026-12-20', score: 27, out_of: 50, by_area: {} }], settings: {} }
}
