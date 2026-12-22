export const money = (value: number) => `$${value.toFixed(4)}`
export const balance = (value: number) => `$${value.toFixed(2)}`

function groupThousands(digits: string): string {
  const groups: string[] = []

  for (let end = digits.length; end > 0; end -= 3) {
    groups.unshift(digits.slice(Math.max(0, end - 3), end))
  }

  return groups.join(',')
}

export function count(value: number): string {
  const whole = Math.round(Math.abs(value))
  const sign = value < 0 && whole > 0 ? '-' : ''

  return `${sign}${groupThousands(String(whole))}`
}

const twoDigits = (value: number) => String(value).padStart(2, '0')

export function clock(ts: number): string {
  const time = new Date(ts)

  return [time.getHours(), time.getMinutes(), time.getSeconds()].map(twoDigits).join(':')
}
