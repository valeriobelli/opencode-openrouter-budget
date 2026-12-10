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

const LINT_DIRECTIVE = /^\*?\s*oxlint-(?:disable|enable)(?:-next-line|-line)?(?<rules>.*)$/s

const PINNED_GITHUB_REF = /^(v?\d+(\.\d+)+([-+][\w.-]+)?|[0-9a-f]{7,40})$/

const COMMIT_SHA = /^[0-9a-f]{7,40}$/

const ISSUE_NUMBER = /^\d+$/

const GITHUB_HOSTS = new Set(['github.com', 'www.github.com'])

const RAW_GITHUB_HOST = 'raw.githubusercontent.com'

const UNPINNED = 'pin the GitHub link to a tag or a commit SHA, not a branch'

const NOT_A_GITHUB_TARGET =
  'link to a file at a tag or SHA, an issue, a pull request, a commit or a discussion'

const isToolDirective = (comment: Comment) => TOOL_DIRECTIVE.test(comment.value)

function directiveProblem(comment: Comment): string | null {
  const rules = LINT_DIRECTIVE.exec(comment.value)?.groups?.rules

  if (rules === undefined) {
    return null
  }

  if (rules.includes('--')) {
    return 'drop the description after `--`; put the why in an `// upstream:` note, a spec or an ADR'
  }

  const names = rules.split(/[\s,]+/).filter(Boolean)

  if (names.length === 0) {
    return 'name the rules the directive turns off'
  }

  return names.includes('local/no-comments') ? 'local/no-comments cannot be turned off' : null
}

const isUpstreamAttempt = (comment: Comment) => UPSTREAM_ATTEMPT.test(comment.value)

const hasNoteShape = (comment: Comment) =>
  comment.type === 'Line' && UPSTREAM_NOTE.test(comment.value)

const hasRealHost = (url: URL) =>
  url.hostname.split('.').length >= 2 && url.hostname.split('.').every(Boolean)

const isPinned = (ref: string | undefined) => ref !== undefined && PINNED_GITHUB_REF.test(ref)

const matches = (pattern: RegExp, value: string | undefined) =>
  value !== undefined && pattern.test(value)

type PathCheck = (rest: readonly string[]) => string | null

const pinnedFile: PathCheck = ([ref, ...path]) => {
  if (!isPinned(ref)) {
    return UNPINNED
  }

  return path.length > 0 ? null : NOT_A_GITHUB_TARGET
}

const pinnedTree: PathCheck = ([ref]) => (isPinned(ref) ? null : UNPINNED)

const commit: PathCheck = ([sha]) => (matches(COMMIT_SHA, sha) ? null : NOT_A_GITHUB_TARGET)

const numbered: PathCheck = ([id]) => (matches(ISSUE_NUMBER, id) ? null : NOT_A_GITHUB_TARGET)

const GITHUB_VIEW_CHECKS = new Map<string, PathCheck>([
  ['blob', pinnedFile],
  ['raw', pinnedFile],
  ['blame', pinnedFile],
  ['tree', pinnedTree],
  ['commit', commit],
  ['issues', numbered],
  ['pull', numbered],
  ['discussions', numbered],
])

function githubLinkProblem(url: URL): string | null {
  const [, , view = '', ...rest] = url.pathname.split('/').filter(Boolean)
  const check = GITHUB_VIEW_CHECKS.get(view)

  return check ? check(rest) : NOT_A_GITHUB_TARGET
}

function rawGithubLinkProblem(url: URL): string | null {
  const [, , ref, ...path] = url.pathname.split('/').filter(Boolean)

  if (ref !== 'refs') {
    return pinnedFile([ref ?? '', ...path])
  }

  const [kind, ...tagged] = path

  return kind === 'tags' ? pinnedFile(tagged) : UNPINNED
}

function hostProblem(url: URL): string | null {
  if (GITHUB_HOSTS.has(url.hostname)) {
    return githubLinkProblem(url)
  }

  return url.hostname === RAW_GITHUB_HOST ? rawGithubLinkProblem(url) : null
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

  return hostProblem(url)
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
      badDirective: 'Lint directive: {{problem}}.',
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
        const directives = all.filter(isToolDirective)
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

        directives
          .map((comment) => ({ comment, problem: directiveProblem(comment) }))
          .filter(
            (directive): directive is { comment: Comment; problem: string } =>
              directive.problem !== null,
          )
          .forEach(({ comment, problem }) =>
            context.report({ loc: comment.loc, messageId: 'badDirective', data: { problem } }),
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
