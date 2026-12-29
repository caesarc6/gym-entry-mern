import { Box, Flex, Text } from "@chakra-ui/react";
import { useThemeColors } from "../hooks/useThemeColors";
import { formatWorkoutCount } from "../utils/sessionBuckets.js";

const MAX_BAR_HEIGHT = 104;

const SessionBarChart = ({ buckets, selectedKey, onSelect }) => {
  const colors = useThemeColors();
  const busiest = Math.max(1, ...buckets.map((bucket) => bucket.count));
  const selected = buckets.find(
    (bucket) => bucket.start.toISOString() === selectedKey,
  );

  return (
    <Box
      mt={4}
      onKeyDown={(event) => {
        if (event.key === "Escape") onSelect(null);
      }}
    >
      <Flex
        minH="32px"
        align="center"
        justify="center"
        role="status"
        aria-live="polite"
        data-testid="session-bar-readout"
      >
        {selected ? (
          <Text
            px={3}
            py={1}
            fontSize="sm"
            lineHeight="1.4"
            textAlign="center"
            bg={colors.bgMuted}
            border="1px solid"
            borderColor={colors.borderColor}
            borderRadius="full"
            color={colors.textPrimary}
          >
            <Box as="span" fontWeight="600">
              {formatWorkoutCount(selected.count)}
            </Box>
            <Box as="span" color={colors.textMuted}>
              {" · "}
              {selected.period}
            </Box>
          </Text>
        ) : (
          <Text fontSize="xs" color={colors.textMuted}>
            Select a bar to see its workouts
          </Text>
        )}
      </Flex>

      <Flex align="stretch" mt={3} role="group" aria-label="Workouts over time">
        {buckets.map((bucket, index) => {
          const key = bucket.start.toISOString();
          const isSelected = selected === bucket;
          const barHeight =
            bucket.count === 0
              ? 6
              : Math.max(18, Math.round((bucket.count / busiest) * MAX_BAR_HEIGHT));
          const barColor =
            bucket.count > 0
              ? colors.primary
              : isSelected
                ? colors.textMuted
                : colors.bgMuted;

          return (
            <Flex
              key={key}
              as="button"
              type="button"
              className="progress-bar-button"
              direction="column"
              align="center"
              justify="flex-end"
              flex="1"
              minW={0}
              px="2px"
              pb={1}
              bg="transparent"
              border="none"
              borderRadius="md"
              cursor="pointer"
              aria-pressed={isSelected}
              aria-label={`${formatWorkoutCount(bucket.count)}, ${bucket.period}`}
              _focusVisible={{
                outline: "2px solid",
                outlineColor: colors.textMuted,
                outlineOffset: "-2px",
              }}
              onClick={() => onSelect(isSelected ? null : key)}
            >
              <Flex
                as="span"
                w="full"
                h={`${MAX_BAR_HEIGHT}px`}
                align="flex-end"
                justify="center"
                pointerEvents="none"
              >
                <Box
                  as="span"
                  className="progress-bar"
                  display="block"
                  w="full"
                  maxW="22px"
                  h={`${barHeight}px`}
                  borderRadius="full"
                  bg={barColor}
                  opacity={selected && !isSelected ? 0.3 : 1}
                  transition="opacity 0.15s ease, background 0.15s ease"
                  style={{ animationDelay: `${index * 35}ms` }}
                />
              </Flex>
              <Text
                as="span"
                mt={2}
                maxW="full"
                fontSize="10px"
                fontWeight={isSelected ? "700" : "400"}
                color={isSelected ? colors.textPrimary : colors.textMuted}
                lineHeight="1"
                noOfLines={1}
                pointerEvents="none"
                aria-hidden
              >
                {bucket.label}
              </Text>
            </Flex>
          );
        })}
      </Flex>
    </Box>
  );
};

export default SessionBarChart;
