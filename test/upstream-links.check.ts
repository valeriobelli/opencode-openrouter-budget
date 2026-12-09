import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const root = new URL('..', import.meta.url).pathname
const SOURCE_DIRS = ['src', 'lint', 'test']
const OPENCODE_NOTE =
  /\/\/ upstream: https:\/\/github\.com\/anomalyco\/opencode\/(?:blob|tree|raw|blame)\/([^/\s]+)\//g

const installedPluginVersion = (): unknown => {
  const manifest: unknown = JSON.parse(
    readFileSync(join(root, 'node_modules/@opencode/plugin/package.json'), 'utf8'),
  )

  return typeof manifest === 'object' && manifest !== null && 'version' in manifest
    ? manifest.version
    : undefined
}

const sourceFiles = (): string[] =>
  SOURCE_DIRS.flatMap((dir) =>
    readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.(ts|tsx)$/.test(file))
      .map((file) => join(dir, file)),
  )

const opencodeNoteTags = () =>
  sourceFiles().flatMap((file) =>
    [...readFileSync(join(root, file), 'utf8').matchAll(OPENCODE_NOTE)].map((match) => ({
      file,
      tag: match[1],
    })),
  )

void test('every OpenCode upstream note links the installed @opencode/plugin version', () => {
  const tag = `v${String(installedPluginVersion())}`
  const notes = opencodeNoteTags()

  assert.ok(notes.length > 0, 'expected upstream notes that link anomalyco/opencode')

  assert.deepEqual(
    notes.filter((note) => note.tag !== tag),
    [],
    `re-check these notes against ${tag} and update their links`,
  )
})
