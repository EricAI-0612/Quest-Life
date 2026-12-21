import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const css = readFileSync(fileURLToPath(new URL('./quest-ui.css', import.meta.url)), 'utf8')
const entry = readFileSync(fileURLToPath(new URL('./main.tsx', import.meta.url)), 'utf8')

test('quest dialogs are fixed, centered overlays and the responsive UI stylesheet is loaded', () => {
  assert.match(css, /\.modal-backdrop\s*\{[^}]*position:\s*fixed/s)
  assert.match(css, /\.modal-backdrop\s*\{[^}]*inset:\s*0/s)
  assert.match(css, /\.modal-backdrop\s*\{[^}]*z-index:\s*20/s)
  assert.match(css, /\.modal-backdrop\s*\{[^}]*place-items:\s*center/s)
  assert.match(css, /\.content-wrap\s*\{[^}]*1120px/s)
  assert.match(css, /@media\s*\(max-width:\s*760px\)/)
  assert.match(css, /@media\s*\(max-width:\s*420px\)/)
  assert.match(entry, /import ['"]\.\/quest-ui\.css['"]/) 
})
