import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import baseline from '../lint/comment-baseline.json' with { type: 'json' }

const root = new URL('..', import.meta.url).pathname

const OPENCODE_NOTE =
  /\/\/ upstream: (https:\/\/github\.com\/anomalyco\/opencode\/(?:blob|tree|raw|blame)\/([^/\s]+)\/\S*)/g

const PINNED_OPENCODE_LINK =
  /https:\/\/(?:github\.com\/anomalyco\/opencode\/(?:blob|tree|raw|blame)|raw\.githubusercontent\.com\/anomalyco\/opencode)\/[^/\s)]+\/\S*/g

const DISABLE_DIRECTIVE =
  /^\s*(?:\/\/|\/\*)\s*(?:eslint|oxlint)-disable(?:-next-line|-line)?(?<rules>[^\n]*)$/gm

const read = (file: string) => readFileSync(join(root, file), 'utf8')

const trackedSourceFiles = (): string[] =>
  execFileSync('git', ['ls-files', '-z', '--', '*.ts', '*.tsx', '*.mts', '*.cts'], {
    cwd: root,
    encoding: 'utf8',
  })
    .split('\0')
    .filter(Boolean)

function installedPluginTag(): string {
  const manifest: unknown = JSON.parse(read('node_modules/@opencode/plugin/package.json'))

  assert.ok(
    typeof manifest === 'object' && manifest !== null && 'version' in manifest,
    'expected @opencode/plugin to be installed',
  )

  return `v${String(manifest.version)}`
}

const turnsOffNoComments = (rules: string) => {
  const names = rules
    .replace(/\*\/\s*$/, '')
    .split(/[\s,]+/)
    .filter(Boolean)

  return names.length === 0 || names.includes('local/no-comments')
}

void test('every OpenCode upstream note links the installed @opencode/plugin version', () => {
  const tag = installedPluginTag()
  const notes = trackedSourceFiles().flatMap((file) =>
    [...read(file).matchAll(OPENCODE_NOTE)].map(([, link, noteTag]) => ({ file, link, noteTag })),
  )

  assert.ok(notes.length > 0, 'expected upstream notes that link anomalyco/opencode')

  assert.deepEqual(
    notes.filter((note) => note.noteTag !== tag).map(({ file, link }) => `${file}: ${link}`),
    [],
    `re-read these notes at ${tag}, then update their tag and line numbers`,
  )
})

void test('no ADR links OpenCode code at a tag, so the version lives only in upstream notes', () => {
  const links = readdirSync(join(root, 'docs/adr'))
    .filter((file) => file.endsWith('.md'))
    .flatMap((file) =>
      [...read(join('docs/adr', file)).matchAll(PINNED_OPENCODE_LINK)].map(
        ([link]) => `${file}: ${link}`,
      ),
    )

  assert.deepEqual(links, [], 'move the host fact to an upstream note on the code that uses it')
})

void test('no file turns off local/no-comments with a disable directive', () => {
  const offenders = trackedSourceFiles().flatMap((file) =>
    [...read(file).matchAll(DISABLE_DIRECTIVE)]
      .filter(({ groups }) => turnsOffNoComments(groups?.rules ?? ''))
      .map(([directive]) => `${file}: ${directive.trim()}`),
  )

  assert.deepEqual(offenders, [])
})

void test('every file in the comment baseline exists', () => {
  assert.deepEqual(
    Object.keys(baseline).filter((file) => !existsSync(join(root, file))),
    [],
    'delete these entries from lint/comment-baseline.json',
  )
})
