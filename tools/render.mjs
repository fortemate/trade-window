import { readFile, lstat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
// The renderer only reads named assets. There is deliberately no static
// directory copy, match file search, network request or environment lookup.
async function read(name, encoding) {
  const filename = join(root, name)
  if (!(await lstat(filename)).isFile()) throw new Error('Expected regular file ' + name)
  return readFile(filename, encoding)
}
const text = (name) => read(name, 'utf8')
function json(value) {
  return JSON.stringify(value).replaceAll('<', '\\u003c')
}

export function validate(data) {
  if (
    !['arcade', 'grid'].includes(data.mode) ||
    !data.id ||
    !Array.isArray(data.rounds) ||
    data.rounds.length !== 10
  )
    throw new Error('Invalid course')
  if (
    data.mode === 'arcade' &&
    Object.keys(data).some((k) => !['mode', 'id', 'rounds'].includes(k))
  )
    throw new Error('Unexpected public course data')
  let previous = Infinity
  for (const ep of data.rounds) {
    if (
      !Number.isSafeInteger(ep.ms) ||
      ep.ms < 500 ||
      ep.ms > 2000 ||
      ep.ms >= previous ||
      !Number.isFinite(ep.theta) ||
      Math.abs(ep.theta) > Math.PI + 0.000001 ||
      !Number.isFinite(ep.gap) ||
      ep.gap < 0.08 ||
      ep.gap > 0.65
    )
      throw new Error('Invalid or non-decreasing window')
    if (
      data.mode === 'arcade' &&
      (!ep.sector || Object.keys(ep).some((k) => !['sector', 'ms', 'theta', 'gap'].includes(k)))
    )
      throw new Error('Unexpected public level data')
    previous = ep.ms
  }
}

export async function render(data) {
  validate(data)
  let css = await text('src/style.css')
  for (const name of ['anton.woff2', 'dm.woff2', 'arena.png']) {
    const font = name.endsWith('woff2')
    const b64 = await read('assets/' + (font ? 'fonts/' : '') + name, 'base64')
    css = css.replace(
      'art/' + name,
      'data:' + (font ? 'font/woff2' : 'image/png') + ';base64,' + b64,
    )
  }
  const bank = {}
  for (const name of ['music', 'hit', 'award', 'miss', 'shot'])
    bank[name] = await read('assets/audio/' + name + '.wav', 'base64')
  const code = await Promise.all(
    ['course', 'sound', 'arena', 'play'].map((name) => text('src/' + name + '.js')),
  )
  const script = ['const courseData=' + json(data), 'const soundBank=' + json(bank), ...code].join(
    ';\n',
  )
  const notices = await Promise.all(
    ['Anton', 'DM'].map((font) => text('assets/fonts/' + font + '-LICENSE')),
  )
  const template = await text('src/index.html')
  const credit =
    '<!-- Trade Window · Fortemate · AGPL-3.0-only · https://github.com/fortemate/trade-window\n' +
    notices.join('\n').replaceAll('--', '—') +
    '\n-->'
  const html = template
    .replace('<!-- ARCADE_STYLE -->', () => credit + '\n<style>' + css + '</style>')
    .replace('<!-- ARCADE_SCRIPT -->', () => '<script>' + script + '</script>')
  if (
    !html.includes('<script>const courseData=') ||
    !html.includes('<style>') ||
    css.includes('art/')
  )
    throw new Error('Cannot inline game resources')
  return html
}
