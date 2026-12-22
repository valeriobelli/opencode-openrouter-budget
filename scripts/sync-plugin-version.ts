import { readFileSync, writeFileSync } from 'node:fs'

const MANIFEST = new URL('../src/plugin.toml', import.meta.url)
const VERSION_LINE = /^version = "[^"]*"$/m

const manifest: unknown = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
)

if (typeof manifest !== 'object' || manifest === null || !('version' in manifest)) {
  throw new Error('package.json has no version')
}

const pluginToml = readFileSync(MANIFEST, 'utf8')

if (!VERSION_LINE.test(pluginToml)) {
  throw new Error('src/plugin.toml has no version line')
}

writeFileSync(MANIFEST, pluginToml.replace(VERSION_LINE, `version = "${String(manifest.version)}"`))
