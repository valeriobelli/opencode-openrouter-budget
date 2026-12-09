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
