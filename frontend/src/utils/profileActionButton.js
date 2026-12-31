/** Outline pill used on Settings, Log, and other signed-in screens. */
export function profileActionButtonProps(colors, extras = {}) {
  return {
    variant: "outline",
    color: colors.textPrimary,
    borderColor: colors.borderColor,
    borderRadius: "var(--radius-continuous)",
    fontWeight: "500",
    letterSpacing: "var(--tracking-tight)",
    fontFamily: "var(--font-sans)",
    minH: "48px",
    px: 6,
    className: "eg-pressable",
    _hover: {
      bg: colors.bgHover,
      borderColor: colors.borderColorInput,
    },
    ...extras,
  };
}
