import * as L from './logic.js?v=ca9ac9e7'
import * as S from './store.js?v=ca9ac9e7'
import * as R from './reader.js?v=ca9ac9e7'
const $ = document.getElementById('app')
let data, full, who, view = 'home', quiz = null, detail = false
// The viewer looks at one student at a time.
function pickStudent(d) {
  if (d.role !== 'viewer') return d
  full = d; if (!d.students.some(p => p.user_id === who)) who = d.students[0]?.user_id
  const own = l => l.filter(r => r.user_id === who)
  return { ...d, attempts: own(d.attempts), reports: own(d.reports), mocks: own(d.mocks), settings: own(d.allSettings)[0]?.data || {}, name: d.students.find(p => p.user_id === who)?.name || 'Student' }
}

// html`` escapes every value unless it is itself html`` output.
class Raw { constructor(s) { this.s = s } }
const esc = v => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(esc).join('') : v == null || v === false ? '' : String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const html = (p, ...v) => new Raw(p.reduce((s, x, i) => s + esc(v[i - 1]) + x))
const P = { home: 'M3 11 12 4l9 7v9h-6v-6H9v6H3z', map: 'M6 5a2 2 0 1 0 0 .1M18 12a2 2 0 1 0 0 .1M6 19a2 2 0 1 0 0 .1M8 5h6a4 4 0 0 1 4 5M16 13H9a4 4 0 0 0-4 4', awards: 'M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM8.5 13 7 21l5-3 5 3-1.500-8', papers: 'M6 3h9l4 4v14H6zM9 12h7M9 16h5', books: 'M12 6v14M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Z', check: 'M5 12.500 10 17l9-10', x: 'M6 6l12 12M18 6 6 18', star: 'm12 4 2.500 5 5.500.8-4 3.900.9 5.500-4.900-2.600L7.100 19.200l.9-5.500-4-3.900 5.500-.8z',
  cell: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM13 14a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', genetics: 'M7 3c0 9 10 9 10 18M17 3c0 9-10 9-10 18M8 7h8M8 17h8', animal: 'M12 20C5 15 3 12 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 12 19 15 12 20Z', plant: 'M12 21v-9M12 13C7 13 4 10 4 5c5 0 8 3 8 8ZM12 16c0-4 3-7 8-7 0 5-3 7-8 7Z', ecology: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18', ethology: 'M12 12c-3 0-5 3-5 5s2 3 5 3 5-1 5-3-2-5-5-5ZM6 9v1M10 5v1M14 5v1M18 9v1', biosystematics: 'M12 21v-6M12 15 5 9V4M12 15l7-6V4M8.500 12V8' }
const icon = n => html`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`
// Axo, the mascot. mood: happy | think | oops | sleep
const axo = (mood = 'happy') => html`<svg class="axo ${mood}" viewBox="0 0 160 120" aria-hidden="true"><g class="gills" fill="none" stroke="#e8415f" stroke-width="9" stroke-linecap="round"><path d="M42 44C28 36 20 26 17 14M38 58C24 56 13 50 6 41M40 72c-12 4-22 4-32 0M118 44c14-8 22-18 25-30M122 58c14-2 25-8 32-17M120 72c12 4 22 4 32 0"/></g><path fill="#ff9aa8" d="M80 24c32 0 50 17 50 40s-20 38-50 38-50-15-50-38 18-40 50-40Z"/><g fill="#ff7086"><ellipse cx="46" cy="76" rx="9" ry="6"/><ellipse cx="114" cy="76" rx="9" ry="6"/></g>${mood === 'sleep' ? html`<path d="M48 62q8 6 16 0M96 62q8 6 16 0" fill="none" stroke="#0b1f3a" stroke-width="4.500" stroke-linecap="round"/>` : html`<g fill="#0b1f3a"><circle cx="56" cy="60" r="7.500"/><circle cx="104" cy="60" r="7.500"/></g><g fill="#fff"><circle cx="${mood === 'think' ? 59 : 58.500}" cy="57" r="2.600"/><circle cx="${mood === 'think' ? 107 : 106.500}" cy="57" r="2.600"/></g>`}<path d="${mood === 'oops' ? 'M68 84q12-9 24 0' : mood === 'think' ? 'M70 81h20' : 'M64 76q16 17 32 0'}" fill="${mood === 'happy' ? '#0b1f3a' : 'none'}" stroke="#0b1f3a" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"/></svg>`
const bar = (f, c) => html`<div class="bar" style="${c ? `--c:var(--${c})` : ''}"><i style="width:${Math.round(100 * Math.min(1, f))}%"></i></div>`
const frac = t => t.level >= 3 ? 1 : t.level === 2 ? 1 : Math.min(1, t.right / 8)
const show = (h, focus) => { $.innerHTML = h.s; if (focus) $.querySelector(focus)?.focus(); }

function shell(body) {
  const tabs = [['home', data.role === 'viewer' ? 'Overview' : 'Today'], ['map', 'Topics'], ['awards', 'Awards'], ['papers', 'Papers'], ['books', 'Books']]
  show(html`<main class="shell">${S.demo ? html`<p class="note">This is a demo. Nothing you do is saved.</p>` : ''}${S.pending() ? html`<p class="note">You have ${S.pending()} unsynced ${S.pending() === 1 ? 'answer' : 'answers'}. They'll sync when you're online.</p>` : ''}${data.students?.length > 1 && data.role === 'viewer' ? html`<div class="chips" style="margin-bottom:20px">${data.students.map(p => html`<button class="chip" data-who="${p.user_id}" aria-pressed="${p.user_id === who}">${p.name || 'Student'}</button>`)}</div>` : ''}${body}</main><nav aria-label="Main">${tabs.map(([k, n]) => html`<button data-go="${k}" aria-current="${k === view ? 'page' : 'false'}">${icon(k)}${n}</button>`)}</nav>`)
}
const week = s => { const w = L.weekStart(s.today); return html`<div class="week">${'MTWTFSS'.split('').map((d, i) => { const k = L.addDays(w, i); return html`<span class="${(s.dayCounts[k] || 0) >= L.STREAK_MIN ? 'on' : ''} ${k === s.today ? 'now' : ''}"><b></b>${d}</span>` })}</div>` }
const streakCard = s => html`<section class="streak"><div class="flame num">${s.streak.run}</div><div class="grow"><h2>day streak</h2><p class="soft small">${s.streak.today >= L.STREAK_MIN ? '' : `${data.role === 'viewer' ? data.name + ' needs' : 'Answer'} ${L.STREAK_MIN - s.streak.today} more today to ${s.streak.run ? 'keep' : 'start'} ${data.role === 'viewer' ? 'the' : 'your'} streak. `}${data.role === 'viewer' ? data.name + ' has' : 'You have'} ${s.streak.skipsLeft} ${s.streak.skipsLeft === 1 ? 'skip' : 'skips'} left this week.</p></div>${week(s)}</section>`
// Row height is the area's share of the exam; fill is how much of it she has.
const areaBars = s => html`<section><h2 style="margin-bottom:12px">Exam areas</h2><div class="scale">${Object.keys(L.AREAS).sort((a, b) => L.WEIGHTS[b] - L.WEIGHTS[a]).map(a => { const t = s.topics.filter(t => t.area === a); return t.length ? html`<button data-go="map" style="--c:var(--${a});height:${26 + L.WEIGHTS[a] * 1.7}px"><i style="width:${Math.round(100 * t.reduce((n, t) => n + (t.level >= 2 ? 1 : frac(t) * .8), 0) / t.length)}%"></i><b>${L.AREAS[a]}</b><span class="num">${t.filter(t => t.level >= 2).length} of ${t.length} proficient</span></button>` : '' })}</div></section>`
const GOALS = { mixed: ['Finish 3 mixed quizzes', 3], plans: ['Study on 5 days', 5], topics: ['Get 2 topics to Proficient', 2] }
function goalCard(s) {
  const w = L.weekStart(s.today), g = data.settings.goal, inWeek = a => L.dayKey(a.answered_at) >= w
  if (g?.week !== w) return html`<section class="stack"><h2>Pick a goal for this week</h2><div class="chips">${Object.entries(GOALS).map(([k, v]) => html`<button class="chip" data-goal="${k}">${v[0]}</button>`)}</div></section>`
  const [name, need] = GOALS[g.id], have = g.id === 'mixed' ? Math.floor(s.log.filter(a => a.mode === 'mixed' && inWeek(a)).length / L.MIXED_N) : g.id === 'plans' ? Object.keys(s.dayCounts).filter(d => d >= w && s.dayCounts[d] >= L.STREAK_MIN).length : s.topics.filter(t => t.level >= 2 && t.since >= w).length
  return html`<section class="stack"><div class="row between"><h2>This week</h2><span class="soft num">${Math.min(have, need)} of ${need}</span></div><p>${name}</p>${bar(have / need)}</section>`
}
function home() {
  const s = L.derive(data, Date.now())
  if (data.role === 'viewer') return overview(s)
  const p = L.plan(data, Date.now()), goal = p.tasks.reduce((n, t) => n + t.goal, 0), done = p.tasks.reduce((n, t) => n + t.done, 0), next = p.tasks.find(t => t.done < t.goal), f = p.tasks.find(t => t.mode === 'focus'), diag = p.tasks[0]?.mode === 'diagnostic'
  const more = diag && !next && s.diagRest.length, open = L.openSet(data, Date.now()), same = open && next && open.mode === next.mode && open.topic === next.topic, round2 = diag && s.diagnostic.every(q => s.byQ[q.id])
  shell(html`<header class="hero"><div class="grow"><h1>${!goal ? 'No questions yet' : next ? done ? `${goal - done} questions left today` : `${goal} questions today` : open ? `${open.left} left in this set` : 'Done for today'}</h1>${diag && (next || more) ? html`<p>Diagnostic, round ${round2 ? 2 : 1} of 2</p>` : ''}
    <div class="segs" aria-hidden="true">${p.tasks.map(t => html`<span style="flex:${t.goal}"><i style="width:${100 * t.done / t.goal}%"></i></span>`)}</div>${next || more || open ? html`<button class="btn go" data-start="${next ? next.mode : open ? open.mode : 'diagnostic'}" data-for="${next ? '' : open?.topic}">${next ? done || same ? 'Continue' : 'Start' : open ? 'Continue' : 'Do another set'}</button>` : ''}${open && next && !same ? html`<p><button class="btn" data-start="${open.mode}" data-for="${open.topic}">Continue ${open.topic || 'your last set'}, ${open.left} left</button></p>` : ''}</div>${axo(next ? 'happy' : goal ? 'sleep' : 'think')}</header>
    <div class="two"><div class="stack-l">${p.tasks.length ? html`<section><h2>Today</h2><ol class="steps">${p.tasks.map((t, i) => html`<li class="${t.done >= t.goal ? 'on' : t === next ? 'now' : ''}"><span class="n">${t.done >= t.goal ? icon('check') : i + 1}</span><b class="grow">${t.name}</b><span class="num">${t.done}/${t.goal}</span></li>`)}</ol>
    ${f && !f.done && p.choices.length > 1 ? html`<p class="small soft" style="margin:16px 0 8px">Or work on a different topic:</p><div class="chips">${p.choices.map(c => html`<button class="chip" data-focus="${c}" aria-pressed="${c === f.topic}">${c}</button>`)}</div>` : ''}</section>` : ''}${streakCard(s)}${goalCard(s)}</div>${areaBars(s)}</div>`)
}
function overview(s) {
  const last = [...s.log].reverse(), wk = s.log.filter(a => L.dayKey(a.answered_at) >= L.weekStart(s.today)), m = s.mocks.at(-1)
  shell(html`<h1 style="margin-bottom:18px">How it's going</h1><div class="two"><div class="stack">${areaBars(s)}<section class="card"><h2>Weakest topics</h2>${[...s.topics].filter(t => t.seen).sort((a, b) => b.need - a.need).slice(0, 5).map(t => html`<div class="task"><b class="grow">${t.topic}</b><span class="soft num">${t.right} of last ${t.of}</span></div>`)}</section>
    <section class="card"><button class="link" data-detail>${detail ? 'Hide' : 'Show'} individual answers</button>${detail ? html`<table><tr><th>When</th><th>Question and reason</th><th>Result</th></tr>${last.slice(0, 200).map(a => html`<tr><td class="num">${L.dayKey(a.answered_at).slice(5)}</td><td>${s.qById[a.question_id].stem}${a.reason ? html`<p class="quote">${a.reason}</p>` : ''}</td><td>${a.correct ? 'Right' : 'Wrong'}, ${a.confidence}</td></tr>`)}</table>` : ''}</section></div>
    <div class="stack"><section class="card stack"><h2>This week</h2><p><b class="num">${wk.length}</b> questions, <b class="num">${wk.length ? Math.round(100 * wk.filter(a => a.correct).length / wk.length) : 0}%</b> right</p><p>Latest paper: <b>${m ? `${m.score} of ${m.out_of} (${m.paper})` : 'none yet'}</b></p><p>Awards: <b class="num">${s.achievements.filter(a => a.done).length}</b> of ${s.achievements.length}</p></section>${streakCard(s)}</div></div>`)
}
// Only the circles wind; names share one column, so no topic looks nested under another.
const sway = i => [0, 1, 2, 1][i % 4]
function map() {
  const s = L.derive(data, Date.now()), seen = Object.values(s.concept).filter(c => c.n).length
  shell(html`<h1>Topics</h1><p class="soft" style="margin:4px 0 22px">${seen} of ${data.concepts.length} concepts tried</p><div class="areas">${Object.keys(L.AREAS).map(a => { const ts = s.topics.filter(t => t.area === a); return ts.length ? html`<section class="area" style="--c:var(--${a})"><header>${icon(a)}<h2 class="grow">${L.AREAS[a]}</h2><b class="num">${L.WEIGHTS[a]}%</b></header><div class="trail">${ts.map((t, i) => html`<button class="node l${t.level}" style="--x:${sway(i)}" data-topic="${t.topic}">${i < ts.length - 1 ? html`<svg class="path" viewBox="0 0 120 96" aria-hidden="true"><path d="M${35 + sway(i) * 22} 0C${35 + sway(i) * 22} 48 ${35 + sway(i + 1) * 22} 48 ${35 + sway(i + 1) * 22} 96"/></svg>` : ''}<span class="disc" style="--p:${Math.round(100 * frac(t))}"><span>${icon(t.level >= 3 ? 'star' : t.level === 2 ? 'check' : a)}</span></span><span><b>${t.topic}</b><small>${L.LEVELS[t.level]}</small></span></button>`)}</div></section>` : '' })}</div>`)
}
function topicSheet(name) {
  const s = L.derive(data, Date.now()), t = s.topics.find(t => t.topic === name), left = s.usable.some(q => !q.diagnostic && !s.byQ[q.id] && t.concepts.includes(q.concept_id))
  const d = document.createElement('dialog'); d.setAttribute('aria-label', name)
  d.innerHTML = html`<div class="stack"><div class="row between"><h2>${name}</h2><button class="x" data-close aria-label="Close">${icon('x')}</button></div><p><b>${L.LEVELS[t.level]}</b>${t.of ? html` <span class="soft num">${t.right} of the last ${t.of} new questions right</span>` : ''}${t.best > t.level ? html` <span class="soft">Best: ${L.LEVELS[t.best]}</span>` : ''}</p>${[1, 2].includes(t.level) ? html`<p class="soft small">${t.level === 1 ? 'To reach Proficient, get 8 of 10 new questions right over at least 2 days.' : 'To reach Mastered, get 4 of 5 right in mixed quizzes at least a week after reaching Proficient.'}</p>` : ''}
    ${data.role === 'student' ? html`<button class="btn go" data-practice="${name}" ${left ? '' : new Raw('disabled')}>${left ? 'Practice' : 'No new questions left'}</button>` : ''}
    <div>${t.concepts.map(id => { const c = s.cById[id], k = s.concept[id], r = c.refs[0]; return html`<div class="con"><span class="dot ${k.n ? k.acc >= .6 ? 'ok' : k.acc < .5 ? 'low' : '' : ''}"></span><div class="grow">${c.title}<div class="soft small num">${k.n ? `${k.right} of ${k.n} right` : 'Not tried'}${r ? html`, ${r.pdf ? html`<button class="link" data-book="${r.book}" data-page="${r.pdf}">${r.book} p. ${r.page || r.pdf}</button>` : `${r.book} p. ${r.page}`}` : ''}</div></div></div>` })}</div></div>`.s
  document.body.append(d); d.onclose = () => d.remove(); d.onclick = e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); const k = e.target.closest('[data-book]'); if (k) read(k.dataset.book, +k.dataset.page); const b = e.target.closest('[data-practice]'); if (b) { d.close(); start('focus', name) } }; d.showModal()
}
function awards() {
  const s = L.derive(data, Date.now())
  shell(html`<h1>Awards</h1><p class="soft" style="margin:4px 0 20px">${s.achievements.filter(a => a.done).length} of ${s.achievements.length} earned</p><div class="ach">${s.achievements.map(a => html`<section class="card row ${a.done ? 'got' : ''}"><span class="medal">${icon(a.done ? 'star' : 'awards')}</span><div class="grow"><h3>${a.name}</h3><p class="soft small">${a.how}</p>${a.done ? '' : html`<div style="margin-top:8px">${bar(a.have / a.need)}</div>`}</div></section>`)}</div>`)
}
function papers(msg) {
  const m = [...data.mocks].sort((a, b) => a.taken_on < b.taken_on ? 1 : -1)
  shell(html`<div class="stack"><h1>Past papers</h1><p class="soft">The 2026 Semifinal cutoff was 25 out of 50, so aim for at least 30.</p><a href="https://www.usabo-trc.org/usabo-student-corner" target="_blank" rel="noopener">Past papers on the USABO site</a>
    ${data.role === 'student' ? html`<form class="card stack" id="mock"><label>Paper<input name="paper" required maxlength="200" placeholder="2018 Open"></label><div class="row"><label class="grow">Score<input name="score" type="number" step="any" min="0" required></label><label class="grow">Out of<input name="out_of" type="number" step="any" min="1" value="50" required></label></div><label>Date<input name="taken_on" type="date" value="${L.dayKey(Date.now())}" required></label>${msg ? html`<p class="err" role="alert">${msg}</p>` : ''}<button class="btn go">Save score</button></form>` : ''}
    ${m.map(x => html`<section class="card"><div class="row between"><b>${x.paper}</b><span class="num"><b>${x.score}</b> of ${x.out_of}</span></div><p class="soft small num" style="margin-bottom:8px">${x.taken_on}</p>${bar(x.score / x.out_of)}</section>`)}</div>`)
}

async function books() {
  let have = []; try { have = await R.saved() } catch (e) { console.warn(e) }
  if (view !== 'books' || quiz) return
  const names = [...new Set([...Object.keys(R.BOOKS), ...have])], iphone = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone
  shell(html`<h1>Books</h1><p class="soft" style="margin:4px 0 20px">Add each PDF once. It stays on this device and isn't uploaded.</p>${iphone ? html`<p class="note">Before you add a book, tap Share, then Add to Home Screen, and open Axo from there. Otherwise Safari deletes your books if you don't visit for a week.</p>` : ''}
    ${names.map(n => { const on = have.includes(n), p = R.lastPage(n), at = p && L.toPrinted(data.concepts, n, p); return html`<section class="card row"><div class="grow"><h3>${R.title(n)}</h3>${on ? html`<p class="soft small num">${at > 0 ? `Page ${at}. ` : ''}<button class="link" data-remove="${n}">Remove</button></p>` : ''}</div><button class="btn ${on ? 'go' : ''}" data-book="${n}">${on ? 'Read' : 'Add'}</button></section>` })}<section class="card"><button class="link" data-addbook>Add a different PDF</button></section>`)
}
async function read(name, page) {
  let have = []; try { have = await R.saved() } catch (e) { console.warn(e) }
  if (!have.includes(name)) return addBook(name, page)
  await R.open(name, page, { toPrinted: n => L.toPrinted(data.concepts, name, n), toPdf: n => L.toPdf(data.concepts, name, n) })
  document.querySelector('.reader:last-of-type')?.addEventListener('close', () => { if (view === 'books' && !quiz) books() })
}
function addBook(name, page) {
  const d = document.createElement('dialog'); d.setAttribute('aria-label', 'Add a book')
  d.innerHTML = html`<div class="stack"><div class="row between"><h2>${name ? `Add ${R.title(name)}` : 'Add a PDF'}</h2><button class="x" data-close aria-label="Close">${icon('x')}</button></div><p>Choose the PDF from your files. You only need to do this once on this device.</p><label>PDF<input type="file" accept="application/pdf,.pdf"></label><p role="status"></p></div>`.s
  const msg = d.querySelector('[role=status]'), input = d.querySelector('input'); let busy = false
  input.onchange = async () => {
    const file = input.files[0]; if (!file || busy) return; const id = name || file.name.replace(/\.pdf$/i, '')
    busy = input.disabled = true; msg.className = ''; msg.textContent = 'Saving the book. Keep this open.'
    try { if (await R.add(id, file)) { const open = d.isConnected; d.close(); if (view === 'books' && !quiz) await books(); if (open) await read(id, page); return } msg.textContent = '' }
    catch (e) { console.warn(e); msg.className = 'err'; msg.textContent = e?.name === 'QuotaExceededError' ? "There isn't enough free space on this device." : "This file couldn't be saved. Check that it's a PDF and try again." }
    busy = input.disabled = false; input.value = ''
  }
  document.body.append(d); d.onclose = () => d.remove(); d.onclick = e => { if (e.target.closest('[data-close]')) d.close() }; d.showModal()
}

function start(mode, topic) {
  const now = Date.now(); let set = L.openSet(data, now)
  if (mode === 'focus') topic ||= L.plan(data, now).tasks.find(t => t.mode === 'focus')?.topic
  if (!set || set.mode !== mode || set.topic !== topic) {
    const ids = L.queue(data, mode, now, topic).map(q => q.id); if (!ids.length) return render()
    save({ set: set = { mode, topic, ids, at: new Date(now).toISOString() } })
  }
  resume(set)
}
// Rebuilds the quiz from the log, so answers given on another device count here too.
function resume(set, from) {
  const { done, answered, left } = L.setState(data, set), at = new Date(set.at)
  quiz = { set, mode: set.mode, qs: [...answered, ...left], i: done.length, from: from ?? done.length, right: done.filter(a => a.correct).length, before: L.derive({ ...data, attempts: data.attempts.filter(a => new Date(a.answered_at) < at) }, Date.now()) }
  if (left.length) ask(); else finish()
}
function ask() { const q = quiz.qs[quiz.i]; Object.assign(quiz, { q, order: L.shuffle([0, 1, 2, 3, 4], Math.random), pick: null, conf: null, asking: null, t0: performance.now() }); drawQuiz(); scrollTo(0, 0) }
function drawQuiz() {
  const { q, order, pick, conf, asking } = quiz, c = data.concepts.find(c => c.id === q.concept_id), ok = pick === q.answer, ref = conf && L.refPage(data.concepts, q.ref)
  show(html`<main class="quiz" style="--c:var(--${c.area})"><div class="top"><button class="x" data-quit aria-label="Stop for now">${icon('x')}</button><div class="grow">${bar((quiz.i + (conf ? 1 : 0)) / quiz.qs.length)}</div><span class="soft small num">${quiz.i + 1}/${quiz.qs.length}</span></div>
    <p class="small" style="color:var(--soft);font-weight:700">${quiz.mode === 'focus' || conf ? c.topic : L.AREAS[c.area]}</p><h1 class="stem" tabindex="-1">${q.stem}</h1>
    <div class="opts">${order.map((o, i) => html`<button class="opt ${conf ? o === q.answer ? 'right' : o === pick ? 'wrong' : '' : ''}" data-pick="${o}" aria-pressed="${o === pick}" ${conf || asking ? new Raw('disabled') : ''}><span class="k">${conf && o === q.answer ? icon('check') : conf && o === pick ? icon('x') : 'ABCDE'[i]}</span><span class="grow">${q.options[o]}${conf ? html`<span class="why">${q.why[o]}</span>` : ''}</span></button>`)}</div>
    ${conf ? html`<p class="soft small" style="margin-top:16px">Read more: ${ref ? html`<button class="link" data-book="${ref.book}" data-page="${ref.page}">${q.ref.replace('PDF ', '')}</button>` : q.ref}</p><button class="link small" data-report>${quiz.reported ? 'Thanks, you won\'t see this one again.' : 'Report a problem'}</button>` : ''}</main>
    <div class="foot ${conf ? ok ? 'good' : 'bad' : ''}" ><div>${conf ? html`<div class="row between">${axo(ok ? 'happy' : 'oops')}<p class="verdict grow" role="status">${ok ? conf === 'guess' ? "Correct. You guessed, so you'll see it again." : 'Correct' : "Incorrect. You'll see this one again."}</p><button class="btn go" data-next>Continue</button></div>` : asking ? html`<form id="why"><label>Why did you pick that?<textarea name="reason" rows="2" maxlength="1000" required></textarea></label><div class="row" style="margin-top:10px"><button type="button" class="btn grow" data-noreason>Can't explain</button><button class="btn go grow">Check</button></div></form>` : html`<p class="soft small">How sure are you?</p><div class="three">${[['guess', 'Guessing'], ['unsure', 'Not sure'], ['sure', 'Sure']].map(([k, n]) => html`<button class="btn ${k === 'sure' ? 'go' : ''}" data-conf="${k}" ${pick === null ? new Raw('disabled') : ''}>${n}</button>`)}</div>`}</div></div>`, asking ? '#why textarea' : conf ? '[data-next]' : pick === null ? '.stem' : `[data-pick="${pick}"]`)
}
function answer(conf, reason) {
  if (quiz.pick === null || quiz.conf) return
  if (quiz.mode === 'diagnostic' && conf !== 'guess' && reason === undefined) { quiz.asking = conf; return drawQuiz() }
  const { q, pick } = quiz, row = { id: crypto.randomUUID(), question_id: q.id, chosen: pick, correct: pick === q.answer, confidence: conf, mode: quiz.mode, reason: (reason || '').slice(0, 1000), ms: Math.min(36e5, Math.round(performance.now() - quiz.t0)), answered_at: new Date().toISOString() }
  data.attempts.push(row); S.add('attempts', row); quiz.conf = conf; quiz.asking = null; quiz.right += row.correct; drawQuiz()
}
const next = () => resume(quiz.set, quiz.from)
function finish() {
  const b = quiz.before, s = L.derive(data, Date.now()), n = quiz.i + (quiz.conf && quiz.i < quiz.qs.length ? 1 : 0)
  if (n === quiz.from) { quiz = null; return render() }
  const moved = s.topics.filter(t => t.seen > b.topics.find(x => x.topic === t.topic).seen).map(t => [b.topics.find(x => x.topic === t.topic), t]).sort((x, y) => (y[1].level - y[0].level) - (x[1].level - x[0].level)).slice(0, 6)
  const won = s.achievements.filter((a, i) => a.done && !b.achievements[i].done), right = quiz.right, back = quiz.mode === 'review' ? right : 0; quiz = null
  show(html`<main class="quiz stack" style="padding-bottom:120px"><section class="hero"><div class="grow"><h1>${right} of ${n} right</h1>${right < n ? html`<p>You'll see the ones you missed again, starting tomorrow.</p>` : ''}</div>${axo(right / n >= .5 ? 'happy' : 'think')}</section>
    ${won.map(a => html`<section class="card row got"><span class="medal">${icon('star')}</span><div><h3>${a.name}</h3><p class="soft small">${a.how}</p></div></section>`)}
    ${back ? html`<section class="card row"><span class="medal">${icon('check')}</span><div><h3>You got ${back} old ${back === 1 ? 'mistake' : 'mistakes'} right</h3></div></section>` : ''}
    ${moved.length ? html`<section class="card"><h2 style="margin-bottom:10px">Topics you practiced</h2>${moved.map(([x, y]) => html`<div class="task"><div class="grow"><b>${y.topic}</b><div style="margin-top:6px">${bar(frac(y), y.area)}</div></div><span class="small ${y.level > x.level ? '' : 'soft'} num">${y.level !== x.level ? L.LEVELS[y.level] : `${y.right} of ${y.of} right`}</span></div>`)}</section>` : ''}</main><div class="foot"><div><button class="btn go wide" data-go="home">Done</button></div></div>`, '[data-go]')
}
function login(msg) {
  show(html`<form class="login stack" id="login">${axo()}<h1>Axo</h1><label>Email<input name="email" type="email" autocomplete="username" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label>${msg ? html`<p class="err" role="alert">${msg}</p>` : ''}<button class="btn go">Sign in</button></form>`)
}
function render() { ({ home, map, awards, papers, books })[view]() }
async function save(patch) { data.settings = { ...data.settings, ...patch }; try { await S.saveSettings(data.settings) } catch (e) { console.warn('Setting not saved:', e.message) } }
function setting(patch) { save(patch); render() }

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.closest('dialog')) return; const d = b.dataset
  if (d.go) { view = d.go; render(); scrollTo(0, 0) } else if (d.start) start(d.start, d.for || undefined); else if (d.topic) topicSheet(d.topic)
  else if (d.book) read(d.book, +d.page || 0); else if ('addbook' in d) addBook(); else if (d.remove) { if (confirm(`Remove ${R.title(d.remove)} from this device?`)) R.remove(d.remove).then(books) }
  else if (d.pick !== undefined) { quiz.pick = +d.pick; drawQuiz() } else if (d.conf) answer(d.conf); else if ('noreason' in d) answer(quiz.asking, "(can't explain)"); else if ('next' in d) next(); else if ('quit' in d) finish()
  else if (d.focus) setting({ focus: { [L.dayKey(Date.now())]: d.focus } }); else if (d.goal) setting({ goal: { week: L.weekStart(L.dayKey(Date.now())), id: d.goal } })
  else if (d.who) { who = d.who; data = pickStudent(full); render() } else if ('detail' in d) { detail = !detail; render() }
  else if ('report' in d && !quiz.reported) { const note = prompt("What's wrong with it? (optional)"); if (note === null) return; const row = { id: crypto.randomUUID(), question_id: quiz.q.id, note: note.slice(0, 2000) }; data.reports.push(row); S.add('reports', row); quiz.reported = true; drawQuiz() }
})
document.addEventListener('keydown', e => { if (!quiz || quiz.conf || quiz.asking || e.metaKey || e.ctrlKey || e.altKey) return; const i = 'abcde'.indexOf(e.key.toLowerCase()); if (e.key.length === 1 && i >= 0) { quiz.pick = quiz.order[i]; drawQuiz() } })
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); if (e.target.id === 'why') return answer(quiz.asking, f.reason.trim() || "(can't explain)")
  const b = e.target.querySelector('.btn'); b.disabled = true
  if (e.target.id === 'login') { try { await S.signIn(f.email, f.password) } catch (x) { return login(x.message) } boot() }
  else { const row = { id: crypto.randomUUID(), paper: f.paper, score: +f.score, out_of: +f.out_of, taken_on: f.taken_on, by_area: {} }; try { if (row.score > row.out_of) throw new Error('The score is higher than the total.'); await S.addMock(row); data.mocks.push(row); papers() } catch (x) { papers('Not saved: ' + x.message) } }
})
// Pick up answers from her other device when the app comes back into view.
document.addEventListener('visibilitychange', async () => { if (document.visibilityState !== 'visible' || !data || S.demo || document.querySelector('dialog') || (!quiz && view === 'papers')) return
  try {
    const d = pickStudent(await S.load())
    // Keep anything she did while this was loading.
    for (const k of ['attempts', 'reports']) { const ids = new Set(d[k].map(r => r.id)); d[k].push(...data[k].filter(r => !ids.has(r.id))) }
    if (data.settings.set?.at > (d.settings.set?.at || '')) d.settings.set = data.settings.set
    data = d
    if (!quiz) render(); else if (!quiz.conf && !L.setState(data, quiz.set).left.some(q => q.id === quiz.q.id)) resume(quiz.set, quiz.from)
  } catch { }
})
async function boot() {
  try { if (!await S.session()) return login(); data = pickStudent(await S.load()); render() }
  catch (e) { show(html`<div class="login stack" style="max-width:360px;margin:20vh auto;padding:18px"><h1>Couldn't load</h1><p>${e.message}</p><a href="./">Try again</a></div>`) }
}
boot()
