import { URL, KEY } from './config.js?v=06737c2f'
export const demo = new URLSearchParams(location.search).has('demo')
const sb = demo ? null : window.supabase.createClient(URL, KEY)
const BOX = 'outbox-v1', read = () => { try { return JSON.parse(localStorage.getItem(BOX)) || [] } catch { return [] } }, write = l => localStorage.setItem(BOX, JSON.stringify(l))
let me = null

async function all(table, order) {
  const out = []
  for (let i = 0; ; i += 1000) {
    const { data, error } = await sb.from(table).select('*').order(order).range(i, i + 999)
    if (error) throw error
    out.push(...data); if (data.length < 1000) return out
  }
}
export async function session() { if (demo) return true; const { data } = await sb.auth.getSession(); me = data.session?.user.id; return !!me }
export async function signIn(email, password) { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error }
export const signOut = () => sb.auth.signOut()

export async function load() {
  if (demo) return (await import('./demo.js?v=06737c2f')).data()
  await flush()
  const [profiles, concepts, questions, attempts, reports, mocks, settings] = await Promise.all([all('profiles', 'user_id'), all('concepts', 'sort'), all('questions', 'id'), all('attempts', 'id'), all('reports', 'id'), all('mocks', 'taken_on'), all('settings', 'user_id')])
  const role = profiles.find(p => p.user_id === me)?.role
  if (!role) throw new Error("This account doesn't have access yet.")
  const waiting = t => read().filter(x => x.table === t && x.user === me).map(x => x.row).filter(r => !({ attempts, reports })[t].some(y => y.id === r.id))
  return { role, concepts, questions, attempts: [...attempts, ...waiting('attempts')], reports: [...reports, ...waiting('reports')], mocks, settings: settings.find(x => x.user_id === me)?.data || {}, students: profiles.filter(p => p.role === 'student'), allSettings: settings }
}

// Answers go to the outbox first, so a dropped connection never loses one.
export function add(table, row) { if (demo) return; write([...read(), { table, row, user: me }]); flush() }
let busy = false
export async function flush() {
  if (busy || demo || !me) return
  busy = true
  try {
    // Re-read each time: answers can arrive while an earlier one is being sent.
    for (let x; x = read().find(x => x.user === me);) {
      const { error } = await sb.from(x.table).insert(x.row)
      if (error && error.code !== '23505') { console.warn('Will retry saving:', error.message); break }
      write(read().filter(y => y.row.id !== x.row.id))
    }
  } finally { busy = false }
}
export const pending = () => read().filter(x => x.user === me).length
export async function addMock(row) { if (demo) return; const { error } = await sb.from('mocks').insert(row); if (error) throw error }
export async function saveSettings(data) { if (demo) return; const { error } = await sb.from('settings').upsert({ data, user_id: me }, { onConflict: 'user_id' }); if (error) throw error }
addEventListener('online', flush)
