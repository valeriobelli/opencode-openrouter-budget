import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  installedPluginTag,
  opencodeNotes,
  relocateNote,
  repoRoot,
  type OpencodeNote,
} from '../lint/upstream-notes.ts'

void test('every OpenCode upstream note links the installed @opencode/plugin version', () => {
  const tag = installedPluginTag()
  const notes = opencodeNotes()

  assert.ok(notes.length > 0, 'expected upstream notes that link anomalyco/opencode')

  assert.deepEqual(
    notes.filter((note) => note.tag !== tag).map(({ file, link }) => ({ file, link })),
    [],
    `run \`pnpm run upstream:recheck\` to move these notes to ${tag}`,
  )
})

const PINNED_OPENCODE_LINK =
  /https:\/\/(?:github\.com\/anomalyco\/opencode\/(?:blob|tree|raw|blame)|raw\.githubusercontent\.com\/anomalyco\/opencode)\/[^/\s)]+\/\S*/g

void test('no ADR links OpenCode code at a tag, so the version lives only in upstream notes', () => {
  const adrDir = join(repoRoot, 'docs/adr')
  const links = readdirSync(adrDir)
    .filter((file) => file.endsWith('.md'))
    .flatMap((file) =>
      [...readFileSync(join(adrDir, file), 'utf8').matchAll(PINNED_OPENCODE_LINK)].map(
        ([link]) => `${file}: ${link}`,
      ),
    )

  assert.deepEqual(links, [], 'move the host fact to an upstream note on the code that uses it')
})

const note: OpencodeNote = {
  file: 'src/a.ts',
  link: 'https://github.com/anomalyco/opencode/blob/v1.0.0/a.ts#L2-L3',
  view: 'blob',
  tag: 'v1.0.0',
  path: 'a.ts',
  from: 2,
  to: 3,
}

const previous = ['a', 'b', 'c', 'd']

void test('a recheck moves a note whose cited lines moved to their new line numbers', () => {
  assert.deepEqual(relocateNote(note, 'v2.0.0', { previous, current: ['x', 'a', 'b', 'c'] }), {
    link: 'https://github.com/anomalyco/opencode/blob/v2.0.0/a.ts#L3-L4',
  })
})

void test('a recheck asks for a human when the cited lines changed', () => {
  assert.ok('problem' in relocateNote(note, 'v2.0.0', { previous, current: ['a', 'B', 'c'] }))
})

void test('a recheck asks for a human when the cited lines appear more than once', () => {
  assert.ok('problem' in relocateNote(note, 'v2.0.0', { previous, current: ['b', 'c', 'b', 'c'] }))
})

void test('a recheck asks for a human when the cited file is gone', () => {
  assert.ok('problem' in relocateNote(note, 'v2.0.0', { previous, current: null }))
})
