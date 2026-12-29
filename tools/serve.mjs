import { createServer } from 'node:http'
import { arcade } from './arcade.mjs'
import { readGrid } from './matches.mjs'
import { render } from './render.mjs'

const args = process.argv.slice(2)
if (args.length && (args.length !== 2 || args[0] !== '--grid'))
  throw new Error('Usage: npm start or npm run play:grid -- /external/path/episodes.js')
const course = args.length ? await readGrid(args[1]) : arcade()
// Private HTML is assembled in memory only. Do not serve the working tree.
const html = Buffer.from(await render(course))
const host = '127.0.0.1'
const server = createServer((req, res) => {
  if (
    req.method !== 'GET' ||
    req.url !== '/' ||
    req.headers.host !== host + ':' + server.address().port
  ) {
    res.writeHead(404).end()
    return
  }
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': html.byteLength,
    'Cache-Control': 'no-store',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy':
      "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; frame-ancestors 'none'",
  })
  res.end(html)
})
server.listen(course.mode === 'grid' ? 4191 : 4190, host, () => {
  console.log(
    'Trade Window · ' + course.mode + ' · http://' + host + ':' + server.address().port + '/',
  )
})
