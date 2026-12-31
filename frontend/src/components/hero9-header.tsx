import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Menu,
  X,
  Search,
  LogIn,
  UserPlus,
  Users,
  LogOut,
  Settings,
  UserRound,
} from "lucide-react";
import { Button } from "./ui/button";
import { HeroDesktopUserDropdown } from "./ui/dropdown-menu-1";
import React, { useCallback, useEffect, useRef } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../firebase";
import { createPortal } from "react-dom";
import { motion, useScroll } from "framer-motion";
import { SearchMenuSurface } from "./fluid/SearchMenuSurface";
import { projectMomentum } from "../utils/fluidMotion.js";
import { cn } from "../lib/utils";
import {
  HERO_OUTLINE_CTA_BUTTON_CLASSNAME,
  NAV_OUTLINE_AUTH_BUTTON_LIGHT_CLASSNAME,
} from "../lib/heroCtaButtonClasses";
import { supabase } from "../supabase/supabase";
import { PlusSquareIcon } from "@chakra-ui/icons";
import { useColorMode } from "@chakra-ui/react";
import {
  Input,
  Text,
  Flex,
  Box,
  Button as ChakraButton,
} from "@chakra-ui/react";
import { LoadingIndicator } from "../components/loading";
import ProfileAvatar from "./ProfileAvatar";
import debounce from "lodash/debounce";
import { API_ENDPOINTS, apiClient } from "../config/api";
import { useTheme } from "../contexts/ThemeContext";
import { useCanvasShell, hexAlpha } from "../contexts/CanvasShellContext.jsx";
import ThemeSelector from "./ThemeSelector";
import { useThemeColors } from "../hooks/useThemeColors";
import { THEME_SHELL_BG_BORDER_TRANSITION } from "../constants/themeShellTiming.js";
import { HEADER_ICON_STROKE } from "../constants/headerIconStroke.js";
import { useCustomToast } from "../hooks/useCustomToast";
import { getCurrentAuthUser, signOutAll } from "../utils/auth";
import {
  graphemeLength,
  MIN_PEOPLE_SEARCH_CHARS,
} from "../utils/graphemeLength";
import {
  HERO_SURFACE_DARK,
  HERO_SURFACE_LIGHT,
} from "../lib/homeLandingDarkTheme";

export const HeroHeader = () => {
  const [menuState, setMenuState] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);
  /** Guest desktop: hide the full-bleed bar while scrolling down; reveal on up. */
  const [guestNavHidden, setGuestNavHidden] = React.useState(false);
  const lastScrollYRef = useRef(0);
  const [isSignedIn, setIsSignedIn] = React.useState(false);
  const [uid, setUid] = React.useState(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [userName, setUserName] = React.useState("");
  const [currentUser, setCurrentUser] = React.useState(null);
  const [entries, setEntries] = React.useState([]);
  const { scrollYProgress } = useScroll();
  const { colorMode } = useColorMode();
  const { currentTheme, setTheme } = useTheme();
  const { paintHex, prefersReducedMotion } = useCanvasShell();
  const colors = useThemeColors();
  const toast = useCustomToast();
  const navigate = useNavigate();
  const location = useLocation();
  const isHome = location.pathname === "/";
  // Guest landing keeps hero chrome; signed-in feed matches Log / Profile banners.
  // Wait for auth so a returning user never flashes the blue guest tint on feed.
  const isGuestHome = isHome && !isLoading && !isSignedIn;

  const authNavOutlineClassName =
    !isGuestHome && currentTheme === "light"
      ? NAV_OUTLINE_AUTH_BUTTON_LIGHT_CLASSNAME
      : HERO_OUTLINE_CTA_BUTTON_CLASSNAME;

  const isLightTheme = currentTheme === "light";

  const lightNavSurface = !isGuestHome && currentTheme === "light";
  const mobileDrawerSurfaceClassName =
    "border-[color:var(--glass-border-soft)] bg-[color:var(--glass-fill-strong)] text-foreground shadow-glass backdrop-blur-glass";
  const mobileDrawerOptionTextClassName = "text-xs font-medium tracking-eg";
  const mobileDrawerItemClassName = cn(
    mobileDrawerOptionTextClassName,
    isLightTheme
      ? "text-gray-600 hover:text-gray-900 hover:bg-black/[0.04]"
      : currentTheme === "dark-blue"
        ? "text-blue-100/80 hover:text-blue-100 hover:bg-blue-400/10"
        : "text-gray-300 hover:text-blue-300 hover:bg-white/10",
  );
  const mobileDrawerLoadingClassName = isLightTheme
    ? "bg-gray-200 text-gray-700"
    : "bg-white/10 text-gray-200";

  // Search-related states
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchResults, setSearchResults] = React.useState([]);
  const [isSearching, setIsSearching] = React.useState(false);
  const [hasSearched, setHasSearched] = React.useState(false);
  const [isSearchOpen, setIsSearchOpen] = React.useState(false);
  const [hasTrainerDashboardAccess, setHasTrainerDashboardAccess] =
    React.useState(false);
  const [isAdmin, setIsAdmin] = React.useState(false);
  const searchRef = useRef(null);
  const dropdownRef = useRef(null);
  const navRef = useRef(null);
  const drawerRef = useRef(null);
  const authSyncGenerationRef = useRef(0);
  const skipNextPathnameAuthSyncRef = useRef(true);

  // Function to close the mobile menu
  const closeMenu = () => setMenuState(false);

  // Modified handlers that combine existing functionality with menu closing
  const handleSignOutAndClose = async () => {
    await handleSignOut();
    closeMenu();
  };

  // Animation variants for the mobile menu
  const sheetTransition = prefersReducedMotion
    ? { duration: 0.12, ease: "easeOut" }
    : { type: "spring" as const, bounce: 0.18, duration: 0.32 };
  const backdropVariants = {
    closed: { opacity: 0, transition: sheetTransition },
    open: { opacity: 1, transition: sheetTransition },
  };
  const drawerVariants = {
    closed: { x: "100%", transition: sheetTransition },
    open: { x: 0, transition: sheetTransition },
  };

  const DRAWER_SWIPE_CLOSE_OFFSET_PX = 56;
  const DRAWER_SWIPE_CLOSE_VELOCITY = 400;

  // Search users function — only after 2+ Unicode graphemes (one emoji = 1).
  const searchUsers = debounce(async (query) => {
    const normalized = String(query || "").normalize("NFC").trim();
    if (graphemeLength(normalized) < MIN_PEOPLE_SEARCH_CHARS) {
      setSearchResults([]);
      setIsSearching(false);
      setHasSearched(false);
      return;
    }
    setIsSearching(true);
    try {
      if (!currentUser) throw new Error("User not authenticated");

      const response = await apiClient.get(
        API_ENDPOINTS.SEARCH_USERS(normalized),
      );
      const data = response.data;
      setSearchResults(data.data || []);
    } catch (error) {
      toast.error("Error", error.message || "Failed to search users");
      setSearchResults([]);
    } finally {
      setIsSearching(false);
      setHasSearched(true);
    }
  }, 300);

  // Handle profile click
  const handleProfileClick = (e, path) => {
    setSearchQuery("");
    setSearchResults([]);
    setHasSearched(false);
    setIsSearchOpen(false);
    navigate(path);
  };

  // Handle click-away to clear search
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        (searchRef.current && searchRef.current.contains(event.target)) ||
        (dropdownRef.current && dropdownRef.current.contains(event.target)) ||
        event.target.closest('button[aria-label="Toggle search"]') ||
        event.target.closest("input") ||
        event.target.closest("a")
      ) {
        return;
      }
      setSearchQuery("");
      setSearchResults([]);
      setHasSearched(false);
      setIsSearchOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, []);

  // Close mobile menu when tapping / clicking outside the nav (drawer + top bar)
  useEffect(() => {
    if (!menuState) return;

    const handlePointerDown = (event) => {
      const target = event.target;
      const clickedNav = navRef.current && navRef.current.contains(target);
      const clickedDrawer =
        drawerRef.current && drawerRef.current.contains(target);

      if (!clickedNav && !clickedDrawer) {
        setMenuState(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown, { passive: true });
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
    };
  }, [menuState]);

  useEffect(() => {
    if (!menuState) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMenuState(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuState]);

  const syncAuthState = useCallback(async (showFullLoading = true) => {
    const gen = ++authSyncGenerationRef.current;
    if (showFullLoading) {
      setIsLoading(true);
    }
    try {
      const user = await getCurrentAuthUser();
      if (gen !== authSyncGenerationRef.current) return;
      if (user) {
        setIsSignedIn(true);
        setUid(user.uid);
        setUserName(user.name || "User");
        setCurrentUser(user);
      } else {
        setIsSignedIn(false);
        setUid(null);
        setUserName("");
        setEntries([]);
        setHasTrainerDashboardAccess(false);
        setCurrentUser(null);
      }
    } finally {
      // Must not gate on authSyncGenerationRef: a newer sync() call bumps the generation
      // before this one's await settles, leaving spinner stuck forever (seen on refresh).
      if (showFullLoading) {
        setIsLoading(false);
      }
    }
  }, []);

  React.useEffect(() => {
    void syncAuthState(true);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        const user = {
          uid: session.user.id,
          email: session.user.email,
          name:
            session.user.user_metadata?.full_name ||
            session.user.user_metadata?.name ||
            session.user.email?.split("@")[0],
          picture:
            session.user.user_metadata?.avatar_url ||
            session.user.user_metadata?.picture ||
            "",
          authProvider: "supabase",
        };
        setIsSignedIn(true);
        setUid(user.uid);
        setUserName(user.name || "User");
        setCurrentUser(user);
        setIsLoading(false);
      } else {
        void syncAuthState(false);
      }
    });

    const unsubFirebase = onAuthStateChanged(auth, () => {
      void syncAuthState(false);
    });

    return () => {
      subscription.unsubscribe();
      unsubFirebase();
    };
  }, [syncAuthState]);

  // After login/signup/OAuth, route changes can happen before Supabase events reach this component;
  // re-resolve the user from storage without flashing the full nav loading state.
  React.useEffect(() => {
    if (skipNextPathnameAuthSyncRef.current) {
      skipNextPathnameAuthSyncRef.current = false;
      return;
    }
    void syncAuthState(false);
  }, [location.pathname, syncAuthState]);

  // Check trainer dashboard access when user is signed in
  React.useEffect(() => {
    if (isSignedIn && uid) {
      const checkAccess = async () => {
        try {
          const response = await apiClient.get(
            API_ENDPOINTS.CHECK_TRAINER_DASHBOARD_ACCESS,
          );
          if (response.data.success) {
            setHasTrainerDashboardAccess(response.data.hasAccess || false);
          }
        } catch (error) {
          // Default to false on error
          setHasTrainerDashboardAccess(false);
        }
      };
      checkAccess();
    }
  }, [isSignedIn, uid]);

  // Check admin status when user is signed in
  React.useEffect(() => {
    if (isSignedIn && uid) {
      const checkAdminStatus = async () => {
        try {
          const response = await apiClient.get(API_ENDPOINTS.CHECK_IS_ADMIN);
          if (response.data.success) {
            setIsAdmin(response.data.isAdmin || false);
          }
        } catch (error) {
          // Default to false on error
          setIsAdmin(false);
        }
      };
      checkAdminStatus();
    } else {
      setIsAdmin(false);
    }
  }, [isSignedIn, uid]);

  React.useEffect(() => {
    const unsubscribe = scrollYProgress.on("change", (latest) => {
      setScrolled(latest > 0.05);
    });
    return () => unsubscribe();
  }, [scrollYProgress]);

  React.useEffect(() => {
    if (!isGuestHome || prefersReducedMotion) {
      setGuestNavHidden(false);
      return undefined;
    }
    const onScroll = () => {
      const y = window.scrollY || 0;
      const prev = lastScrollYRef.current;
      const delta = y - prev;
      lastScrollYRef.current = y;
      if (y < 48) {
        setGuestNavHidden(false);
        return;
      }
      if (delta > 6) setGuestNavHidden(true);
      else if (delta < -6) setGuestNavHidden(false);
    };
    lastScrollYRef.current = window.scrollY || 0;
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isGuestHome, prefersReducedMotion]);

  const handleAuthNavigate = (path) => {
    navigate(path);
    closeMenu();
  };

  const handleSignOut = async () => {
    try {
      await signOutAll();
      setIsSignedIn(false);
      setUid(null);
      setEntries([]);
      setCurrentUser(null);
    } catch (error) {
      // Error signing out
    }
  };

  const onHomeClick = (event) => {
    closeMenu();
    if (!isHome) return;
    event.preventDefault();
    window.dispatchEvent(new CustomEvent("eg:home-retap"));
  };

  const guestOverHero = isGuestHome && !scrolled;
  const guestHeroTint =
    currentTheme === "light" ? HERO_SURFACE_LIGHT : HERO_SURFACE_DARK;
  const guestNavBackground = guestOverHero
    ? hexAlpha(guestHeroTint, 0.28)
    : hexAlpha(guestHeroTint, currentTheme === "light" ? 0.78 : 0.72);

  return (
    <header>
      <nav
        ref={navRef}
        className={cn(
          "fixed inset-x-0 top-0 z-20 w-full",
          "transition-transform duration-eg ease-eg-soft",
          isGuestHome && guestNavHidden && "md:-translate-y-full",
        )}
      >
        <div
          className={cn(
            "w-full border-b py-[1px] pt-[constant(safe-area-inset-top)] pt-[env(safe-area-inset-top)]",
            isGuestHome
              ? guestOverHero
                ? "border-white/10 backdrop-blur-xl"
                : "eg-glass-chrome border-[color:var(--glass-border-soft)]"
              : "eg-glass-chrome border-[color:var(--glass-border-soft)]",
          )}
          style={{
            backgroundColor: isGuestHome
              ? guestNavBackground
              : hexAlpha(
                  paintHex,
                  currentTheme === "light" ? 0.78 : 0.62
                ),
            transition: prefersReducedMotion
              ? undefined
              : isGuestHome
                ? "background-color 220ms var(--ui-motion-ease), border-color 220ms var(--ui-motion-ease), backdrop-filter 220ms var(--ui-motion-ease)"
                : THEME_SHELL_BG_BORDER_TRANSITION,
          }}
        >
          <motion.div
            className={cn(
              "relative mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-2 duration-200 sm:flex-wrap lg:gap-4 lg:px-12 lg:py-4",
              scrolled && "lg:py-2.5",
            )}
          >
            {/* Logo and Hamburger */}
            <div className="flex items-center gap-4">
              <a
                href="/"
                aria-label="home"
                className="flex items-center space-x-2"
                onClick={onHomeClick}
              >
                <span
                  className={cn(
                    "nav-wordmark nav-wordmark-lg",
                    guestOverHero
                      ? "text-zinc-100"
                      : "text-foreground",
                  )}
                >
                  Ethereal Gains
                </span>
              </a>
            </div>

            <div className="flex items-center gap-4">
              {/* Mobile Search */}
              {isSignedIn && (
                <div className="flex items-center gap-2 md:hidden">
                  {!isSearchOpen ? (
                    <ChakraButton
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsSearchOpen(true)}
                      color={colors.textSecondary}
                      _hover={{
                        bg: colors.bgHover,
                        color: colors.textPrimary,
                      }}
                      aria-label="Open search"
                    >
                      <Search
                        strokeWidth={HEADER_ICON_STROKE}
                        className="h-5 w-5"
                      />
                    </ChakraButton>
                  ) : (
                    <div
                      className="relative flex items-center gap-2"
                      ref={searchRef}
                    >
                      <Input
                        borderRadius="var(--nav-field-radius)"
                        placeholder="Search Users..."
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setHasSearched(false);
                          searchUsers(e.target.value);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        onTouchStart={(e) => e.stopPropagation()}
                        size="sm"
                        autoFocus
                        className={cn(
                          "nav-field",
                          "!w-[111px]",
                        )}
                      />
                      {searchQuery && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSearchQuery("");
                            setSearchResults([]);
                            setHasSearched(false);
                            setIsSearchOpen(false);
                          }}
                          className={cn(
                            "px-1",
                            colorMode === "light"
                              ? "text-gray-500 hover:text-gray-700"
                              : "text-gray-400 hover:text-gray-200",
                          )}
                          aria-label="Clear search"
                        >
                          <X strokeWidth={HEADER_ICON_STROKE} className="h-1 w-1" />
                        </Button>
                      )}
                      {graphemeLength(searchQuery) >=
                        MIN_PEOPLE_SEARCH_CHARS && (
                        <SearchMenuSurface
                          align="start"
                          spacing={2}
                          w={{ base: "full", md: "200px" }}
                          className="nav-menu-surface"
                          p={3}
                          position="absolute"
                          top="40px"
                          left="0"
                          right="0"
                          zIndex="50"
                          ref={dropdownRef}
                        >
                          {searchResults.length > 0 ? (
                            searchResults.map((user) => {
                              const path =
                                currentUser && user.uid === currentUser.uid
                                  ? "/profile"
                                  : `/user/${user.uid}`;
                              return (
                                <Link
                                  key={user.uid}
                                  to={path}
                                  onClick={(e) => handleProfileClick(e, path)}
                                  aria-label={`View ${user.name}'s profile`}
                                  style={{ display: "block", width: "100%" }}
                                >
                                  <Flex
                                    align="center"
                                    _hover={{ bg: colors.bgHover }}
                                    p={2}
                                    w="full"
                                    borderRadius="md"
                                  >
                                    <ProfileAvatar
                                      src={user.picture}
                                      size="sm"
                                      mr={2}
                                    />
                                    <Box flex={1}>
                                      <Text
                                        fontWeight={
                                          currentUser &&
                                          user.uid === currentUser.uid
                                            ? "bold"
                                            : "normal"
                                        }
                                        color={colors.textPrimary}
                                      >
                                        {user.name}
                                      </Text>
                                      {user.username &&
                                        user.username !== user.name && (
                                          <Text
                                            fontSize="xs"
                                            color={colors.textMuted}
                                          >
                                            @{user.username}
                                          </Text>
                                        )}
                                      {user.isPrivate && (
                                        <Text
                                          fontSize="xs"
                                          color={colors.textMuted}
                                        >
                                          Private Profile
                                        </Text>
                                      )}
                                    </Box>
                                  </Flex>
                                </Link>
                              );
                            })
                          ) : hasSearched && searchResults.length === 0 ? (
                            <Text w="full" color={colors.textSecondary}>
                              No users found
                            </Text>
                          ) : (
                            <Flex w="full" justify="center" align="center">
                              <Box color={colors.textSecondary}>
                                <LoadingIndicator variant="micro" />
                              </Box>
                            </Flex>
                          )}
                        </SearchMenuSurface>
                      )}
                    </div>
                  )}
                </div>
              )}

              <button
                onClick={() => setMenuState(!menuState)}
                aria-label={menuState ? "Close Menu" : "Open Menu"}
                className={cn(
                  "eg-pressable relative z-20 -m-2.5 block cursor-pointer p-2.5 md:hidden",
                  lightNavSurface ? "text-zinc-900" : "text-zinc-100",
                )}
              >
                <span className="relative block size-6">
                  <Menu
                    strokeWidth={HEADER_ICON_STROKE}
                    className={cn(
                      "absolute inset-0 m-auto size-6 transition-transform duration-300 ease-in-out",
                      menuState
                        ? "rotate-90 opacity-0 scale-0"
                        : "rotate-0 opacity-100 scale-100",
                    )}
                  />
                  <X
                    strokeWidth={HEADER_ICON_STROKE}
                    className={cn(
                      "absolute inset-0 m-auto size-6 transition-transform duration-300 ease-in-out",
                      menuState
                        ? "rotate-0 opacity-100 scale-100"
                        : "-rotate-90 opacity-0 scale-0",
                    )}
                  />
                </span>
              </button>
            </div>

            {/* Desktop Centered Search */}
            {isSignedIn && (
              <div className="hidden md:flex flex-1 justify-center items-center">
                <div className="relative flex items-center" ref={searchRef}>
                  <Input
                    borderRadius="var(--nav-field-radius)"
                    placeholder="Search Users..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setHasSearched(false);
                      searchUsers(e.target.value);
                    }}
                    size="sm"
                    minWidth="90px"
                    maxWidth={{
                      base: "99px",
                      sm: "99px",
                      md: "300px",
                      lg: "300px",
                    }}
                    width="full"
                    className="nav-field pr-8"
                  />
                  <ChakraButton
                    variant="ghost"
                    size="sm"
                    className="py-0 px-[8px] ml-2"
                    color={colors.textSecondary}
                    _hover={{
                      bg: colors.bgHover,
                      color: colors.textPrimary,
                    }}
                    aria-label="Search"
                  >
                    <Search
                      strokeWidth={HEADER_ICON_STROKE}
                      className="h-5 w-5"
                    />
                  </ChakraButton>
                  {searchQuery && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSearchQuery("");
                        setSearchResults([]);
                        setHasSearched(false);
                      }}
                      className={cn(
                        "absolute right-10 top-1/2 -translate-y-1/2 py-[0px] px-1",
                        colorMode === "light"
                          ? "text-gray-500 hover:text-gray-700"
                          : "text-gray-400 hover:text-gray-200",
                      )}
                    >
                      <X strokeWidth={HEADER_ICON_STROKE} className="h-1 w-2" />
                    </Button>
                  )}
                  {graphemeLength(searchQuery) >= MIN_PEOPLE_SEARCH_CHARS && (
                    <SearchMenuSurface
                      align="start"
                      spacing={2}
                      w={{ base: "full", md: "15.5rem" }}
                      className="nav-menu-surface"
                      p={3}
                      position="absolute"
                      top="40px"
                      left="0"
                      zIndex="50"
                      ref={dropdownRef}
                    >
                      {searchResults.length > 0 ? (
                        searchResults.map((user) => {
                          const path =
                            currentUser && user.uid === currentUser.uid
                              ? "/profile"
                              : `/user/${user.uid}`;
                          return (
                            <Link
                              key={user.uid}
                              to={path}
                              onClick={(e) => handleProfileClick(e, path)}
                              aria-label={`View ${user.name}'s profile`}
                              style={{ display: "block", width: "100%" }}
                            >
                              <Flex
                                align="center"
                                _hover={{ bg: colors.bgHover }}
                                p={2}
                                w="full"
                                borderRadius="md"
                              >
                                <ProfileAvatar src={user.picture} size="sm" mr={2} />
                                <Box flex={1}>
                                  <Text
                                    fontWeight={
                                      currentUser &&
                                      user.uid === currentUser.uid
                                        ? "bold"
                                        : "normal"
                                    }
                                    color={colors.textPrimary}
                                  >
                                    {user.name}
                                  </Text>
                                  {user.username &&
                                    user.username !== user.name && (
                                      <Text
                                        fontSize="xs"
                                        color={colors.textMuted}
                                      >
                                        @{user.username}
                                      </Text>
                                    )}
                                  {user.isPrivate && (
                                    <Text
                                      fontSize="xs"
                                      color={colors.textMuted}
                                    >
                                      Private Profile
                                    </Text>
                                  )}
                                </Box>
                              </Flex>
                            </Link>
                          );
                        })
                      ) : hasSearched && searchResults.length === 0 ? (
                        <Text w="full" color={colors.textSecondary}>
                          No users found
                        </Text>
                      ) : (
                        <Flex w="full" justify="center" align="center">
                          <Box color={colors.textSecondary}>
                            <LoadingIndicator variant="micro" />
                          </Box>
                        </Flex>
                      )}
                    </SearchMenuSurface>
                  )}
                </div>
              </div>
            )}

            {/* Desktop Create and User Dropdown (Right-Aligned) */}
            <div className="hidden md:flex items-center gap-2">
              {isSignedIn && (
                <ChakraButton
                  variant="ghost"
                  size="sm"
                  color={colors.textSecondary}
                  _hover={{
                    bg: colors.bgHover,
                    color: colors.textPrimary,
                  }}
                  onClick={closeMenu}
                  as={Link}
                  to="/create"
                  aria-label="Log a workout"
                >
                  <PlusSquareIcon className="h-4 w-4" />
                </ChakraButton>
              )}
              {isLoading ? (
                <Button
                  disabled
                  size="sm"
                  className={cn(
                    colorMode === "light"
                      ? "bg-gray-200 text-gray-700"
                      : "bg-gray-700 text-gray-200",
                  )}
                >
                  Loading...
                </Button>
              ) : isSignedIn ? (
                <HeroDesktopUserDropdown
                  userName={userName}
                  displayName={currentUser?.name || userName}
                  userPicture={currentUser?.picture}
                  appTheme={colors.currentTheme}
                  hasTrainerDashboardAccess={hasTrainerDashboardAccess}
                  onSignOut={handleSignOut}
                  onThemeChange={closeMenu}
                />
              ) : (
                <>
                  <div className="mr-1 hidden items-center md:flex">
                    <ThemeSelector fullWidth={false} />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleAuthNavigate("/login")}
                    className={authNavOutlineClassName}
                  >
                    Login
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleAuthNavigate("/signup")}
                    className={authNavOutlineClassName}
                  >
                    Sign Up
                  </Button>
                </>
              )}
            </div>

            {/* Mobile Menu */}
            {createPortal(
              <motion.div
                className="fixed inset-0 z-30 md:hidden"
                initial={false}
                animate={menuState ? "open" : "closed"}
                style={{ pointerEvents: menuState ? "auto" : "none" }}
                aria-hidden={!menuState}
              >
                    <motion.button
                      type="button"
                      aria-label="Close menu"
                      className="absolute inset-0 h-full w-full bg-black/35 backdrop-blur-sm"
                      variants={backdropVariants}
                      onClick={closeMenu}
                    />
                    <motion.div
                      ref={drawerRef}
                      role="dialog"
                      aria-modal={menuState ? "true" : undefined}
                      aria-label="Mobile navigation menu"
                      variants={drawerVariants}
                      drag={prefersReducedMotion || !menuState ? false : "x"}
                      dragDirectionLock
                      dragConstraints={{ left: 0, right: 280 }}
                      dragElastic={{ left: 0.14, right: 0.08 }}
                      dragMomentum={!prefersReducedMotion}
                      dragTransition={{ bounceStiffness: 420, bounceDamping: 36, power: 0.2, timeConstant: 180 }}
                      onDragEnd={(_event, info) => {
                        if (prefersReducedMotion) return;
                        const projected =
                          info.offset.x + projectMomentum(info.velocity.x);
                        if (
                          projected > DRAWER_SWIPE_CLOSE_OFFSET_PX ||
                          info.offset.x > DRAWER_SWIPE_CLOSE_OFFSET_PX ||
                          info.velocity.x > DRAWER_SWIPE_CLOSE_VELOCITY
                        ) {
                          closeMenu();
                        }
                      }}
                      className={cn(
                        "absolute right-0 top-0 flex h-[100dvh] w-[70vw] max-w-sm flex-col border-l p-5 pt-[calc(env(safe-area-inset-top)+1.25rem)] shadow-2xl",
                        mobileDrawerSurfaceClassName,
                      )}
                      onClick={(event) => event.stopPropagation()}
                    >
                    <div className="mb-6 flex items-center justify-between gap-3">
                      <span className="text-sm font-medium uppercase tracking-[0.2em] text-current/60">
                        Menu
                      </span>
                      <button
                        type="button"
                        aria-label="Close menu"
                        className="rounded-full p-2 text-current/70 transition hover:bg-current/10 hover:text-current"
                        onClick={closeMenu}
                      >
                        <X strokeWidth={HEADER_ICON_STROKE} className="h-5 w-5" />
                      </button>
                    </div>

                    <div className="flex flex-col space-y-3">
                      {isLoading ? (
                        <Button
                          disabled
                          size="sm"
                          className={mobileDrawerLoadingClassName}
                        >
                          Loading...
                        </Button>
                      ) : isSignedIn ? (
                        <>
                          <Button
                            asChild
                            variant="ghost"
                            size="sm"
                            className={cn(
                              "justify-start",
                              mobileDrawerItemClassName,
                            )}
                            onClick={closeMenu}
                          >
                            <Link
                              to="/profile"
                              className="flex items-center gap-2"
                            >
                              <UserRound
                                strokeWidth={HEADER_ICON_STROKE}
                                className="size-5 shrink-0"
                                aria-hidden
                              />
                              <span>Profile</span>
                            </Link>
                          </Button>
                          <Button
                            asChild
                            variant="ghost"
                            size="sm"
                            className={cn(
                              "justify-start",
                              mobileDrawerItemClassName,
                            )}
                            onClick={closeMenu}
                          >
                            <Link
                              to="/settings"
                              className="flex items-center gap-2"
                            >
                              <Settings
                                strokeWidth={HEADER_ICON_STROKE}
                                className="size-5 shrink-0"
                                aria-hidden
                              />
                              <span>Settings</span>
                            </Link>
                          </Button>
                          {hasTrainerDashboardAccess && (
                            <Button
                              asChild
                              variant="ghost"
                              size="sm"
                              className={cn(
                                "justify-start",
                                mobileDrawerItemClassName,
                              )}
                              onClick={closeMenu}
                            >
                              <Link
                                to="/trainer/dashboard"
                                className="flex items-center gap-2"
                              >
                                <Users
                                  strokeWidth={HEADER_ICON_STROKE}
                                  className="size-5 shrink-0"
                                  aria-hidden
                                />
                                <span>Trainer Dashboard</span>
                              </Link>
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            className={cn(
                              "w-full justify-start",
                              mobileDrawerItemClassName,
                            )}
                            onClick={closeMenu}
                          >
                            <ThemeSelector
                              onThemeChange={closeMenu}
                              className={cn(
                                "justify-start",
                                mobileDrawerOptionTextClassName,
                              )}
                              inheritColor
                            />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleSignOutAndClose}
                            className={cn(
                              "justify-start",
                              mobileDrawerItemClassName,
                            )}
                          >
                            <div className="flex items-center gap-2">
                              <LogOut
                                strokeWidth={HEADER_ICON_STROKE}
                                className="size-5 shrink-0"
                                aria-hidden
                              />
                              <span>Sign Out</span>
                            </div>
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            className={cn(
                              "w-full justify-start",
                              mobileDrawerItemClassName,
                            )}
                            onClick={closeMenu}
                          >
                            <ThemeSelector
                              onThemeChange={closeMenu}
                              className={cn(
                                "justify-start",
                                mobileDrawerOptionTextClassName,
                              )}
                              inheritColor
                            />
                          </Button>
                          <Button
                            asChild
                            variant="ghost"
                            size="sm"
                            className={cn(
                              "justify-start",
                              mobileDrawerItemClassName,
                            )}
                            onClick={closeMenu}
                          >
                            <Link
                              to="/login"
                              className="flex items-center gap-2"
                            >
                              <LogIn
                                strokeWidth={HEADER_ICON_STROKE}
                                className="size-5 shrink-0"
                                aria-hidden
                              />
                              <span>Login</span>
                            </Link>
                          </Button>
                          <Button
                            asChild
                            variant="ghost"
                            size="sm"
                            className={cn(
                              "justify-start",
                              mobileDrawerItemClassName,
                            )}
                            onClick={closeMenu}
                          >
                            <Link
                              to="/signup"
                              className="flex items-center gap-2"
                            >
                              <UserPlus
                                strokeWidth={HEADER_ICON_STROKE}
                                className="size-5 shrink-0"
                                aria-hidden
                              />
                              <span>Sign Up</span>
                            </Link>
                          </Button>
                        </>
                      )}
                    </div>
                    </motion.div>
              </motion.div>,
              document.body,
            )}
          </motion.div>
        </div>
      </nav>
    </header>
  );
};
