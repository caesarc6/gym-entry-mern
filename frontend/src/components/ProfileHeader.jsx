import PropTypes from "prop-types";
import { Box, Flex, Image, Text } from "@chakra-ui/react";
import ProfileAvatar from "./ProfileAvatar";
import { useThemeColors } from "../hooks/useThemeColors";
import { hapticLight } from "../utils/haptics";
import {
  formatStatCount,
  profileMetaLine,
  visibleProfileText,
} from "../utils/profileDisplay";

function Stat({ value, label, onClick }) {
  const colors = useThemeColors();
  const interactive = typeof onClick === "function";
  return (
    <Box
      as={interactive ? "button" : "div"}
      type={interactive ? "button" : undefined}
      minW="64px"
      minH="44px"
      px={1}
      textAlign="center"
      className={interactive ? "eg-pressable" : undefined}
      onClick={
        interactive
          ? () => {
              hapticLight();
              onClick();
            }
          : undefined
      }
    >
      <Text
        fontWeight="600"
        fontSize={{ base: "md", md: "lg" }}
        color={colors.textPrimary}
        letterSpacing="-0.02em"
        lineHeight="1.2"
      >
        {formatStatCount(value)}
      </Text>
      <Text fontSize="xs" color={colors.textMuted} mt={0.5} lineHeight="1.3">
        {label}
      </Text>
    </Box>
  );
}

Stat.propTypes = {
  value: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  label: PropTypes.string.isRequired,
  onClick: PropTypes.func,
};

/**
 * Instagram-style profile header: avatar beside stats, then name, bio, and actions.
 * Cover photo stays when the account already has one.
 */
export default function ProfileHeader({
  profile,
  onFollowers,
  onFollowing,
  actions = null,
  notice = null,
}) {
  const colors = useThemeColors();
  const name = visibleProfileText(profile.name) || visibleProfileText(profile.username) || "Profile";
  const username = visibleProfileText(profile.username);
  const meta = profileMetaLine(profile.goal, profile.gymName);
  const bio = visibleProfileText(profile.bio);
  const cover = visibleProfileText(profile.backgroundPicture);

  return (
    <Box w="full" maxW="935px" mx="auto">
      {cover ? (
        <Box
          mx={{ base: 0, md: 4 }}
          mt={{ base: 0, md: 2 }}
          overflow="hidden"
          borderRadius={{ base: 0, md: "var(--radius-continuous)" }}
          bg={colors.bgMuted}
        >
          <Image
            src={cover}
            alt=""
            w="full"
            h={{ base: "92px", md: "120px" }}
            objectFit="cover"
            fallback={<Box h={{ base: "92px", md: "120px" }} bg={colors.bgMuted} />}
          />
        </Box>
      ) : null}

      <Flex
        align="center"
        gap={{ base: 4, md: 8 }}
        px={{ base: 4, md: 6 }}
        pt={{ base: 4, md: 6 }}
      >
        <ProfileAvatar
          name={name}
          src={profile.profileImage || undefined}
          boxSize={{ base: "86px", md: "132px" }}
          flexShrink={0}
          css={{
            border: "2px solid hsl(var(--background))",
            boxShadow: "0 0 0 1px var(--glass-border-soft)",
          }}
        />
        <Flex flex="1" justify="space-around" minW={0}>
          <Stat value={profile.postsCount || 0} label="Workouts" />
          <Stat
            value={profile.followersCount || 0}
            label="Followers"
            onClick={onFollowers}
          />
          <Stat
            value={profile.followingCount || 0}
            label="Following"
            onClick={onFollowing}
          />
        </Flex>
      </Flex>

      <Box px={{ base: 4, md: 6 }} pt={4}>
        <Flex align="baseline" gap={2} wrap="wrap">
          <Text
            fontWeight="600"
            fontSize={{ base: "md", md: "lg" }}
            color={colors.textPrimary}
            letterSpacing="-0.02em"
            lineHeight="1.25"
          >
            {name}
          </Text>
          {profile.isPrivate ? (
            <Text fontSize="xs" color={colors.textMuted} letterSpacing="0.04em">
              Private
            </Text>
          ) : null}
        </Flex>
        {username ? (
          <Text mt={0.5} fontSize="sm" color={colors.textMuted}>
            @{username}
          </Text>
        ) : null}
        {meta ? (
          <Text mt={2} fontSize="sm" color={colors.textMuted} lineHeight="1.5">
            {meta}
          </Text>
        ) : null}
        {bio ? (
          <Text
            mt={1.5}
            fontSize="sm"
            color={colors.textPrimary}
            lineHeight="1.55"
            whiteSpace="pre-wrap"
          >
            {bio}
          </Text>
        ) : null}
        {notice}
        {actions ? (
          <Flex mt={4} gap={2} wrap="wrap">
            {actions}
          </Flex>
        ) : null}
      </Box>
    </Box>
  );
}

ProfileHeader.propTypes = {
  profile: PropTypes.shape({
    name: PropTypes.string,
    username: PropTypes.string,
    goal: PropTypes.string,
    gymName: PropTypes.string,
    bio: PropTypes.string,
    profileImage: PropTypes.string,
    backgroundPicture: PropTypes.string,
    postsCount: PropTypes.number,
    followersCount: PropTypes.number,
    followingCount: PropTypes.number,
    isPrivate: PropTypes.bool,
  }).isRequired,
  onFollowers: PropTypes.func,
  onFollowing: PropTypes.func,
  actions: PropTypes.node,
  notice: PropTypes.node,
};
