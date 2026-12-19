import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import manifest from '../package.json' with { type: 'json' }
import catalog from '../gui/locales/en.json' with { type: 'json' }
import { CostContract } from '../src/rpc.ts'

const root = new URL('..', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, root), 'utf8')

const pluginToml = read('gui/plugin.toml')
const init = read('gui/init.ts')

const tomlString = (key: string) => new RegExp(`^${key} = "([^"]*)"$`, 'm').exec(pluginToml)?.[1]
const initConstant = (name: string) =>
  new RegExp(`^const ${name} = '([^']*)'$`, 'm').exec(init)?.[1]

await test('the package exports the desktop GUI manifest and publishes its folder', () => {
  assert.equal(manifest.exports['./gui-experimental'], './gui/plugin.toml')
  assert.ok(manifest.files.includes('gui'))
})

await test('the manifest names an entry that exists and asks only for plugin RPC', () => {
  const entry = tomlString('entry')

  assert.ok(entry !== undefined, 'plugin.toml has no entry')
  assert.ok(existsSync(new URL(`gui/${entry}`, root)), `gui/${entry} is missing`)
  assert.match(pluginToml, /^capabilities = \["server-rpc"\]$/m)
})

await test('the GUI calls the RPC the server registers', () => {
  assert.equal(initConstant('RPC_ID'), CostContract.id)
})

await test('the GUI icon is one of its own icons', () => {
  const [plugin, name] = (initConstant('ICON') ?? '').split(':')

  assert.equal(plugin, tomlString('id'))
  assert.ok(existsSync(new URL(`gui/icons/${name}.svg`, root)), `gui/icons/${name}.svg is missing`)
})

await test('every message the GUI shows is in the English catalog', () => {
  const keys = [...init.matchAll(/I18n\.T\('([^']+)'/g)].map(([, key]) => key)

  assert.ok(keys.length > 0)

  assert.deepEqual(
    keys.filter((key) => key === undefined || !Object.hasOwn(catalog, key)),
    [],
  )
})
