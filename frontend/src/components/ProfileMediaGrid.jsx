import PropTypes from "prop-types";
import { Box, SimpleGrid, Text } from "@chakra-ui/react";
import { PROFILE_MEDIA_GRID_ASPECT } from "../constants/imageAspectRatios";
import { useThemeColors } from "../hooks/useThemeColors";
import { hapticLight } from "../utils/haptics";

const LEGACY_DEFAULT_POST_IMAGE =
  "https://coffective.com/wp-content/uploads/2018/06/default-featured-image.png.jpg";

function isPlaceholderImage(imageUrl) {
  if (!imageUrl) return true;
  if (imageUrl === LEGACY_DEFAULT_POST_IMAGE) return true;
  if (
    typeof imageUrl === "string" &&
    imageUrl.includes("data:image/svg+xml") &&
    imageUrl.includes("No Image")
  ) {
    return true;
  }
  return false;
}

function thumbnailLabel(entry) {
  const name = typeof entry?.name === "string" ? entry.name.trim() : "";
  if (name) return name;
  const description =
    typeof entry?.description === "string" ? entry.description.trim() : "";
  if (!description) return "Workout";
  const firstLine = description.split(/\r?\n/).find((line) => line.trim());
  return (firstLine || description).slice(0, 80);
}

/**
 * Instagram / Pinterest-style profile thumbnail grid.
 * Tap opens the existing workout detail via onSelect(entry).
 */
export default function ProfileMediaGrid({ entries, onSelect }) {
  const colors = useThemeColors();
  const isLight = colors.currentTheme === "light";
  const borderColor = isLight
    ? "rgba(59, 130, 246, 0.35)"
    : "rgba(96, 165, 250, 0.45)";

  if (!Array.isArray(entries) || entries.length === 0) return null;

  return (
    <SimpleGrid
      columns={3}
      spacing={{ base: 1, md: "6px" }}
      w="full"
      maxW="680px"
      mx="auto"
    >
      {entries.map((entry) => {
        const photo =
          entry?.image && !isPlaceholderImage(entry.image) ? entry.image : "";
        const label = thumbnailLabel(entry);

        return (
          <Box
            key={entry._id}
            as="button"
            type="button"
            position="relative"
            w="full"
            aspectRatio={PROFILE_MEDIA_GRID_ASPECT}
            overflow="hidden"
            borderRadius="md"
            borderWidth="1px"
            borderStyle="solid"
            borderColor={borderColor}
            backgroundColor="#09090b"
            transition="transform var(--ui-motion-duration, 200ms) var(--ui-motion-ease, ease), opacity var(--ui-motion-duration, 200ms) var(--ui-motion-ease, ease)"
            _active={{ transform: "scale(0.98)", opacity: 0.92 }}
            _focusVisible={{
              outline: "2px solid",
              outlineColor: "blue.400",
              outlineOffset: "2px",
            }}
            aria-label={`Open workout: ${label}`}
            onClick={() => {
              hapticLight();
              onSelect?.(entry);
            }}
          >
            {photo ? (
              <Box
                as="img"
                src={photo}
                alt=""
                position="absolute"
                inset={0}
                w="full"
                h="full"
                objectFit="cover"
                objectPosition="center"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <Box
                position="absolute"
                inset={0}
                display="flex"
                alignItems="flex-end"
                p={2}
                bgGradient="linear(to-t, blackAlpha.900, blackAlpha.500, transparent)"
              >
                <Text
                  color="white"
                  fontSize={{ base: "10px", md: "xs" }}
                  fontWeight="500"
                  lineHeight="1.25"
                  noOfLines={3}
                  textAlign="left"
                  w="full"
                >
                  {label}
                </Text>
              </Box>
            )}
          </Box>
        );
      })}
    </SimpleGrid>
  );
}

ProfileMediaGrid.propTypes = {
  entries: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      name: PropTypes.string,
      description: PropTypes.string,
      image: PropTypes.string,
    }),
  ).isRequired,
  onSelect: PropTypes.func,
};
