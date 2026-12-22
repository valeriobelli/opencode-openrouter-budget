import { defineConfig } from 'oxlint'
import commentBaseline from './lint/comment-baseline.json' with { type: 'json' }

export default defineConfig({
  plugins: ['typescript', 'unicorn', 'oxc', 'import', 'node', 'promise', 'jsx-a11y'],
  jsPlugins: [
    '@stylistic/eslint-plugin',
    'eslint-plugin-solid',
    { name: 'unicorn-js', specifier: 'eslint-plugin-unicorn' },
    './lint/no-comments.ts',
  ],
  categories: {
    correctness: 'error',
    suspicious: 'error',
    perf: 'error',
  },
  options: {
    typeAware: true,
    typeCheck: true,
    denyWarnings: true,
    reportUnusedDisableDirectives: 'error',
  },
  env: {
    builtin: true,
  },
  rules: {
    curly: ['error', 'all'],
    'no-else-return': 'error',
    eqeqeq: ['error', 'always'],
    'array-callback-return': 'error',
    'no-fallthrough': 'error',
    'no-implicit-coercion': 'error',
    'no-new-func': 'error',
    'no-script-url': 'error',
    'no-proto': 'error',
    'no-prototype-builtins': 'error',
    'prefer-object-has-own': 'error',
    'guard-for-in': 'error',

    'typescript/ban-ts-comment': ['error', { 'ts-expect-error': true }],
    'typescript/consistent-type-assertions': ['error', { objectLiteralTypeAssertions: 'never' }],
    'typescript/no-dynamic-delete': 'error',
    'typescript/no-empty-object-type': 'error',
    'typescript/no-explicit-any': 'error',
    'typescript/no-misused-promises': 'error',
    'typescript/no-non-null-asserted-nullish-coalescing': 'error',
    'typescript/no-non-null-assertion': 'error',
    'typescript/no-unnecessary-condition': 'error',
    'typescript/no-unsafe-argument': 'error',
    'typescript/no-unsafe-assignment': 'error',
    'typescript/no-unsafe-call': 'error',
    'typescript/no-unsafe-function-type': 'error',
    'typescript/no-unsafe-member-access': 'error',
    'typescript/no-unsafe-return': 'error',
    'typescript/only-throw-error': 'error',
    'typescript/prefer-promise-reject-errors': 'error',
    'typescript/restrict-plus-operands': 'error',
    'typescript/return-await': ['error', 'error-handling-correctness-only'],
    'typescript/strict-boolean-expressions': ['error', { allowNullableBoolean: true }],
    'typescript/switch-exhaustiveness-check': 'error',
    'typescript/use-unknown-in-catch-callback-variable': 'error',

    'unicorn/no-abusive-eslint-disable': 'error',
    'unicorn/no-document-cookie': 'error',
    'unicorn-js/prefer-early-return': ['error', { maximumStatements: 0 }],
    'import/no-cycle': 'error',
    'import/no-dynamic-require': 'error',
    'import/no-mutable-exports': 'error',
    'node/no-new-require': 'error',
    'node/no-path-concat': 'error',
    'promise/no-multiple-resolved': 'error',
    'promise/no-return-in-finally': 'error',

    'solid/components-return-once': 'error',
    'solid/event-handlers': 'error',
    'solid/imports': 'error',
    'solid/jsx-no-duplicate-props': 'error',
    'solid/jsx-no-script-url': 'error',
    'solid/jsx-no-undef': ['error', { typescriptEnabled: true }],
    'solid/jsx-uses-vars': 'error',
    'solid/no-accessor-as-prop': 'error',
    'solid/no-array-handlers': 'error',
    'solid/no-boolean-enumerated-attribute': 'error',
    'solid/no-destructure': 'error',
    'solid/no-innerhtml': 'error',
    'solid/no-module-scope-reactive-primitive': 'error',
    'solid/no-react-deps': 'error',
    'solid/no-react-specific-props': 'error',
    'solid/no-restated-default-options': 'error',
    'solid/no-store-mutation-outside-setter': 'error',
    'solid/no-unassigned-vars': 'error',
    'solid/no-unused-signal': 'error',
    'solid/no-write-in-pure-computation': 'error',
    'solid/prefer-for': 'error',
    'solid/reactivity': 'error',
    'solid/self-closing-comp': 'error',
    'solid/style-prop': 'error',
    'solid/validate-jsx-nesting': 'error',

    'local/no-comments': ['error', { baseline: commentBaseline }],

    '@stylistic/padding-line-between-statements': [
      'error',
      { blankLine: 'always', next: 'return', prev: '*' },
      { blankLine: 'always', next: '*', prev: ['const', 'let'] },
      { blankLine: 'any', next: ['const', 'let'], prev: ['const', 'let'] },
      { blankLine: 'always', next: ['multiline-expression', 'block-like'], prev: '*' },
      { blankLine: 'always', next: '*', prev: 'block-like' },
    ],
  },
  overrides: [
    {
      files: ['src/gui/**'],
      rules: {
        'import/default': 'off',
        'solid/reactivity': 'off',
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                regex: '^[^.@]',
                message: 'OpenCode Desktop provides only @opencode/plugin and @opencode/ui',
              },
              {
                group: ['@*/**', '!@opencode/plugin', '!@opencode/ui'],
                message: 'OpenCode Desktop provides only @opencode/plugin and @opencode/ui',
              },
              { regex: '^\\.\\./tui/', message: 'nothing imports src/tui' },
              {
                regex: '^\\.\\./server/',
                allowTypeImports: true,
                message: 'src/gui may import only types from src/server',
              },
            ],
          },
        ],
      },
    },
    {
      files: ['src/core/**'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              { regex: '^[^.]', message: 'src/core loads in OpenCode Desktop: import no packages' },
              { regex: '^\\.\\./(tui|gui)/', message: 'src/core imports only src/core' },
              {
                regex: '^\\.\\./server/',
                allowTypeImports: true,
                message: 'src/core may import only types from src/server',
              },
            ],
          },
        ],
      },
    },
    {
      files: ['src/server/**'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              { regex: '^\\.\\./(tui|gui)/', message: 'nothing imports src/tui or src/gui' },
            ],
          },
        ],
      },
    },
    {
      files: ['src/tui/**'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              { regex: '^\\.\\./gui/', message: 'nothing imports src/gui' },
              {
                group: ['../server/*', '!../server/rpc.ts'],
                allowTypeImports: true,
                message: 'src/tui imports from src/server only the RPC contract',
              },
            ],
          },
        ],
      },
    },
  ],
})
