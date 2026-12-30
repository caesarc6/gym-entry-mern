import PropTypes from "prop-types";
import { Box, Flex, Heading, Image, Text } from "@chakra-ui/react";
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
        fontWeight="500"
        fontSize={{ base: "md", md: "lg" }}
        color={colors.textPrimary}
        letterSpacing="var(--tracking-tight)"
        lineHeight="1.2"
      >
        {formatStatCount(value)}
      </Text>
      <Text
        fontSize="xs"
        fontWeight="500"
        color={colors.textMuted}
        mt={0.5}
        lineHeight="1.35"
        letterSpacing="var(--tracking-tight)"
      >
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
          mx={{ base: 0, md: 6 }}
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
        gap={{ base: 5, md: 10 }}
        px={{ base: 5, md: 8 }}
        pt={{ base: 6, md: 8 }}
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

      <Box px={{ base: 5, md: 8 }} pt={{ base: 5, md: 6 }} pb={{ base: 1, md: 2 }}>
        <Flex align="baseline" gap={2} wrap="wrap">
          <Heading
            as="h1"
            size={{ base: "md", md: "lg" }}
            fontWeight="500"
            color={colors.textPrimary}
            letterSpacing="var(--tracking-tight)"
            lineHeight="1.25"
          >
            {name}
          </Heading>
          {profile.isPrivate ? (
            <Text
              fontSize="xs"
              fontWeight="500"
              color={colors.textMuted}
              letterSpacing="0.22em"
              textTransform="uppercase"
            >
              Private
            </Text>
          ) : null}
        </Flex>
        {username ? (
          <Text
            mt={1}
            fontSize="sm"
            fontWeight="500"
            color={colors.textMuted}
            letterSpacing="var(--tracking-tight)"
            lineHeight="1.8"
          >
            @{username}
          </Text>
        ) : null}
        {meta ? (
          <Text
            mt={3}
            fontSize="sm"
            color={colors.textMuted}
            letterSpacing="var(--tracking-tight)"
            lineHeight="1.8"
          >
            {meta}
          </Text>
        ) : null}
        {bio ? (
          <Text
            mt={2}
            fontSize="sm"
            color={colors.textPrimary}
            letterSpacing="var(--tracking-tight)"
            lineHeight="1.8"
            whiteSpace="pre-wrap"
          >
            {bio}
          </Text>
        ) : null}
        {notice}
        {actions ? (
          <Flex mt={{ base: 6, md: 7 }} gap={3} wrap="wrap">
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
