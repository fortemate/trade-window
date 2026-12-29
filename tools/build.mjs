import { mkdir, lstat, writeFile, readdir, rename, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { arcade } from './arcade.mjs'
import { render } from './render.mjs'

if (process.argv.length !== 2) throw new Error('The public build accepts no data or options.')
const target = fileURLToPath(new URL('../dist/', import.meta.url)).slice(0, -1)
await mkdir(target, { recursive: true })
if (
  !(await lstat(target)).isDirectory() ||
  (await readdir(target)).some((x) => x !== 'index.html')
) {
  throw new Error('Unexpected dist contents. Inspect them before rebuilding.')
}
const dir = await mkdtemp(join(target, '.arcade-'))
try {
  const page = await render(arcade())
  await writeFile(join(dir, 'index.html'), page, { flag: 'wx' })
  await rename(join(dir, 'index.html'), join(target, 'index.html'))
  console.log('Built dist/index.html · Arcade · 10 original levels')
} finally {
  await rm(dir, { recursive: true, force: true })
}
