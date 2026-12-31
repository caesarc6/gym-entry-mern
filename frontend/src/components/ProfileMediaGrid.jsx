import PropTypes from "prop-types";
import { Box, SimpleGrid, Text } from "@chakra-ui/react";
import { PROFILE_MEDIA_GRID_ASPECT } from "../constants/imageAspectRatios";
import { useThemeColors } from "../hooks/useThemeColors";
import { hapticLight } from "../utils/haptics";
import {
  defaultPostImageUrl,
  isPlaceholderPostImage,
} from "../utils/defaultPostImage";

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
 * Instagram-style profile thumbnail grid.
 * Posts without a photo use the local theme default; that file is shared, not stored per post.
 * Tap opens the existing workout detail via onSelect(entry).
 */
export default function ProfileMediaGrid({ entries, onSelect }) {
  const { currentTheme } = useThemeColors();
  const isLight = currentTheme === "light";
  const defaultArt = defaultPostImageUrl(currentTheme);

  if (!Array.isArray(entries) || entries.length === 0) return null;

  return (
    <SimpleGrid
      columns={3}
      spacing={{ base: "4px", md: "8px" }}
      w="full"
      maxW="935px"
      mx="auto"
    >
      {entries.map((entry) => {
        const uploaded =
          entry?.image && !isPlaceholderPostImage(entry.image) ? entry.image : "";
        const label = thumbnailLabel(entry);

        return (
          <Box
            key={entry._id}
            as="button"
            type="button"
            position="relative"
            w="full"
            minH="44px"
            aspectRatio={PROFILE_MEDIA_GRID_ASPECT}
            overflow="hidden"
            borderRadius={{ base: 0, md: "6px" }}
            borderWidth="1px"
            borderStyle="solid"
            borderColor={isLight ? "rgba(15, 23, 42, 0.08)" : "rgba(255, 255, 255, 0.1)"}
            backgroundColor={isLight ? "#1b2330" : "#16181d"}
            backgroundImage={uploaded ? undefined : `url(${defaultArt})`}
            backgroundSize="cover"
            backgroundPosition="center"
            backgroundRepeat="no-repeat"
            className="eg-pressable"
            transition="transform var(--ui-press-out-duration, 180ms) var(--ui-motion-ease, ease), opacity var(--ui-motion-duration, 200ms) var(--ui-motion-ease, ease)"
            _active={{ transform: "scale(0.97)", opacity: 0.92 }}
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
            {uploaded ? (
              <Box
                as="img"
                src={uploaded}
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
                bgGradient="linear(to-t, blackAlpha.800, blackAlpha.300, transparent)"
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
