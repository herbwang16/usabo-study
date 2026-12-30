// Browsers reuse files for 10 minutes. A ?v= tag that changes with the content makes each release load fresh.
// Run `npm run stamp` before committing; the tests fail if it was forgotten.
import { readFileSync as read, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const files = ['index.html', 'js/app.js', 'js/store.js', 'js/demo.js', 'js/logic.js', 'js/reader.js', 'js/config.js', 'style.css']
const bare = s => s.replace(/\?v=[0-9a-f]{8}/g, '')
const text = files.map(f => [f, bare(read(new URL('../' + f, import.meta.url), 'utf8'))])
const v = createHash('sha256').update(JSON.stringify(text)).digest('hex').slice(0, 8)
const stamped = text.map(([f, s]) => [f, f === 'index.html' ? s.replace(/(href="style\.css|src="js\/app\.js)/g, `$1?v=${v}`) : s.replace(/((?:from |import\()'\.\/\w+\.js)/g, `$1?v=${v}`)])
export const stale = () => stamped.filter(([f, s]) => read(new URL('../' + f, import.meta.url), 'utf8') !== s).map(([f]) => f)
if (process.argv[1]?.endsWith('stamp.js')) for (const [f, s] of stamped) writeFileSync(new URL('../' + f, import.meta.url), s)
