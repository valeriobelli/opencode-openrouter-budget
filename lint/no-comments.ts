import { relative, sep } from 'node:path'
import type { RuleTester } from 'oxlint/plugins-dev'

type Rule = Parameters<RuleTester['run']>[1]

type RuleContext = Parameters<NonNullable<Rule['create']>>[0]

type Comment = ReturnType<RuleContext['sourceCode']['getAllComments']>[number]

const TOOL_DIRECTIVE =
  /^\*?\s*(@jsxImportSource\s|oxlint-(disable|enable)(-next-line|-line)?(\s|$))/

const UPSTREAM_PREFIX = /^\s*upstream:/

const UPSTREAM_NOTE = /^ upstream: https:\/\/\S+ +\S.*$/

const isToolDirective = (comment: Comment) => TOOL_DIRECTIVE.test(comment.value)

const isUpstreamAttempt = (comment: Comment) => UPSTREAM_PREFIX.test(comment.value)

type SourceLines = RuleContext['sourceCode']['lines']

const startsItsLine = (comment: Comment, lines: SourceLines) =>
  (lines[comment.loc.start.line - 1] ?? '').slice(0, comment.loc.start.column).trim() === ''

const CODE_LINE = /^\s*[^\s/]/

const precedesCode = (comment: Comment, lines: SourceLines) =>
  CODE_LINE.test(lines[comment.loc.end.line] ?? '')

const isUpstreamNote = (comment: Comment, lines: SourceLines) =>
  comment.type === 'Line' &&
  UPSTREAM_NOTE.test(comment.value) &&
  startsItsLine(comment, lines) &&
  precedesCode(comment, lines)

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
        'Comments are banned (docs/adr/0001-no-code-comments.md): name the what, put behaviour in openspec/specs, a decision in an ADR, a host quirk in a test or an `// upstream:` note. {{file}} may keep {{allowed}} comment(s), has {{count}}.',
      malformedUpstream:
        'Write an upstream note as one line comment on its own line, directly above the code: `// upstream: https://<link> <reason>`.',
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
        const remaining = context.sourceCode
          .getAllComments()
          .filter((c) => !isToolDirective(c) && !isUpstreamNote(c, lines))
        const malformedUpstream = remaining.filter(isUpstreamAttempt)
        const comments = remaining.filter((c) => !isUpstreamAttempt(c))
        const data = { file, allowed: String(allowed), count: String(comments.length) }

        malformedUpstream.forEach((comment) =>
          context.report({ loc: comment.loc, messageId: 'malformedUpstream', data }),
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
