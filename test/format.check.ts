import assert from 'node:assert/strict'
import { test } from 'node:test'
import { balance, clock, count, money } from '../src/core/format.ts'

const localTime = (hours: number, minutes: number, seconds: number) =>
  new Date(2026, 0, 1, hours, minutes, seconds).getTime()

void test('clock prints the midnight hour as 00, never 24', () => {
  assert.equal(clock(localTime(0, 0, 5)), '00:00:05')
  assert.equal(clock(localTime(0, 30, 0)), '00:30:00')
})

void test('clock uses a 24-hour day', () => {
  assert.equal(clock(localTime(13, 4, 9)), '13:04:09')
  assert.equal(clock(localTime(23, 59, 59)), '23:59:59')
})

void test('money keeps 4 decimals for sub-cent request costs', () => {
  assert.equal(money(0.000232), '$0.0002')
})

void test('balance keeps 2 decimals', () => {
  assert.equal(balance(392.084), '$392.08')
})

void test('count groups thousands with commas, as en-US does', () => {
  for (const value of [0, 7, 999, 1000, 1500, 999_999, 1_000_000, 12_345_678, -1234]) {
    assert.equal(count(value), value.toLocaleString('en-US'), String(value))
  }
})
