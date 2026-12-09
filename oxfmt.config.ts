import { defineConfig } from 'oxfmt'

export default defineConfig({
  semi: false,
  singleQuote: true,
  ignorePatterns: ['.changeset/*.md', '.agents/skills/openspec*/**'],
})
