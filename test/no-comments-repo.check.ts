import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import baseline from '../lint/comment-baseline.json' with { type: 'json' }
import { readSource, repoRoot, trackedSourceFiles } from '../lint/upstream-notes.ts'

const DISABLE_DIRECTIVE =
  /^\s*(?:\/\/|\/\*)\s*(?:eslint|oxlint)-disable(?:-next-line|-line)?(?<rules>[^\n]*)$/gm

const turnsOffNoComments = (rules: string) => {
  const names = rules
    .replace(/\*\/\s*$/, '')
    .split(/[\s,]+/)
    .filter(Boolean)

  return names.length === 0 || names.includes('local/no-comments')
}

void test('no file turns off local/no-comments with a disable directive', () => {
  const offenders = trackedSourceFiles().flatMap((file) =>
    [...readSource(file).matchAll(DISABLE_DIRECTIVE)]
      .filter(({ groups }) => turnsOffNoComments(groups?.rules ?? ''))
      .map(([directive]) => `${file}: ${directive.trim()}`),
  )

  assert.deepEqual(offenders, [])
})

void test('every file in the comment baseline exists', () => {
  assert.deepEqual(
    Object.keys(baseline).filter((file) => !existsSync(join(repoRoot, file))),
    [],
    'delete these entries from lint/comment-baseline.json',
  )
})
