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
    ],
  },
)
