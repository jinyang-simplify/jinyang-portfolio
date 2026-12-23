import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'

await rm('dist', { recursive: true, force: true })
await mkdir('dist/client/src', { recursive: true })
await mkdir('dist/server', { recursive: true })

// A fresh URL prevents a cached response from a previous deploy styling the new page.
const css = await readFile('src/styles.css')
const hash = createHash('sha256').update(css).digest('hex').slice(0, 16)
const stylesheet = `src/styles.${hash}.css`
const html = await readFile('index.html', 'utf8')
const link = 'href="./src/styles.css"'
if (!html.includes(link)) throw new Error('Missing homepage stylesheet link')
await writeFile(`dist/client/${stylesheet}`, css)
await writeFile('dist/client/index.html', html.replace(link, `href="./${stylesheet}"`))
// Keep the original path available to older pages.
await writeFile('dist/client/src/styles.css', css)
await cp('src/app.js', 'dist/client/src/app.js')
await cp('public', 'dist/client', { recursive: true })
await rm('dist/client/assets/projects/zoumaling/zoumaling-site-demo-original.mp4', { force: true })
await rm('dist/client/assets/projects/zoumaling/zoumaling-site-demo-720p.m4v', { force: true })
await cp('worker/index.js', 'dist/server/index.js')
console.log('Static site built to dist/')
