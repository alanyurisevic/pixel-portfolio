export type ThemeProps = {
  /** Story position (0..4) to land on when this theme mounts: keeps your place across switches. */
  initialPos: number
  /** Reported on every scroll update so the switcher can carry your place to the next theme. */
  onPosChange: (pos: number) => void
}
