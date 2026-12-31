import { forwardRef } from "react";
import { Box, Text } from "@chakra-ui/react";
import { useThemeColors } from "../hooks/useThemeColors";

const ChartPopup = forwardRef(({ title, subtitle, ...positionProps }, ref) => {
  const colors = useThemeColors();
  return (
    <Box
      ref={ref}
      position="absolute"
      zIndex={2}
      style={{ transform: "translate(-50%, -110%)" }}
      px={2.5}
      py={1.5}
      borderRadius="6px"
      border="1px solid"
      borderColor={colors.borderColor}
      bg={colors.bgCard}
      color={colors.textPrimary}
      shadow="md"
      w="max-content"
      maxW={{ base: "min(15rem, calc(100vw - 1.25rem))", md: "14rem" }}
      pointerEvents="none"
      textAlign="left"
      {...positionProps}
    >
      <Text fontSize="xs" fontWeight="semibold" noOfLines={2}>
        {title}
      </Text>
      {subtitle ? (
        <Text fontSize="xs" color={colors.textMuted} mt={0.5}>
          {subtitle}
        </Text>
      ) : null}
    </Box>
  );
});

ChartPopup.displayName = "ChartPopup";

export default ChartPopup;
