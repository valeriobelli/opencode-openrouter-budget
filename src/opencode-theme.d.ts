// upstream: https://github.com/anomalyco/opencode/blob/v2.4.4/packages/plugin/package.json#L62-L64 plugin types import this optional peer, not installed here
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
