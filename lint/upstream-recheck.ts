import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  installedPluginTag,
  opencodeNotes,
  readSource,
  relocateNote,
  repoRoot,
  type OpencodeNote,
  type Relocation,
} from './upstream-notes.ts'

type Outcome = Relocation & { note: OpencodeNote }

const fileCache = new Map<string, Promise<string[] | null>>()

function fetchLines(tag: string, path: string): Promise<string[] | null> {
  const url = `https://raw.githubusercontent.com/anomalyco/opencode/${tag}/${path}`
  const lines =
    fileCache.get(url) ??
    fetch(url).then(async (response) => (response.ok ? (await response.text()).split('\n') : null))

  fileCache.set(url, lines)

  return lines
}

async function recheck(note: OpencodeNote, tag: string): Promise<Outcome> {
  const [previous, current] = await Promise.all([
    fetchLines(note.tag, note.path),
    fetchLines(tag, note.path),
  ])

  return { note, ...relocateNote(note, tag, { previous, current }) }
}

function rewrite(outcomes: readonly Outcome[]): void {
  const moves = outcomes.flatMap((outcome) =>
    'link' in outcome ? [{ note: outcome.note, link: outcome.link }] : [],
  )

  Map.groupBy(moves, (move) => move.note.file).forEach((fileMoves, file) => {
    const text = fileMoves.reduce(
      (source, { note, link }) => source.replace(note.link, link),
      readSource(file),
    )

    writeFileSync(join(repoRoot, file), text)
  })
}

const describe = (outcome: Outcome) =>
  'link' in outcome
    ? `moved   ${outcome.note.file}: ${outcome.link}`
    : `CHECK   ${outcome.note.file}: ${outcome.note.link}\n        ${outcome.problem}`

const tag = installedPluginTag()
const stale = opencodeNotes().filter((note) => note.tag !== tag)
const outcomes = await Promise.all(stale.map((note) => recheck(note, tag)))

rewrite(outcomes)
outcomes.forEach((outcome) => console.log(describe(outcome)))
console.log(`${stale.length} note(s) checked against ${tag}`)

if (outcomes.some((outcome) => 'problem' in outcome)) {
  process.exitCode = 1
}
