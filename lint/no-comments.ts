import { relative, sep } from 'node:path'
import type { RuleTester } from 'oxlint/plugins-dev'

type Rule = Parameters<RuleTester['run']>[1]

type RuleContext = Parameters<NonNullable<Rule['create']>>[0]

type Comment = ReturnType<RuleContext['sourceCode']['getAllComments']>[number]

const TOOL_DIRECTIVE =
  /^\*?\s*(@jsxImportSource\s|oxlint-(disable|enable)(-next-line|-line)?(\s|$))/

const isToolDirective = (comment: Comment) => TOOL_DIRECTIVE.test(comment.value)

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
        'Comments are banned (docs/adr/0001-no-code-comments.md): name the what, move the why into an ADR. {{file}} may keep {{allowed}} comment(s), has {{count}}.',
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
        const comments = context.sourceCode.getAllComments().filter((c) => !isToolDirective(c))
        const data = { file, allowed: String(allowed), count: String(comments.length) }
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
