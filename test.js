import test from 'node:test'
import assert from 'node:assert/strict'
import * as L from './js/logic.js'
const T = (day, h = 12) => new Date(2027, 0, day, h).toISOString()
let n = 0
const att = (q, day, correct = true, o = {}) => ({ id: 'a' + String(n++).padStart(5, '0'), question_id: q, correct, chosen: 0, confidence: 'sure', mode: 'focus', ms: 9000, answered_at: T(day), ...o })
function world(topics = 4, per = 40) {
  const areas = ['animal', 'cell', 'plant', 'ecology'], concepts = [], questions = []
  for (let t = 0; t < topics; t++) for (let c = 0; c < 4; c++) { const id = `t${t}c${c}`; concepts.push({ id, topic: 'T' + t, area: areas[t % 4], title: id, sort: concepts.length, refs: [], prereqs: c ? [`t${t}c0`] : [] }); for (let q = 0; q < per / 4; q++) questions.push({ id: `${id}q${q}`, concept_id: id, status: 'live', diagnostic: q === 0 }) }
  return { concepts, questions, attempts: [], reports: [], mocks: [], settings: {} }
}
test('day rolls over at 4am', () => { assert.equal(L.dayKey(T(5, 3)), '2027-01-04'); assert.equal(L.dayKey(T(5, 5)), '2027-01-05') })
test('week starts Monday', () => assert.equal(L.weekStart('2027-01-03'), '2026-12-28'))
test('review gaps grow, reset on a miss, and end', () => {
  assert.equal(L.reviewState([att('q', 1)]), null)
  assert.equal(L.reviewState([att('q', 1, false)]).due, '2027-01-02')
  assert.equal(L.reviewState([att('q', 1, false), att('q', 1)]).due, '2027-01-02', 'same-day repeat earns nothing')
  assert.equal(L.reviewState([att('q', 1, false), att('q', 2)]).due, '2027-01-05')
  assert.equal(L.reviewState([att('q', 1, false), att('q', 2), att('q', 5, false)]).due, '2027-01-06')
  assert.equal(L.reviewState([att('q', 1, true, { confidence: 'guess' })]).due, '2027-01-02')
  assert.equal(L.reviewState([att('q', 1, false), att('q', 2), att('q', 5), att('q', 12), att('q', 26)]), null)
})
test('mastery needs two days, a week gap and mixed questions; it can drop', () => {
  const ten = [...Array(10)].map((_, i) => att('q' + i, i < 5 ? 1 : 2))
  assert.equal(L.topicProgress(ten.map(a => ({ ...a, answered_at: T(1) }))).level, 1)
  assert.equal(L.topicProgress(ten).level, 2)
  const five = (d, ok, mode = 'mixed') => [...Array(5)].map((_, i) => att(`d${d}${i}`, d, ok, { mode }))
  assert.equal(L.topicProgress([...ten, ...five(4, true)]).level, 2)
  assert.equal(L.topicProgress([...ten, ...five(9, true, 'focus')]).level, 2)
  assert.equal(L.topicProgress([...ten, ...five(9, true)]).level, 3)
  const fell = L.topicProgress([...ten, ...five(9, true), ...five(12, false)]); assert.equal(fell.level, 2); assert.equal(fell.best, 3)
})
test('streak forgives two days a week, not three', () => {
  const on = (...d) => Object.fromEntries(d.map(d => [`2027-01-${String(d).padStart(2, '0')}`, 10]))
  assert.equal(L.streak(on(4, 5, 8), '2027-01-08').run, 3)
  assert.equal(L.streak(on(4, 5, 9), '2027-01-09').run, 1)
  assert.equal(L.streak(on(4, 5), '2027-01-06').run, 2, 'today unfinished does not break it')
  assert.equal(L.streak({ '2027-01-04': 9 }, '2027-01-04').run, 0)
  assert.equal(L.streak({}, '2027-01-04').skipsLeft, 2)
})
test('plan starts with the diagnostic, then is stable all day', () => {
  const w = world(); assert.equal(L.plan(w, T(1)).tasks[0].mode, 'diagnostic')
  w.attempts = w.questions.filter(q => q.diagnostic).map(q => att(q.id, 1, !q.id.startsWith('t0'), { mode: 'diagnostic' }))
  w.attempts.push(...L.derive(w, T(1)).diagRest.map(q => att(q.id, 1, false, { mode: 'diagnostic' })))
  const p = L.plan(w, T(2)); assert.deepEqual(p.tasks.map(t => t.mode), ['review', 'focus', 'mixed']); assert.equal(p.tasks[1].topic, 'T0')
  const q = L.queue(w, 'focus', T(2)); assert.equal(q.length, L.FOCUS_N)
  w.attempts.push(...q.map(x => att(x.id, 2))); const p2 = L.plan(w, T(2, 15))
  assert.equal(p2.tasks[1].topic, 'T0'); assert.equal(p2.tasks[1].done, p2.tasks[1].goal)
  assert.ok(L.queue(w, 'mixed', T(2)).every(x => !x.id.startsWith('t0')))
})
test('finishing the diagnostic does not swap the plan for an empty one', () => {
  const w = world(); w.attempts = w.questions.filter(q => q.diagnostic).map(q => att(q.id, 1, true, { mode: 'diagnostic' }))
  assert.ok(L.plan(w, T(1)).tasks.length)
})
test('reported questions disappear', () => { const w = world(); w.reports = [{ question_id: 't0c1q1' }]; assert.ok(!L.derive(w, T(1)).usable.some(q => q.id === 't0c1q1')) })
test('empty bank does not crash', () => { const w = world(); w.questions = []; assert.deepEqual(L.plan(w, T(1)).tasks, []); assert.equal(L.derive(w, T(1)).achievements.length, 12); assert.ok(!L.derive(w, T(1)).achievements[0].done) })
test('achievements unlock from evidence', () => {
  const w = world(); w.attempts = w.questions.slice(0, 50).map((q, i) => att(q.id, 1 + (i % 3)))
  const a = Object.fromEntries(L.derive(w, T(4)).achievements.map(a => [a.id, a.done])); assert.ok(a.calibrated); assert.ok(a.first); assert.ok(!a.held); assert.ok(!a.baseline)
})
test('mixed quiz brings back topics due for a mastery check', () => {
  const w = world(); w.attempts = w.questions.filter(q => q.id.startsWith('t1')).slice(0, 12).map((q, i) => att(q.id, i < 6 ? 1 : 2))
  const s = L.derive(w, T(12)); assert.equal(s.topics.find(t => t.topic === 'T1').level, 2)
  assert.ok(L.pickMixed(s, 'T0', 'x').slice(0, 3).every(q => q.id.startsWith('t1')))
})
test('hard questions come first, easier ones after a miss', () => {
  const w = world(); w.questions.forEach((q, i) => { q.level = i % 2 ? 'olympiad' : 'ap' })
  const lv = data => L.pickFocus(L.derive(data, T(3)), 'T0', 'x').filter(q => q.concept_id === 't0c0').map(q => q.level)
  assert.deepEqual(lv(w), Array(4).fill('olympiad'))
  w.attempts = [att('t0c0q1', 1, false)]; assert.deepEqual(lv(w), Array(4).fill('ap'))
})
test('mixed quiz leans hard but keeps easier questions', () => {
  const w = world(4, 80); w.questions.forEach((q, i) => { q.level = i % 2 ? 'olympiad' : 'ap' })
  const hard = L.pickMixed(L.derive(w, T(3)), 'T0', 'x').filter(q => q.level === 'olympiad').length
  assert.ok(hard > 28 && hard < 52, String(hard))
})
test('diagnostic follows up only where she was wrong or unsure', () => {
  const w = world(); w.attempts = w.questions.filter(q => q.diagnostic).map(q => att(q.id, 1, !q.id.startsWith('t2'), { mode: 'diagnostic' }))
  let s = L.derive(w, T(2)); assert.equal(s.diagRest.length, 2); assert.ok(s.diagRest.every(q => q.id.startsWith('t2'))); assert.ok(!s.diagnosticDone)
  w.attempts.push(...s.diagRest.map(q => att(q.id, 2, false, { mode: 'diagnostic' }))); assert.ok(L.derive(w, T(2)).diagnosticDone)
})
test('diagnostic follows up on every weak topic before any second question', () => {
  const run = topics => {
    const w = world(topics); w.attempts = w.questions.filter(q => q.id.endsWith('c0q0')).map(q => att(q.id, 1, false, { mode: 'diagnostic' })); w.questions.forEach(q => { q.diagnostic = q.id.endsWith('c0q0') })
    const n = {}; let total = 0
    for (let s = L.derive(w, T(2)); s.diagRest.length; s = L.derive(w, T(2))) { const q = s.diagRest[0], t = s.cById[q.concept_id].topic; n[t] = (n[t] || 0) + 1; total++; w.attempts.push(att(q.id, 2, false, { mode: 'diagnostic' })) }
    return [Object.keys(n).length, total, Math.max(...Object.values(n))]
  }
  assert.deepEqual(run(5), [5, 10, 2]); assert.deepEqual(run(30), [30, 40, 2]); assert.deepEqual(run(45), [45, 45, 1])
})
test('book references open the right PDF page', () => {
  const c = [{ refs: [{ book: 'Campbell', page: '131', pdf: 180 }] }, { refs: [{ book: 'Costanzo', page: '10', pdf: 18 }] }, { refs: [{ book: 'Costanzo', page: '402', pdf: 406 }] }], at = r => L.refPage(c, r)?.page
  assert.equal(at('Campbell p. 1001'), 1050); assert.equal(at('Campbell p. D-3'), 1392); assert.equal(at('Costanzo p. 42'), 50); assert.equal(at('Costanzo p. 409'), 413); assert.equal(at('Costanzo PDF p. 77'), 77)
  assert.equal(L.refPage(c, 'Sample, p. 1'), null); assert.equal(L.toPrinted(c, 'Campbell', 1050), 1001); assert.equal(L.toPdf([], 'Notes', 5), 5)
})
test('a set picks up on another device where it stopped', () => {
  const w = world(), ids = L.queue(w, 'mixed', T(3)).map(q => q.id); w.settings = { set: { mode: 'mixed', ids, at: T(3) } }
  assert.equal(L.openSet(w, T(3)), null, 'not started yet')
  w.attempts = [att(ids[0], 2), att(ids[0], 3, false, { answered_at: T(3, 13) }), att(ids[1], 3, true, { answered_at: T(3, 13).replace('Z', '+00:00') })]
  const st = L.setState(w, w.settings.set); assert.deepEqual(st.left.map(q => q.id), ids.slice(2)); assert.equal(st.done.filter(a => a.correct).length, 1)
  assert.equal(L.openSet(w, T(3, 14)).left, ids.length - 2); assert.equal(L.openSet(w, T(4)), null)
})
test('release tags are current (npm run stamp)', async () => { const { stale } = await import('./tools/stamp.js'); assert.deepEqual(stale(), []) })
test('every app file parses', async () => { const { execFileSync } = await import('node:child_process'); for (const f of ['app', 'store', 'logic', 'reader', 'demo', 'config']) execFileSync(process.execPath, ['--check', `js/${f}.js`], { stdio: 'pipe' }) })
