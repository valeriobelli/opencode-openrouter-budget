import type {
  Ui,
  UiButtonProps,
  UiIconButtonProps,
  UiLoaderProps,
  UiTooltipProps,
} from '@opencode/plugin/gui'

export function bindUi(ui: Ui) {
  return {
    Button: (props: UiButtonProps) => ui.Button(props),
    IconButton: (props: UiIconButtonProps) => ui.IconButton(props),
    Loader: (props: UiLoaderProps) => ui.Loader(props),
    Tooltip: (props: UiTooltipProps) => ui.Tooltip(props),
  }
}

export type BoundUi = ReturnType<typeof bindUi>
