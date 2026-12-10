import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export const repoRoot = new URL('..', import.meta.url).pathname

const OPENCODE_NOTE =
  /\/\/ upstream: (?<link>https:\/\/github\.com\/anomalyco\/opencode\/(?<view>blob|tree|raw|blame)\/(?<tag>[^/\s]+)\/(?<path>[^#\s]+)(?:#L(?<from>\d+)(?:-L(?<to>\d+))?)?)/g

export interface OpencodeNote {
  file: string
  link: string
  view: string
  tag: string
  path: string
  from: number | null
  to: number | null
}

export const trackedSourceFiles = (): string[] =>
  execFileSync('git', ['ls-files', '-z', '--', '*.ts', '*.tsx', '*.mts', '*.cts'], {
    cwd: repoRoot,
    encoding: 'utf8',
  })
    .split('\0')
    .filter(Boolean)

export const readSource = (file: string): string => readFileSync(join(repoRoot, file), 'utf8')

const lineNumber = (value: string | undefined): number | null =>
  value === undefined ? null : Number(value)

export const opencodeNotes = (): OpencodeNote[] =>
  trackedSourceFiles().flatMap((file) =>
    [...readSource(file).matchAll(OPENCODE_NOTE)].flatMap(({ groups }) => {
      const { link, view, tag, path } = groups ?? {}

      if (link === undefined || view === undefined || tag === undefined || path === undefined) {
        return []
      }

      const from = lineNumber(groups?.from)

      return [{ file, link, view, tag, path, from, to: lineNumber(groups?.to) ?? from }]
    }),
  )

export function installedPluginTag(): string {
  const manifest: unknown = JSON.parse(
    readFileSync(join(repoRoot, 'node_modules/@opencode/plugin/package.json'), 'utf8'),
  )

  if (
    typeof manifest !== 'object' ||
    manifest === null ||
    !('version' in manifest) ||
    typeof manifest.version !== 'string'
  ) {
    throw new Error('node_modules/@opencode/plugin/package.json has no version')
  }

  return `v${manifest.version}`
}

export type Relocation = { link: string } | { problem: string }

export interface NoteSources {
  previous: readonly string[] | null
  current: readonly string[] | null
}

const anchor = (from: number, to: number) => (from === to ? `#L${from}` : `#L${from}-L${to}`)

function blockStarts(lines: readonly string[], block: readonly string[]): number[] {
  return lines
    .map((_, start) => start)
    .filter((start) => block.every((line, offset) => lines[start + offset] === line))
}

function relocateLines(
  base: string,
  tag: string,
  block: readonly string[],
  current: readonly string[],
): Relocation {
  const starts = blockStarts(current, block)

  if (starts.length === 0) {
    return { problem: `the cited lines changed in ${tag}: read them again and rewrite the note` }
  }

  const [start] = starts

  if (starts.length > 1 || start === undefined) {
    return {
      problem: `the cited lines appear ${starts.length} times in ${tag}: pick the right ones by hand`,
    }
  }

  return { link: `${base}${anchor(start + 1, start + block.length)}` }
}

export function relocateNote(note: OpencodeNote, tag: string, sources: NoteSources): Relocation {
  const base = `https://github.com/anomalyco/opencode/${note.view}/${tag}/${note.path}`

  if (!sources.current) {
    return { problem: `${note.path} does not exist at ${tag}` }
  }

  if (note.from === null || note.to === null) {
    return { link: base }
  }

  if (!sources.previous) {
    return { problem: `${note.path} could not be read at ${note.tag}` }
  }

  return relocateLines(base, tag, sources.previous.slice(note.from - 1, note.to), sources.current)
}
