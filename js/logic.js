// All progress is derived from the attempt log. No DOM, no network, no clock except `now` arguments.
export const DAY = 864e5
export const WEIGHTS = { animal: 25, cell: 20, genetics: 20, plant: 15, ecology: 10, ethology: 5, biosystematics: 5 }
export const AREAS = { cell: 'Cell biology', genetics: 'Genetics & evolution', animal: 'Animal body', plant: 'Plants', ecology: 'Ecology', ethology: 'Behavior', biosystematics: 'Diversity of life' }
export const LEVELS = ['Not started', 'Learning', 'Proficient', 'Mastered']
export const STREAK_MIN = 10, SKIPS = 2, REVIEW_CAP = 20, FOCUS_N = 12, MIXED_N = 10, DIAG_N = 25, FOLLOW_CAP = 40
const GAPS = [1, 3, 7, 14] // ponytail: fixed gaps fit a 9-week horizon; swap in FSRS if she keeps using it after

const pad = n => String(n).padStart(2, '0')
// The study day rolls over at 4 a.m. local time.
export function dayKey(t) { const d = new Date(+new Date(t) - 4 * 36e5); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
export function addDays(key, n) { const [y, m, d] = key.split('-').map(Number); const x = new Date(Date.UTC(y, m - 1, d + n)); return x.toISOString().slice(0, 10) }
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY)
export function weekStart(key) { const w = (new Date(key + 'T00:00:00Z').getUTCDay() + 6) % 7; return addDays(key, -w) }

export function rng(seed) { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
export function shuffle(a, r) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }

// Spaced review. Wrong, unsure or guessed answers enter; a sure first-time hit does not.
export function reviewState(list) {
  let box = null, day = null
  for (const a of list) {
    const d = dayKey(a.answered_at)
    if (!a.correct) { box = 0; day = d }
    else if (box === null) { if (a.confidence !== 'sure' && day === null) box = a.confidence === 'guess' ? 0 : 1; day = d }
    else if (d >= addDays(day, GAPS[box])) { box++; day = d; if (box >= GAPS.length) box = null }
  }
  return box === null ? null : { box, due: addDays(day, GAPS[box]) }
}

// Mastery counts only the first time each question is seen, so repeats cannot earn it.
export function topicProgress(firsts) {
  let level = 0, best = 0, since = null, start = 0
  firsts.forEach((a, i) => {
    if (level === 0) level = 1
    const seen = firsts.slice(start, i + 1), d = dayKey(a.answered_at)
    if (level === 1) {
      const w = seen.slice(-10)
      if (w.length === 10 && w.filter(x => x.correct).length >= 8 && new Set(w.map(x => dayKey(x.answered_at))).size > 1) { level = 2; since = d; start = i + 1 }
    } else {
      const w = seen.slice(-5), right = w.filter(x => x.correct).length
      if (w.length === 5 && right <= 2) { level--; since = d; start = i + 1 }
      else if (level === 2) {
        const late = seen.filter(x => x.mode === 'mixed' && daysBetween(since, dayKey(x.answered_at)) >= 7).slice(-5)
        if (late.length === 5 && late.filter(x => x.correct).length >= 4) { level = 3; since = d; start = i + 1 }
      }
    }
    best = Math.max(best, level)
  })
  const last = firsts.slice(-10)
  return { level, best, since, seen: firsts.length, right: last.filter(a => a.correct).length, of: last.length }
}

export function streak(dayCounts, today) {
  const met = Object.keys(dayCounts).filter(d => dayCounts[d] >= STREAK_MIN).sort()
  let run = 0, longest = 0, week = null, left = SKIPS
  if (met.length) for (let d = met[0]; d <= today; d = addDays(d, 1)) {
    if (weekStart(d) !== week) { week = weekStart(d); left = SKIPS }
    if (dayCounts[d] >= STREAK_MIN) run++
    else if (d !== today) { if (run && left > 0) left--; else run = 0 }
    longest = Math.max(longest, run)
  }
  if (week !== weekStart(today)) left = SKIPS
  return { run, longest, total: met.length, skipsLeft: left, today: dayCounts[today] || 0 }
}

export function derive({ concepts, questions, attempts, reports = [], mocks = [], settings = {} }, now) {
  const today = dayKey(now)
  const cById = Object.fromEntries(concepts.map(c => [c.id, c])), qById = Object.fromEntries(questions.map(q => [q.id, q]))
  const hidden = new Set(reports.filter(r => !r.resolved_at).map(r => r.question_id))
  const log = attempts.filter(a => qById[a.question_id]).sort((a, b) => new Date(a.answered_at) - new Date(b.answered_at) || (a.id < b.id ? -1 : 1))
  const byQ = {}, dayCounts = {}, concept = {}, byTopic = {}
  for (const c of concepts) { concept[c.id] = { n: 0, right: 0, acc: .5, total: 0 }; (byTopic[c.topic] ??= { topic: c.topic, area: c.area, firsts: [], concepts: [] }).concepts.push(c.id) }
  const usable = questions.filter(q => q.status === 'live' && !hidden.has(q.id))
  for (const q of usable) concept[q.concept_id].total++
  for (const a of log) {
    const d = dayKey(a.answered_at); dayCounts[d] = (dayCounts[d] || 0) + 1
    if (!byQ[a.question_id]) {
      byQ[a.question_id] = []
      const c = cById[qById[a.question_id].concept_id], s = concept[c.id]
      byTopic[c.topic].firsts.push(a); s.n++; if (a.correct) s.right++
    }
    byQ[a.question_id].push(a)
  }
  for (const s of Object.values(concept)) s.acc = (s.right + 1) / (s.n + 2)
  const perArea = {}; for (const t of Object.values(byTopic)) perArea[t.area] = (perArea[t.area] || 0) + 1
  const topics = Object.values(byTopic).map(t => {
    const right = t.firsts.filter(a => a.correct).length, acc = (right + 1) / (t.firsts.length + 2)
    return { ...t, ...topicProgress(t.firsts), acc, need: WEIGHTS[t.area] / perArea[t.area] * (1 - acc), tested: t.concepts.filter(id => concept[id].n).length }
  })
  const due = usable.filter(q => byQ[q.id]).map(q => ({ q, r: reviewState(byQ[q.id]) })).filter(x => x.r && x.r.due <= today).sort((a, b) => a.r.due < b.r.due ? -1 : 1).map(x => x.q)
  const s = { today, cById, qById, log, byQ, dayCounts, concept, topics, usable, due, mocks, settings, streak: streak(dayCounts, today) }
  s.diagnostic = usable.filter(q => q.diagnostic)
  s.diagRest = diagnosticRest(s)
  s.diagnosticDone = s.diagnostic.length > 0 && !s.diagRest.length
  s.achievements = achievements(s)
  return s
}

// Round 1 asks every flagged question. Round 2 follows up once on every topic missed or not sure of, then a second time on the heaviest topics up to FOLLOW_CAP.
function diagnosticRest(s) {
  const round1 = s.diagnostic.filter(q => !s.byQ[q.id]); if (round1.length || !s.diagnostic.length) return shuffle(round1, rng('diag'))
  const flagged = new Set(s.diagnostic.map(q => q.id)), topicOf = q => s.cById[q.concept_id].topic
  const extra = s.log.filter(a => a.mode === 'diagnostic' && !flagged.has(a.question_id)), out = []
  const shaky = s.topics.filter(t => s.diagnostic.some(q => topicOf(q) === t.topic && !(s.byQ[q.id][0].correct && s.byQ[q.id][0].confidence === 'sure')))
    .sort((a, b) => WEIGHTS[b.area] - WEIGHTS[a.area] || (a.topic < b.topic ? -1 : 1))
  for (const [i, t] of shaky.entries()) {
    const want = i < FOLLOW_CAP - shaky.length ? 2 : 1, got = extra.filter(a => topicOf(s.qById[a.question_id]) === t.topic).length, used = new Set(), pool = shuffle(s.usable.filter(q => !s.byQ[q.id] && topicOf(q) === t.topic), rng('follow' + t.topic)).sort((a, b) => s.concept[a.concept_id].n - s.concept[b.concept_id].n)
    for (const q of pool) if (got + used.size < want && !used.has(q.concept_id)) { used.add(q.concept_id); out.push(q) }
  }
  return shuffle(out, rng('diag2'))
}

// The plan is computed from the log as it stood before today, so it is the same on every device all day.
export function plan(data, now) {
  const today = dayKey(now), before = derive({ ...data, attempts: data.attempts.filter(a => dayKey(a.answered_at) < today) }, now), cur = derive(data, now)
  const done = m => cur.log.filter(a => a.mode === m && dayKey(a.answered_at) === today).length
  if (!cur.diagnosticDone && cur.diagnostic.length) {
    const size = Math.min(DIAG_N, cur.diagRest.length + done('diagnostic'))
    return { today, tasks: [{ mode: 'diagnostic', name: 'Diagnostic', goal: size, done: Math.min(size, done('diagnostic')) }], choices: [] }
  }
  const open = t => t.concepts.some(id => before.usable.some(q => q.concept_id === id && !before.byQ[q.id]))
  const choices = before.topics.filter(t => t.level < 3 && open(t)).sort((a, b) => b.need - a.need).slice(0, 3).map(t => t.topic)
  const picked = data.settings?.focus?.[today], focus = choices.includes(picked) ? picked : choices[0]
  const tasks = [], reviews = Math.min(REVIEW_CAP, before.due.length)
  if (reviews) tasks.push({ mode: 'review', name: 'Questions you missed', goal: reviews })
  if (focus) tasks.push({ mode: 'focus', name: focus, topic: focus, goal: Math.min(FOCUS_N, pickFocus(before, focus, today).length) })
  const mixed = Math.min(MIXED_N, pickMixed(before, focus, today).length)
  if (mixed) tasks.push({ mode: 'mixed', name: 'Mixed quiz', goal: mixed })
  for (const t of tasks) t.done = Math.min(t.goal, done(t.mode))
  return { today, tasks, choices }
}

const unseen = (s, f) => s.usable.filter(q => !s.byQ[q.id] && !q.diagnostic && f(q))

export function pickFocus(s, topic, seed) {
  const r = rng(seed + topic), ids = new Set(s.topics.find(t => t.topic === topic).concepts)
  // A twice-missed concept with a shaky prerequisite pulls that prerequisite in first.
  const shaky = new Set()
  for (const id of ids) if (s.concept[id].n - s.concept[id].right >= 2) for (const p of s.cById[id].prereqs) if (s.concept[p].acc < .6) shaky.add(p)
  const extra = shuffle(unseen(s, q => shaky.has(q.concept_id)), r).slice(0, 3)
  const groups = {}
  for (const q of shuffle(unseen(s, q => ids.has(q.concept_id) && !shaky.has(q.concept_id)), r)) (groups[q.concept_id] ??= []).push(q)
  const order = Object.keys(groups).sort((a, b) => s.concept[a].acc - s.concept[b].acc || s.cById[a].sort - s.cById[b].sort)
  // Hard questions first. After a miss, easier ones on that concept show where the gap is.
  const rank = id => { const c = s.concept[id], easy = c.n > c.right && c.acc <= .5; return q => (q.level === 'olympiad') === easy ? 1 : 0 }
  return [...extra, ...order.flatMap(id => { const k = rank(id); return groups[id].sort((a, b) => k(a) - k(b)).slice(0, 4) })]
}

export function pickMixed(s, avoid, seed) {
  const r = rng(seed + 'mixed'), pools = {}
  for (const q of shuffle(unseen(s, q => s.cById[q.concept_id].topic !== avoid), r)) (pools[s.cById[q.concept_id].area] ??= []).push(q)
  // Topics a week past Proficient get their mastery check first, otherwise random draws would rarely reach it.
  const check = s.topics.filter(t => t.level === 2 && t.topic !== avoid && daysBetween(t.since, s.today) >= 7).sort((a, b) => a.since < b.since ? -1 : 1).slice(0, 2)
  const out = check.flatMap(t => { const got = []; for (const l of Object.values(pools)) for (let i = l.length - 1; i >= 0 && got.length < 3; i--) if (s.cById[l[i].concept_id].topic === t.topic) got.push(...l.splice(i, 1)); return got })
  while (out.length < 60) {
    const live = Object.keys(pools).filter(a => pools[a].length); if (!live.length) break
    let x = r() * live.reduce((n, a) => n + WEIGHTS[a], 0), a = live[0]
    for (const k of live) { a = k; x -= WEIGHTS[k]; if (x < 0) break }
    // Lean hard, but keep some easier ones: roughly the Open's own mix.
    const hard = r() < .65, i = pools[a].findIndex(q => (q.level === 'olympiad') === hard)
    out.push(...pools[a].splice(Math.max(0, i), 1))
  }
  return out
}

export function queue(data, mode, now, topic) {
  const s = derive(data, now), today = s.today
  if (mode === 'diagnostic') { const d = s.log.filter(a => a.mode === 'diagnostic' && dayKey(a.answered_at) === today).length % DIAG_N; return s.diagRest.slice(0, DIAG_N - d) }
  if (mode === 'review') return s.due.slice(0, REVIEW_CAP)
  const p = plan(data, now), t = p.tasks.find(t => t.mode === mode), left = t && (!topic || topic === t.topic) && t.goal > t.done ? t.goal - t.done : mode === 'focus' ? FOCUS_N : MIXED_N
  return (mode === 'focus' ? pickFocus(s, topic || t.topic, today) : pickMixed(s, p.tasks.find(t => t.mode === 'focus')?.topic, today)).slice(0, left)
}

// A set is { mode, topic, ids, at }, saved in settings so any device can pick it up. What's done comes from the log.
export function setState(data, set) {
  const s = derive(data, Date.now()), ok = new Set(s.usable.map(q => q.id)), first = {}
  for (const a of s.log) if (new Date(a.answered_at) >= new Date(set.at) && set.ids.includes(a.question_id)) first[a.question_id] ??= a
  const done = Object.values(first)
  return { done, answered: done.map(a => s.qById[a.question_id]), left: set.ids.filter(id => ok.has(id) && !first[id]).map(id => s.qById[id]) }
}
export function openSet(data, now) {
  const set = data.settings?.set; if (!set || dayKey(set.at) !== dayKey(now)) return null
  const { done, left } = setState(data, set); return done.length && left.length ? { ...set, left: left.length } : null
}

function achievements(s) {
  const at = n => s.topics.filter(t => t.best >= n).length
  const days = l => new Set(l.filter(a => a.correct).map(a => dayKey(a.answered_at))).size
  const fixed = Object.values(s.byQ).filter(l => { const i = l.findIndex(a => !a.correct); return i >= 0 && days(l.slice(i)) >= 3 }).length
  const gaps = []; for (const l of Object.values(s.byQ)) for (let i = 1; i < l.length; i++) if (daysBetween(dayKey(l[i - 1].answered_at), dayKey(l[i].answered_at)) >= 14) gaps.push(l[i])
  gaps.sort((a, b) => new Date(a.answered_at) - new Date(b.answered_at))
  const win = (list, n, ok) => { let hit = 0, best = 0; list.forEach((a, i) => { hit += ok(a); if (i >= n) hit -= ok(list[i - n]); if (i >= n - 1) best = Math.max(best, hit) }); return best }
  const right = a => +a.correct, sure = s.log.filter(a => a.confidence === 'sure'), mixed = s.log.filter(a => a.mode === 'mixed')
  const diag = {}; for (const a of s.log) if (a.mode === 'diagnostic') { const t = s.cById[s.qById[a.question_id].concept_id].topic, d = diag[t] ??= [0, 0]; d[1]++; d[0] += a.correct }
  const weak = Object.keys(diag).sort((a, b) => (diag[a][0] + 1) / (diag[a][1] + 2) - (diag[b][0] + 1) / (diag[b][1] + 2)).slice(0, 3)
  const areas = Object.keys(AREAS).map(a => { const t = s.topics.filter(t => t.area === a); return t.length ? t.filter(t => t.best >= 3).length / t.length : 0 })
  const met = Object.keys(s.dayCounts).filter(d => s.dayCounts[d] >= STREAK_MIN).sort()
  const back = met.some((d, i) => i && [2, 3].includes(daysBetween(met[i - 1], d)))
  const A = (id, name, how, have, need) => ({ id, name, how, have: Math.min(have, need), need, done: have >= need })
  return [
    A('baseline', 'Diagnostic done', 'Finish both rounds of the diagnostic', s.diagnostic.filter(q => s.byQ[q.id]).length + (s.diagnosticDone ? 1 : 0), s.diagnostic.length + 1),
    A('first', 'First topic', 'Get a topic to Proficient', at(2), 1),
    A('held', 'First mastered topic', 'Get a topic to Mastered', at(3), 1),
    A('weak', 'Comeback', 'Get one of your three weakest topics from the diagnostic to Proficient', s.diagnosticDone ? s.topics.filter(t => weak.includes(t.topic) && t.best >= 2).length : 0, 1),
    A('fixed', '25 mistakes fixed', 'Get 25 questions you missed right on 3 different days each', fixed, 25),
    A('durable', 'Long memory', "Get 26 of 30 right on questions you haven't seen for 2 weeks", win(gaps, 30, right), 26),
    A('mixed', 'All mixed up', 'Get 19 of 25 mixed quiz questions right', win(mixed, 25, right), 19),
    A('calibrated', 'Sure thing', "Get 43 of 50 right when you say you're sure", win(sure, 50, right), 43),
    A('coverage', 'Every topic', 'Answer a question in every topic', s.topics.filter(t => t.seen).length, s.topics.length || 1),
    A('system', 'Whole area', 'Master every topic in one exam area', Math.round(Math.max(0, ...areas) * 100), 100),
    A('return', 'Welcome back', 'Come back within 2 days of missing a day', +back, 1),
    A('rehearsed', 'Three papers', 'Log 3 past papers', s.mocks.length, 3),
  ]
}

// A book's PDF has extra pages before page 1. The nearest page we have both numbers for gives the shift.
const nearest = (concepts, book, key, n) => concepts.flatMap(c => c.refs).filter(r => r.book === book && +r.page && r.pdf).reduce((a, r) => !a || Math.abs(r[key] - n) < Math.abs(a[key] - n) ? r : a, null)
export const toPdf = (concepts, book, n) => { const r = nearest(concepts, book, 'page', n); return r ? n + r.pdf - r.page : n }
export const toPrinted = (concepts, book, n) => { const r = nearest(concepts, book, 'pdf', n); return r ? n - r.pdf + +r.page : n }
export function refPage(concepts, ref) {
  const m = /^(Campbell|Griffiths|Raven|Costanzo) (PDF )?p\. (D-)?(\d+)/.exec(ref); if (!m) return null
  return { book: m[1], page: m[2] ? +m[4] : m[3] ? 1389 + +m[4] : toPdf(concepts, m[1], +m[4]) } // Campbell's Appendix D starts on PDF page 1390
}
