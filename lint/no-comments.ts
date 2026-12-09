import { relative, sep } from 'node:path'
import type { RuleTester } from 'oxlint/plugins-dev'

type Rule = Parameters<RuleTester['run']>[1]

type RuleContext = Parameters<NonNullable<Rule['create']>>[0]

type Comment = ReturnType<RuleContext['sourceCode']['getAllComments']>[number]

type SourceLines = RuleContext['sourceCode']['lines']

const TOOL_DIRECTIVE =
  /^\*?\s*(@jsxImportSource\s|oxlint-(disable|enable)(-next-line|-line)?(\s|$))/

const UPSTREAM_ATTEMPT = /^[\s*]*upstream\s*:/i

const UPSTREAM_NOTE = /^ upstream: (\S+) +(\S.*)$/

const STANDALONE_CLOSER = /^\s*[)\]}]+[,;]?\s*$/

const PINNED_GITHUB_REF = /^(v?\d[\w.+-]*|[0-9a-f]{7,40})$/

const GITHUB_REF_VIEWS = new Set(['blob', 'tree', 'raw', 'blame'])

const GITHUB_PINNED_VIEWS = new Set(['issues', 'pull', 'commit', 'discussions'])

const isToolDirective = (comment: Comment) => TOOL_DIRECTIVE.test(comment.value)

const isUpstreamAttempt = (comment: Comment) => UPSTREAM_ATTEMPT.test(comment.value)

const hasNoteShape = (comment: Comment) =>
  comment.type === 'Line' && UPSTREAM_NOTE.test(comment.value)

const hasRealHost = (url: URL) =>
  url.hostname.split('.').length >= 2 && url.hostname.split('.').every(Boolean)

function githubLinkProblem(url: URL): string | null {
  const [, , view, ref] = url.pathname.split('/').filter(Boolean)

  if (view !== undefined && GITHUB_REF_VIEWS.has(view)) {
    return ref !== undefined && PINNED_GITHUB_REF.test(ref)
      ? null
      : 'pin the GitHub link to a tag or a commit SHA, not a branch'
  }

  return view !== undefined && GITHUB_PINNED_VIEWS.has(view)
    ? null
    : 'link to a file at a tag or SHA, an issue, a pull request, a commit or a discussion'
}

function linkProblem(link: string): string | null {
  if (/[<>]/.test(link) || !URL.canParse(link)) {
    return 'the link is not a URL'
  }

  const url = new URL(link)

  if (url.protocol !== 'https:') {
    return 'the link must use https'
  }

  if (!hasRealHost(url)) {
    return 'the link has no real host'
  }

  return url.hostname === 'github.com' ? githubLinkProblem(url) : null
}

function commentsStartingTheirLine(comments: readonly Comment[], lines: SourceLines) {
  return new Map(
    comments
      .filter(
        (comment) =>
          (lines[comment.loc.start.line - 1] ?? '').slice(0, comment.loc.start.column).trim() ===
          '',
      )
      .map((comment) => [comment.loc.start.line, comment]),
  )
}

function isCodeLine(text: string | undefined): boolean {
  return text !== undefined && text.trim() !== '' && !STANDALONE_CLOSER.test(text)
}

function annotatesCode(
  comment: Comment,
  lines: SourceLines,
  leading: ReadonlyMap<number, Comment>,
): boolean {
  const nextLine = comment.loc.end.line + 1
  const next = leading.get(nextLine)

  if (next) {
    return (isToolDirective(next) || hasNoteShape(next)) && annotatesCode(next, lines, leading)
  }

  return isCodeLine(lines[nextLine - 1])
}

function upstreamProblem(
  comment: Comment,
  lines: SourceLines,
  leading: ReadonlyMap<number, Comment>,
): string | null {
  const match = comment.type === 'Line' ? UPSTREAM_NOTE.exec(comment.value) : null

  if (!match) {
    return 'write it as `// upstream: https://<link> <reason>`'
  }

  if (leading.get(comment.loc.start.line) !== comment) {
    return 'put the note on a line of its own'
  }

  return (
    linkProblem(match[1] ?? '') ??
    (annotatesCode(comment, lines, leading) ? null : 'put the note directly above a line of code')
  )
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null

function allowedCount(options: readonly unknown[], file: string): number {
  const [settings] = options

  if (!isRecord(settings) || !isRecord(settings.baseline)) {
    return 0
  }

  const count = settings.baseline[file]

  return typeof count === 'number' ? count : 0
}

const projectPath = (context: RuleContext) =>
  relative(context.cwd, context.filename).split(sep).join('/')

function verdict(count: number, allowed: number): 'banned' | 'staleBaseline' | null {
  if (count > allowed) {
    return 'banned'
  }

  return count < allowed ? 'staleBaseline' : null
}

const noComments: Rule = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Ban comments; ratchet existing ones down through a per-file baseline.' },
    messages: {
      banned:
        'Comments are banned (docs/adr/0001-no-code-comments.md): name the what; put behaviour in openspec/specs, a decision in an ADR, a host quirk in a test or an `// upstream:` note. {{file}} may keep {{allowed}} comment(s), has {{count}}.',
      malformedUpstream: 'Malformed upstream note: {{problem}}.',
      staleBaseline:
        '{{file}} has {{count}} comment(s) but lint/comment-baseline.json allows {{allowed}}: lower the baseline to {{count}}.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          baseline: { type: 'object', additionalProperties: { type: 'integer', minimum: 1 } },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    return {
      Program(program) {
        const file = projectPath(context)
        const allowed = allowedCount(context.options, file)
        const { lines } = context.sourceCode
        const all = context.sourceCode.getAllComments()
        const leading = commentsStartingTheirLine(all, lines)
        const notDirectives = all.filter((comment) => !isToolDirective(comment))
        const attempts = notDirectives.filter(isUpstreamAttempt)
        const comments = notDirectives.filter((comment) => !isUpstreamAttempt(comment))
        const data = { file, allowed: String(allowed), count: String(comments.length) }

        attempts
          .map((comment) => ({ comment, problem: upstreamProblem(comment, lines, leading) }))
          .filter((note): note is { comment: Comment; problem: string } => note.problem !== null)
          .forEach(({ comment, problem }) =>
            context.report({ loc: comment.loc, messageId: 'malformedUpstream', data: { problem } }),
          )

        const messageId = verdict(comments.length, allowed)

        if (messageId === 'staleBaseline') {
          context.report({ node: program, messageId, data })

          return
        }

        if (messageId !== 'banned') {
          return
        }

        comments.forEach((comment) => context.report({ loc: comment.loc, messageId, data }))
      },
    }
  },
}

export default {
  meta: { name: 'local' },
  rules: { 'no-comments': noComments },
}
