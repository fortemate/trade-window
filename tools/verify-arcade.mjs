import { readFile, readdir, lstat } from 'node:fs/promises'
import { deepStrictEqual, ok } from 'node:assert'
import { arcade } from './arcade.mjs'

const dir = new URL('../dist/', import.meta.url)
const entry = new URL('index.html', dir)
deepStrictEqual(await readdir(dir), ['index.html'])
ok((await lstat(entry)).isFile())
const page = await readFile(entry, 'utf8')
const prefix = '<script>const courseData='
const parts = page.split(prefix)
ok(parts.length === 2 && !page.includes('twLocalData'), 'Expected one public course')
const course = JSON.parse(parts[1].split(';\n', 1)[0])
ok(course.mode === 'arcade', 'Refusing to publish a private course')
deepStrictEqual(course, arcade())
console.log('Verified the standalone Arcade file and all ten fictional rounds.')
