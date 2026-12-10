export const money = (value: number) => `$${value.toFixed(4)}`
export const balance = (value: number) => `$${value.toFixed(2)}`
export const count = (value: number) => value.toLocaleString('en-US')

export const clock = (ts: number) =>
  new Date(ts).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
