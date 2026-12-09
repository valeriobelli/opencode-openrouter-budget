import type {
  Ui,
  UiButtonProps,
  UiIconButtonProps,
  UiLoaderProps,
  UiTooltipProps,
} from '@opencode/plugin/gui'

// upstream: https://github.com/anomalyco/opencode/blob/v2.4.4/packages/plugin/src/gui/host-apis.ts#L2121 Ui components are methods: <ui.Button> fails unbound-method
export function bindUi(ui: Ui) {
  return {
    Button: (props: UiButtonProps) => ui.Button(props),
    IconButton: (props: UiIconButtonProps) => ui.IconButton(props),
    Loader: (props: UiLoaderProps) => ui.Loader(props),
    Tooltip: (props: UiTooltipProps) => ui.Tooltip(props),
  }
}

export type BoundUi = ReturnType<typeof bindUi>
