import { describe, it } from 'node:test'
import { RuleTester } from 'oxlint/plugins-dev'
import plugin from '../lint/no-comments.ts'

RuleTester.describe = (text, fn) => {
  void describe(text, fn)
}

RuleTester.it = (text, fn) => {
  void it(text, fn)
}

const filename = 'src/example.tsx'
const baseline = (count: number) => [{ baseline: { 'src/example.tsx': count } }]
const pinned = 'https://github.com/o/r/blob/v1.2.3/a.ts#L3'
const malformed = (problem: string) => [{ messageId: 'malformedUpstream', data: { problem } }]

const NOT_A_NOTE = 'write it as `// upstream: https://<link> <reason>`'
const NOT_ABOVE_CODE = 'put the note directly above a line of code'
const NO_REAL_HOST = 'the link has no real host'
const NOT_A_URL = 'the link is not a URL'
const UNPINNED = 'pin the GitHub link to a tag or a commit SHA, not a branch'
const NOT_A_GITHUB_TARGET =
  'link to a file at a tag or SHA, an issue, a pull request, a commit or a discussion'
const badDirective = (problem: string) => [{ messageId: 'badDirective', data: { problem } }]
const note = (link: string) => `// upstream: ${link} reason\nshow()`

new RuleTester({ languageOptions: { parserOptions: { lang: 'tsx' } } }).run(
  'no-comments',
  plugin.rules['no-comments'],
  {
    valid: [
      { filename, code: 'const total = 1' },
      { filename, code: '/** @jsxImportSource solid-js */\nconst view = <div />' },
      { filename, code: '// @jsxImportSource @opentui/solid\nconst view = <box />' },
      { filename, code: '// oxlint-disable-next-line no-console\nconsole.log(1)' },
      { filename, code: '// kept\nconst total = 1', options: baseline(1) },
      { filename, code: `// upstream: ${pinned} show() resets the size\nshow()` },
      {
        filename,
        code: `// upstream: https://github.com/o/r/blob/0123abc/a.ts pinned to a SHA\nshow()`,
      },
      { filename, code: '// upstream: https://github.com/o/r/issues/12 tracked upstream\nshow()' },
      { filename, code: note('https://github.com/o/r/blob/v1.2.3-beta.1/a.ts') },
      { filename, code: note('https://github.com/o/r/tree/v1.2.3') },
      { filename, code: note('https://github.com/o/r/commit/0123abc') },
      { filename, code: note('https://raw.githubusercontent.com/o/r/v1.2.3/a.ts') },
      { filename, code: note('https://raw.githubusercontent.com/o/r/refs/tags/v1.2.3/a.ts') },
      { filename, code: '/* oxlint-disable no-console */\nconsole.log(1)' },
      {
        filename,
        code: 'const options = {\n  // upstream: https://example.com/docs dialogs run in modal mode\n  mode: 1,\n}',
      },
      {
        filename,
        code: '// kept\n// upstream: https://example.com/x host quirk\nconst total = 1',
        options: baseline(1),
      },
      {
        filename,
        code: `// upstream: ${pinned} a regex literal follows\n/a+/.test(text)`,
      },
      {
        filename,
        code: `// upstream: ${pinned} the cast is the host's\n// oxlint-disable-next-line no-console\nconsole.log(1)`,
      },
      {
        filename,
        code: `// upstream: ${pinned} show() calls replace()\n// upstream: https://example.com/b replace() resets the size\nshow()`,
      },
    ],
    invalid: [
      {
        filename,
        code: 'const total = 1 // what\n/* why */',
        errors: [{ messageId: 'banned' }, { messageId: 'banned' }],
      },
      {
        filename,
        code: '// kept\n// added\nconst total = 1',
        options: baseline(1),
        errors: [{ messageId: 'banned' }, { messageId: 'banned' }],
      },
      {
        filename,
        code: 'const total = 1',
        options: baseline(2),
        errors: [{ messageId: 'staleBaseline' }],
      },
      {
        filename,
        code: '// upstream: show() resets the size\nshow()',
        errors: malformed(NOT_A_URL),
      },
      {
        filename,
        code: '// upstream: https://example.com/x\nshow()',
        errors: malformed(NOT_A_NOTE),
      },
      {
        filename,
        code: '// upstream: http://example.com/x plain http\nshow()',
        errors: malformed('the link must use https'),
      },
      {
        filename,
        code: '//upstream: https://example.com/x no space after the slashes\nshow()',
        errors: malformed(NOT_A_NOTE),
      },
      {
        filename,
        code: '// Upstream: https://example.com/x capitalised\nshow()',
        errors: malformed(NOT_A_NOTE),
      },
      {
        filename,
        code: '/* upstream: https://example.com/x block comment */\nshow()',
        errors: malformed(NOT_A_NOTE),
      },
      {
        filename,
        code: '/** upstream: https://example.com/x JSDoc */\nshow()',
        errors: malformed(NOT_A_NOTE),
      },
      {
        filename,
        code: 'const view = (\n  <div>\n    {/* upstream: https://example.com/x in JSX */}\n  </div>\n)',
        errors: malformed(NOT_A_NOTE),
      },
      {
        filename,
        code: 'show() // upstream: https://example.com/x trailing the code',
        errors: malformed('put the note on a line of its own'),
      },
      {
        filename,
        code: '// upstream: https://example.com/x not above code\n\nshow()',
        errors: malformed(NOT_ABOVE_CODE),
      },
      {
        filename,
        code: 'show()\n// upstream: https://example.com/x at the end of the file',
        errors: malformed(NOT_ABOVE_CODE),
      },
      {
        filename,
        code: 'function show() {\n  run()\n  // upstream: https://example.com/x above a closer\n}',
        errors: malformed(NOT_ABOVE_CODE),
      },
      {
        filename,
        code: '// upstream: https://<link> placeholder\nshow()',
        errors: malformed(NOT_A_URL),
      },
      {
        filename,
        code: '// upstream: https://todo placeholder host\nshow()',
        errors: malformed(NO_REAL_HOST),
      },
      {
        filename,
        code: '// upstream: https://. dot host\nshow()',
        errors: malformed(NO_REAL_HOST),
      },
      {
        filename,
        code: '// upstream: https://github.com/o/r/blob/main/a.ts#L3 moves with main\nshow()',
        errors: malformed(UNPINNED),
      },
      {
        filename,
        code: '// upstream: https://github.com/o/r a whole repository\nshow()',
        errors: malformed(NOT_A_GITHUB_TARGET),
      },
      {
        filename,
        code: note('https://github.com/o/r/blob/2fa-fix/a.ts'),
        errors: malformed(UNPINNED),
      },
      {
        filename,
        code: note('https://github.com/o/r/blob/v2-wip/a.ts'),
        errors: malformed(UNPINNED),
      },
      {
        filename,
        code: note('https://www.github.com/o/r/blob/main/a.ts'),
        errors: malformed(UNPINNED),
      },
      {
        filename,
        code: note('https://raw.githubusercontent.com/o/r/main/a.ts'),
        errors: malformed(UNPINNED),
      },
      {
        filename,
        code: note('https://raw.githubusercontent.com/o/r/refs/heads/v1.2.3/a.ts'),
        errors: malformed(UNPINNED),
      },
      {
        filename,
        code: note('https://raw.githubusercontent.com/o/r/v1.2.3'),
        errors: malformed(NOT_A_GITHUB_TARGET),
      },
      {
        filename,
        code: note('https://github.com/o/r/blob/v1.0.0'),
        errors: malformed(NOT_A_GITHUB_TARGET),
      },
      {
        filename,
        code: note('https://github.com/o/r/issues'),
        errors: malformed(NOT_A_GITHUB_TARGET),
      },
      {
        filename,
        code: note('https://github.com/o/r/commit/main'),
        errors: malformed(NOT_A_GITHUB_TARGET),
      },
      {
        filename,
        code: '// oxlint-disable-next-line local/no-comments\n// smuggled\nshow()',
        errors: [
          ...badDirective('local/no-comments cannot be turned off'),
          { messageId: 'banned' },
        ],
      },
      {
        filename,
        code: '// oxlint-disable-next-line no-console, local/no-comments\nconsole.log(1)',
        errors: badDirective('local/no-comments cannot be turned off'),
      },
      {
        filename,
        code: '// oxlint-disable-next-line\nconsole.log(1)',
        errors: badDirective('name the rules the directive turns off'),
      },
      {
        filename,
        code: '// oxlint-disable-next-line no-console -- the host logs here\nconsole.log(1)',
        errors: badDirective(
          'drop the description after `--`; put the why in an `// upstream:` note, a spec or an ADR',
        ),
      },
      {
        filename,
        code: '// @ts-expect-error the host type is wrong\nshow()',
        errors: [{ messageId: 'banned' }],
      },
      {
        filename,
        code: 'const view = /*#__PURE__*/ make()',
        errors: [{ messageId: 'banned' }],
      },
      {
        filename,
        code: '// upstream: https://example.com/x reason\n// stray\nshow()',
        errors: [...malformed(NOT_ABOVE_CODE), { messageId: 'banned' }],
      },
    ],
  },
)
