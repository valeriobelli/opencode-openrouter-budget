import assert from 'node:assert/strict'
import { test } from 'node:test'
import { decodeCredits, decodeKeyInfo, decodeLegacyAuthKey } from '../src/server/decode.ts'

await test('decodes a real GET /api/v1/key response and drops unmodelled fields', () => {
  const keyInfo = decodeKeyInfo({
    data: {
      label: 'sk-or-v1-813...482',
      is_management_key: false,
      is_provisioning_key: false,
      limit: 100,
      limit_reset: 'weekly',
      limit_remaining: 70.559155531,
      include_byok_in_limit: false,
      budgets: [{ scope: 'workspace_default_member', limit_usd: 5000, spend_usd: 448.789 }],
      effective_budget: {
        scope: 'workspace',
        limit_usd: 500,
        spend_usd: 120,
        remaining_usd: 380,
        reset_interval: 'monthly',
        include_byok: false,
      },
      usage: 332.585486083,
      usage_daily: 12.1,
      usage_weekly: 29.44,
      usage_monthly: 101.3,
      byok_usage: 0,
      is_free_tier: false,
    },
  })

  assert.ok(keyInfo, 'expected /api/v1/key response to decode')
  assert.equal(keyInfo.data.label, 'sk-or-v1-813...482')
  assert.equal(keyInfo.data.limit, 100)
  assert.equal(keyInfo.data.limit_remaining, 70.559155531)
  assert.equal(keyInfo.data.limit_reset, 'weekly')
  assert.equal(keyInfo.data.include_byok_in_limit, false)
  assert.ok(keyInfo.data.effective_budget)
  assert.equal(keyInfo.data.effective_budget.scope, 'workspace')
  assert.equal(keyInfo.data.effective_budget.include_byok, false)
  assert.equal(keyInfo.data.effective_budget.remaining_usd, 380)
  assert.equal(keyInfo.data.usage, 332.585486083)
  assert.equal('is_management_key' in keyInfo.data, false, 'unmodeled fields must be dropped')
})

await test('decodes an unlimited key, whose limit and limit_remaining are null', () => {
  const unlimited = decodeKeyInfo({ data: { label: 'k', limit: null, limit_remaining: null } })

  assert.ok(unlimited)
  assert.equal(unlimited.data.limit, null)
  assert.equal(unlimited.data.limit_remaining, null)
})

await test('decodes the legacy /api/v1/auth/key fallback shape', () => {
  const legacy = decodeLegacyAuthKey({ data: { label: 'legacy', usage: 3.5, limit: 10 } })

  assert.ok(legacy)
  assert.equal(legacy.data.usage, 3.5)
})

await test('decodes a GET /api/v1/credits response', () => {
  const credits = decodeCredits({ data: { total_credits: 1010, total_usage: 614.696495934 } })

  assert.ok(credits)
  assert.equal(credits.data.total_credits, 1010)
  assert.equal(credits.data.total_usage, 614.696495934)
})

await test('decodes malformed payloads to null instead of throwing', () => {
  assert.equal(decodeKeyInfo({ data: { usage: 'not-a-number' } }), null)
  assert.equal(decodeKeyInfo('nope'), null)
  assert.equal(decodeCredits({ data: null }), null)
  assert.equal(decodeKeyInfo(null), null)
})
