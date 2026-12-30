/** Outline pill used on Settings, Log, and other signed-in screens. */
export function profileActionButtonProps(colors, extras = {}) {
  return {
    variant: "outline",
    color: colors.textPrimary,
    borderColor: colors.borderColor,
    borderRadius: "full",
    fontWeight: "500",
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
