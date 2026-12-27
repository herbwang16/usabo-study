import * as L from './logic.js'
import * as S from './store.js'
const $ = document.getElementById('app')
let data, view = 'home', quiz = null, detail = false

// html`` escapes every value unless it is itself html`` output.
class Raw { constructor(s) { this.s = s } }
const esc = v => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(esc).join('') : v == null || v === false ? '' : String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const html = (p, ...v) => new Raw(p.reduce((s, x, i) => s + esc(v[i - 1]) + x))
const P = { home: 'M3 11 12 4l9 7v9h-6v-6H9v6H3z', map: 'M6 5a2 2 0 1 0 0 .1M18 12a2 2 0 1 0 0 .1M6 19a2 2 0 1 0 0 .1M8 5h6a4 4 0 0 1 4 5M16 13H9a4 4 0 0 0-4 4', awards: 'M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM8.5 13 7 21l5-3 5 3-1.500-8', papers: 'M6 3h9l4 4v14H6zM9 12h7M9 16h5', check: 'M5 12.500 10 17l9-10', x: 'M6 6l12 12M18 6 6 18', star: 'm12 4 2.500 5 5.500.8-4 3.900.9 5.500-4.900-2.600L7.100 19.200l.9-5.500-4-3.900 5.500-.8z',
  cell: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM13 14a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', genetics: 'M7 3c0 9 10 9 10 18M17 3c0 9-10 9-10 18M8 7h8M8 17h8', animal: 'M12 20C5 15 3 12 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 12 19 15 12 20Z', plant: 'M12 21v-9M12 13C7 13 4 10 4 5c5 0 8 3 8 8ZM12 16c0-4 3-7 8-7 0 5-3 7-8 7Z', ecology: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18', ethology: 'M12 12c-3 0-5 3-5 5s2 3 5 3 5-1 5-3-2-5-5-5ZM6 9v1M10 5v1M14 5v1M18 9v1', biosystematics: 'M12 21v-6M12 15 5 9V4M12 15l7-6V4M8.500 12V8' }
const icon = n => html`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`
const ring = (f, inner, c) => html`<span class="ring" style="${c ? `--c:var(--${c})` : ''}"><svg class="r" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45"/>${f > 0 ? html`<circle class="v" cx="50" cy="50" r="45" stroke-dasharray="283" stroke-dashoffset="${283 * (1 - Math.min(1, f))}"/>` : ''}</svg>${inner}</span>`
const bar = (f, c) => html`<div class="bar" style="${c ? `--c:var(--${c})` : ''}"><i style="width:${Math.round(100 * Math.min(1, f))}%"></i></div>`
const frac = t => t.level >= 3 ? 1 : t.level === 2 ? 1 : Math.min(1, t.right / 8)
const show = (h, focus) => { $.innerHTML = h.s; if (focus) $.querySelector(focus)?.focus(); }

function shell(body) {
  const tabs = [['home', data.role === 'viewer' ? 'Overview' : 'Today'], ['map', 'Topics'], ['awards', 'Awards'], ['papers', 'Papers']]
  show(html`<main class="shell">${S.demo ? html`<p class="note">Demo with made-up data. Nothing is saved.</p>` : ''}${S.pending() ? html`<p class="note">${S.pending()} answers are saved on this device and will sync when you are back online.</p>` : ''}${body}</main><nav aria-label="Main">${tabs.map(([k, n]) => html`<button data-go="${k}" aria-current="${k === view ? 'page' : 'false'}">${icon(k)}${n}</button>`)}</nav>`)
}
const week = s => { const w = L.weekStart(s.today); return html`<div class="week">${'MTWTFSS'.split('').map((d, i) => { const k = L.addDays(w, i); return html`<span class="${(s.dayCounts[k] || 0) >= L.STREAK_MIN ? 'on' : ''} ${k === s.today ? 'now' : ''}"><b></b>${d}</span>` })}</div>` }
const streakCard = s => html`<section class="card stack"><div class="row between"><h2>${s.streak.run}-day streak</h2><span class="soft small num">${s.streak.total} study days in all</span></div>${week(s)}<p class="soft small">${s.streak.today >= L.STREAK_MIN ? 'Today counts.' : `${L.STREAK_MIN - s.streak.today} more questions and today counts.`} ${s.streak.skipsLeft} free ${s.streak.skipsLeft === 1 ? 'skip' : 'skips'} left this week.</p></section>`
const areaBars = s => html`<section class="card stack"><h2>Exam areas</h2>${Object.keys(L.AREAS).map(a => { const t = s.topics.filter(t => t.area === a); return t.length ? html`<div><div class="row between small"><b>${L.AREAS[a]}</b><span class="soft num">${t.filter(t => t.level >= 2).length} of ${t.length} proficient</span></div>${bar(t.reduce((n, t) => n + (t.level >= 2 ? 1 : frac(t) * .8), 0) / t.length, a)}</div>` : '' })}</section>`

const GOALS = { mixed: ['Finish 3 mixed quizzes', 3], plans: ['Study on 5 days', 5], topics: ['Bring 2 topics to Proficient', 2] }
function goalCard(s) {
  const w = L.weekStart(s.today), g = data.settings.goal, inWeek = a => L.dayKey(a.answered_at) >= w
  if (g?.week !== w) return html`<section class="card stack"><h2>Pick a goal for this week</h2><div class="chips">${Object.entries(GOALS).map(([k, v]) => html`<button class="chip" data-goal="${k}">${v[0]}</button>`)}</div></section>`
  const [name, need] = GOALS[g.id], have = g.id === 'mixed' ? Math.floor(s.log.filter(a => a.mode === 'mixed' && inWeek(a)).length / L.MIXED_N) : g.id === 'plans' ? Object.keys(s.dayCounts).filter(d => d >= w && s.dayCounts[d] >= L.STREAK_MIN).length : s.topics.filter(t => t.level >= 2 && t.since >= w).length
  return html`<section class="card stack"><div class="row between"><h2>This week</h2><span class="soft num">${Math.min(have, need)} of ${need}</span></div><p>${name}</p>${bar(have / need)}</section>`
}
function home() {
  const s = L.derive(data, Date.now())
  if (data.role === 'viewer') return overview(s)
  const p = L.plan(data, Date.now()), goal = p.tasks.reduce((n, t) => n + t.goal, 0), done = p.tasks.reduce((n, t) => n + t.done, 0), next = p.tasks.find(t => t.done < t.goal), f = p.tasks.find(t => t.mode === 'focus')
  shell(html`<div class="two"><div class="stack"><section class="card hero">${ring(goal ? done / goal : 0, html`<div style="text-align:center"><div class="big num">${done}</div><div class="soft small">of ${goal}</div></div>`)}
    <div class="stack"><h1>${!goal ? 'Questions are on the way' : next ? done ? 'Keep going' : 'Ready for today?' : 'Done for today'}</h1><p class="soft">${!goal ? 'Nothing to practice yet.' : next ? `Next: ${next.name}` : 'The plan is finished. Rest, or practice any topic you like.'}</p>${next ? html`<button class="btn go wide" data-start="${next.mode}">${done ? 'Continue' : 'Start'}</button>` : ''}</div></section>
    ${p.tasks.length ? html`<section class="card"><h2 style="margin-bottom:12px">Today's plan</h2>${p.tasks.map(t => html`<div class="task"><span class="tick ${t.done >= t.goal ? 'on' : ''}">${t.done >= t.goal ? icon('check') : ''}</span><div class="grow"><b>${t.name}</b><div class="soft small">${{ diagnostic: 'Try everything. Guessing is fine.', review: 'Spaced review', focus: 'One of your weakest topics', mixed: 'Any topic, like the exam' }[t.mode]}</div></div><span class="soft num">${t.done}/${t.goal}</span></div>`)}
    ${f && !f.done && p.choices.length > 1 ? html`<p class="small soft" style="margin:12px 0 8px">Or work on a different weak spot:</p><div class="chips">${p.choices.map(c => html`<button class="chip" data-focus="${c}" aria-pressed="${c === f.topic}">${c}</button>`)}</div>` : ''}</section>` : ''}</div>
    <div class="stack">${streakCard(s)}${goalCard(s)}${areaBars(s)}</div></div>`)
}
function overview(s) {
  const last = [...s.log].reverse(), wk = s.log.filter(a => L.dayKey(a.answered_at) >= L.weekStart(s.today)), m = s.mocks.at(-1)
  shell(html`<h1 style="margin-bottom:18px">How it's going</h1><div class="two"><div class="stack">${areaBars(s)}<section class="card"><h2>Weakest topics</h2>${[...s.topics].filter(t => t.seen).sort((a, b) => b.need - a.need).slice(0, 5).map(t => html`<div class="task"><b class="grow">${t.topic}</b><span class="soft num">${t.right} of last ${t.of}</span></div>`)}</section>
    <section class="card"><button class="link" data-detail>${detail ? 'Hide' : 'Show'} individual answers</button>${detail ? html`<table><tr><th>When</th><th>Question</th><th>Result</th></tr>${last.slice(0, 200).map(a => html`<tr><td class="num">${L.dayKey(a.answered_at).slice(5)}</td><td>${s.qById[a.question_id].stem}</td><td>${a.correct ? 'Right' : 'Wrong'}, ${a.confidence}</td></tr>`)}</table>` : ''}</section></div>
    <div class="stack"><section class="card stack"><h2>This week</h2><p><b class="num">${wk.length}</b> questions, <b class="num">${wk.length ? Math.round(100 * wk.filter(a => a.correct).length / wk.length) : 0}%</b> right</p><p>Latest paper: <b>${m ? `${m.score} of ${m.out_of} (${m.paper})` : 'none yet'}</b></p><p>Awards: <b class="num">${s.achievements.filter(a => a.done).length}</b> of ${s.achievements.length}</p></section>${streakCard(s)}</div></div>`)
}
function map() {
  const s = L.derive(data, Date.now()), seen = Object.values(s.concept).filter(c => c.n).length
  shell(html`<h1>Topics</h1><p class="soft" style="margin-top:4px">${seen} of ${data.concepts.length} concepts tested so far</p>${Object.keys(L.AREAS).map(a => { const ts = s.topics.filter(t => t.area === a); return ts.length ? html`<section class="area" style="--c:var(--${a})"><header><span class="badge">${icon(a)}</span><div><h2>${L.AREAS[a]}</h2><p class="soft small">${L.WEIGHTS[a]}% of the exam</p></div></header><div class="path">${ts.map(t => html`<button class="node ${t.level ? 'on' : ''} l${t.level}" data-topic="${t.topic}">${ring(frac(t), html`<span class="disc">${icon(t.level >= 3 ? 'star' : t.level === 2 ? 'check' : a)}</span>`, a)}<span>${t.topic}<br><small>${L.LEVELS[t.level]}</small></span></button>`)}</div></section>` : '' })}`)
}
function topicSheet(name) {
  const s = L.derive(data, Date.now()), t = s.topics.find(t => t.topic === name), left = s.usable.some(q => !q.diagnostic && !s.byQ[q.id] && t.concepts.includes(q.concept_id))
  const d = document.createElement('dialog'); d.setAttribute('aria-label', name)
  d.innerHTML = html`<div class="stack"><div class="row between"><h2>${name}</h2><button class="x" data-close aria-label="Close">${icon('x')}</button></div><p><b>${L.LEVELS[t.level]}</b>${t.of ? html` <span class="soft num">${t.right} of the last ${t.of} new questions right</span>` : ''}${t.best > t.level ? html` <span class="soft">Best: ${L.LEVELS[t.best]}</span>` : ''}</p><p class="soft small">${['Answer a question to begin.', 'Proficient takes 8 of 10 new questions right, over at least 2 days.', 'Mastered takes 4 of 5 right in mixed quizzes, a week or more later.', 'You have shown this holds up over time.'][t.level]}</p>
    ${data.role === 'student' ? html`<button class="btn go" data-practice="${name}" ${left ? '' : new Raw('disabled')}>${left ? 'Practice this' : 'No new questions left here'}</button>` : ''}
    <div>${t.concepts.map(id => { const c = s.cById[id], k = s.concept[id], r = c.refs[0]; return html`<div class="con"><span class="dot ${k.n ? k.acc >= .6 ? 'ok' : k.acc < .5 ? 'low' : '' : ''}"></span><div class="grow">${c.title}<div class="soft small num">${k.n ? `${k.right} of ${k.n} right` : 'Not tested yet'}${r ? `, ${r.book} ${r.page ? 'p. ' + r.page : 'PDF p. ' + r.pdf}` : ''}</div></div></div>` })}</div></div>`.s
  document.body.append(d); d.onclose = () => d.remove(); d.onclick = e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); const b = e.target.closest('[data-practice]'); if (b) { d.close(); start('focus', name) } }; d.showModal()
}
function awards() {
  const s = L.derive(data, Date.now())
  shell(html`<h1>Awards</h1><p class="soft" style="margin:4px 0 20px">${s.achievements.filter(a => a.done).length} of ${s.achievements.length} earned</p><div class="ach">${s.achievements.map(a => html`<section class="card row ${a.done ? 'got' : ''}"><span class="medal">${icon(a.done ? 'star' : 'awards')}</span><div class="grow"><h3>${a.name}</h3><p class="soft small">${a.how}</p>${a.done ? '' : html`<div style="margin-top:8px">${bar(a.have / a.need)}</div>`}</div></section>`)}</div>`)
}
function papers(msg) {
  const m = [...data.mocks].sort((a, b) => a.taken_on < b.taken_on ? 1 : -1)
  shell(html`<div class="stack"><h1>Past papers</h1><p class="soft">Take a paper from the official USABO site, timed, then log the score here. The 2026 Open cutoff was 25 of 50, so aim for 30 or more.</p><a href="https://www.usabo-trc.org/usabo-student-corner" target="_blank" rel="noopener">Open the USABO student page</a>
    ${data.role === 'student' ? html`<form class="card stack" id="mock"><label>Paper<input name="paper" required maxlength="200" placeholder="2018 Open"></label><div class="row"><label class="grow">Score<input name="score" type="number" step="any" min="0" required></label><label class="grow">Out of<input name="out_of" type="number" step="any" min="1" value="50" required></label></div><label>Date<input name="taken_on" type="date" value="${L.dayKey(Date.now())}" required></label>${msg ? html`<p class="err" role="alert">${msg}</p>` : ''}<button class="btn go">Save score</button></form>` : ''}
    ${m.map(x => html`<section class="card"><div class="row between"><b>${x.paper}</b><span class="num"><b>${x.score}</b> of ${x.out_of}</span></div><p class="soft small num" style="margin-bottom:8px">${x.taken_on}</p>${bar(x.score / x.out_of)}</section>`)}</div>`)
}

function start(mode, topic) {
  const qs = L.queue(data, mode, Date.now(), topic); if (!qs.length) return render()
  quiz = { mode, qs, i: 0, right: 0, before: L.derive(data, Date.now()) }; ask()
}
function ask() { const q = quiz.qs[quiz.i]; Object.assign(quiz, { q, order: L.shuffle([0, 1, 2, 3, 4], Math.random), pick: null, conf: null, t0: performance.now() }); drawQuiz(); scrollTo(0, 0) }
function drawQuiz() {
  const { q, order, pick, conf } = quiz, c = data.concepts.find(c => c.id === q.concept_id), ok = pick === q.answer
  show(html`<main class="quiz" style="--c:var(--${c.area})"><div class="top"><button class="x" data-quit aria-label="Stop for now">${icon('x')}</button><div class="grow">${bar((quiz.i + (conf ? 1 : 0)) / quiz.qs.length)}</div><span class="soft small num">${quiz.i + 1}/${quiz.qs.length}</span></div>
    <p class="small" style="color:var(--soft);font-weight:700">${quiz.mode === 'focus' || conf ? c.topic : L.AREAS[c.area]}</p><h1 class="stem" tabindex="-1">${q.stem}</h1>
    <div class="opts">${order.map((o, i) => html`<button class="opt ${conf ? o === q.answer ? 'right' : o === pick ? 'wrong' : '' : ''}" data-pick="${o}" aria-pressed="${o === pick}" ${conf ? new Raw('disabled') : ''}><span class="k">${conf && o === q.answer ? icon('check') : conf && o === pick ? icon('x') : 'ABCDE'[i]}</span><span class="grow">${q.options[o]}${conf ? html`<span class="why">${q.why[o]}</span>` : ''}</span></button>`)}</div>
    ${conf ? html`<p class="soft small" style="margin-top:16px">Read more: ${q.ref}</p><button class="link small" data-report>${quiz.reported ? 'Reported. It will not come up again.' : 'Something is wrong with this question'}</button>` : ''}</main>
    <div class="foot ${conf ? ok ? 'good' : 'bad' : ''}" ><div>${conf ? html`<div class="row between"><p class="verdict" role="status">${ok ? conf === 'guess' ? 'Right, and you guessed. It will come back.' : 'Correct' : conf === 'sure' ? 'Not this time. Worth a close look.' : 'Not quite. It will come back.'}</p><button class="btn go" data-next>Continue</button></div>` : html`<p class="soft small">${pick === null ? 'Choose an answer.' : 'How sure are you?'}</p><div class="three">${[['guess', 'Guessing'], ['unsure', 'Not sure'], ['sure', 'Sure']].map(([k, n]) => html`<button class="btn ${k === 'sure' ? 'go' : ''}" data-conf="${k}" ${pick === null ? new Raw('disabled') : ''}>${n}</button>`)}</div>`}</div></div>`, conf ? '[data-next]' : pick === null ? '.stem' : `[data-pick="${pick}"]`)
}
function answer(conf) {
  if (quiz.pick === null || quiz.conf) return
  const { q, pick } = quiz, row = { id: crypto.randomUUID(), question_id: q.id, chosen: pick, correct: pick === q.answer, confidence: conf, mode: quiz.mode, ms: Math.min(36e5, Math.round(performance.now() - quiz.t0)), answered_at: new Date().toISOString() }
  data.attempts.push(row); S.add('attempts', row); quiz.conf = conf; quiz.right += row.correct; drawQuiz()
}
function next() { quiz.reported = false; quiz.i++; if (quiz.i < quiz.qs.length) ask(); else finish() }
function finish() {
  const b = quiz.before, s = L.derive(data, Date.now()), n = quiz.i + (quiz.conf && quiz.i < quiz.qs.length ? 1 : 0)
  if (!n) { quiz = null; return render() }
  const moved = s.topics.filter(t => t.seen > b.topics.find(x => x.topic === t.topic).seen).map(t => [b.topics.find(x => x.topic === t.topic), t]).sort((x, y) => (y[1].level - y[0].level) - (x[1].level - x[0].level)).slice(0, 6)
  const won = s.achievements.filter((a, i) => a.done && !b.achievements[i].done), right = quiz.right, back = quiz.mode === 'review' ? right : 0; quiz = null
  show(html`<main class="quiz stack" style="padding-bottom:120px"><section class="card hero">${ring(right / n, html`<div style="text-align:center"><div class="big num">${right}</div><div class="soft small">of ${n} right</div></div>`)}<div class="stack"><h1>Session complete</h1><p class="soft">Misses are scheduled to come back, starting tomorrow.</p></div></section>
    ${won.map(a => html`<section class="card row got"><span class="medal">${icon('star')}</span><div><h3>${a.name}</h3><p class="soft small">${a.how}</p></div></section>`)}
    ${back ? html`<section class="card row"><span class="medal">${icon('check')}</span><div><h3>${back} old ${back === 1 ? 'miss' : 'misses'} recovered</h3><p class="soft small">Each one now waits longer before it comes back.</p></div></section>` : ''}
    ${moved.length ? html`<section class="card"><h2 style="margin-bottom:10px">What moved</h2>${moved.map(([x, y]) => html`<div class="task"><div class="grow"><b>${y.topic}</b><div style="margin-top:6px">${bar(frac(y), y.area)}</div></div><span class="small ${y.level > x.level ? '' : 'soft'} num">${y.level !== x.level ? L.LEVELS[y.level] : `${y.right} of ${y.of} right`}</span></div>`)}</section>` : ''}</main><div class="foot"><div><button class="btn go wide" data-go="home">Back to today</button></div></div>`, '[data-go]')
}
function login(msg) {
  show(html`<form class="login stack" id="login"><img src="icon.svg" width="64" height="64" alt=""><h1>Field Notes</h1><label>Email<input name="email" type="email" autocomplete="username" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label>${msg ? html`<p class="err" role="alert">${msg}</p>` : ''}<button class="btn go">Sign in</button></form>`)
}
function render() { ({ home, map, awards, papers })[view]() }
async function setting(patch) { data.settings = { ...data.settings, ...patch }; render(); try { await S.saveSettings(data.settings) } catch (e) { console.warn('Setting not saved:', e.message) } }

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.closest('dialog')) return; const d = b.dataset
  if (d.go) { view = d.go; render(); scrollTo(0, 0) } else if (d.start) start(d.start); else if (d.topic) topicSheet(d.topic)
  else if (d.pick !== undefined) { quiz.pick = +d.pick; drawQuiz() } else if (d.conf) answer(d.conf); else if ('next' in d) next(); else if ('quit' in d) finish()
  else if (d.focus) setting({ focus: { [L.dayKey(Date.now())]: d.focus } }); else if (d.goal) setting({ goal: { week: L.weekStart(L.dayKey(Date.now())), id: d.goal } })
  else if ('detail' in d) { detail = !detail; render() }
  else if ('report' in d && !quiz.reported) { const note = prompt('What looks wrong? (optional)'); if (note === null) return; const row = { id: crypto.randomUUID(), question_id: quiz.q.id, note: note.slice(0, 2000) }; data.reports.push(row); S.add('reports', row); quiz.reported = true; drawQuiz() }
})
document.addEventListener('keydown', e => { if (!quiz || quiz.conf || e.metaKey || e.ctrlKey || e.altKey) return; const i = 'abcde'.indexOf(e.key.toLowerCase()); if (e.key.length === 1 && i >= 0) { quiz.pick = quiz.order[i]; drawQuiz() } })
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)), b = e.target.querySelector('.btn'); b.disabled = true
  if (e.target.id === 'login') { try { await S.signIn(f.email, f.password) } catch (x) { return login(x.message) } boot() }
  else { const row = { id: crypto.randomUUID(), paper: f.paper, score: +f.score, out_of: +f.out_of, taken_on: f.taken_on, by_area: {} }; try { if (row.score > row.out_of) throw new Error('The score is higher than the total.'); await S.addMock(row); data.mocks.push(row); papers() } catch (x) { papers('Not saved: ' + x.message) } }
})
// Pick up answers from her other device when the app comes back into view.
document.addEventListener('visibilitychange', async () => { if (document.visibilityState === 'visible' && data && !quiz && !S.demo && !document.querySelector('dialog') && view !== 'papers') { try { const d = await S.load(); if (!quiz) { data = d; render() } } catch { } } })
async function boot() {
  try { if (!await S.session()) return login(); data = await S.load(); render() }
  catch (e) { show(html`<div class="login stack" style="max-width:360px;margin:20vh auto;padding:18px"><h1>Could not load</h1><p>${e.message}</p><a href="./">Try again</a></div>`) }
}
boot()
