// upstream: https://github.com/anomalyco/opencode/blob/v2.6.4/packages/plugin/package.json#L53-L55 plugin types import this optional peer, not installed here
declare module '@opencode/theme/tui' {
  export interface ResolvedTheme {
    readonly text: {
      readonly base: string
      readonly muted: string
      readonly faint: string
      readonly feedback: {
        readonly warning: {
          readonly base: string
        }
      }
    }
  }
}
