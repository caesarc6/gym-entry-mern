import { Link } from "react-router-dom";
import { LineChart, Lock, MoreHorizontal, Pencil } from "lucide-react";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { HEADER_ICON_STROKE } from "../constants/headerIconStroke.js";
import { MENU_ROW_TEXT, heroNavMenuChrome } from "./ui/dropdown-menu-1";
import { cn } from "../lib/utils";
import { useThemeColors } from "../hooks/useThemeColors";

export default function ProfilePageMenu({ onEditProfile }) {
  const colors = useThemeColors();
  const { surface, item } = heroNavMenuChrome(colors.currentTheme);
  const itemClassName = cn(
    MENU_ROW_TEXT,
    "cursor-pointer rounded-md px-2 py-1.5 outline-none transition-[color,background-color] duration-150 ease-out [&>svg]:h-5 [&>svg]:w-5 [&>svg]:shrink-0",
    item,
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Profile menu"
          className="h-12 min-w-12 rounded-continuous border-[color:var(--glass-border-soft)] bg-[color:var(--nav-field-bg)] px-3 text-[color:var(--nav-field-fg)] shadow-none"
        >
          <MoreHorizontal strokeWidth={HEADER_ICON_STROKE} className="h-5 w-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className={cn(MENU_ROW_TEXT, "flex w-56 flex-col gap-3 p-4", surface)}
      >
        <span className="block text-sm font-medium uppercase tracking-[0.2em] text-current/55">
          Profile
        </span>
        <DropdownMenuItem
          className={itemClassName}
          onSelect={() => onEditProfile?.()}
        >
          <Pencil strokeWidth={HEADER_ICON_STROKE} className="size-5 shrink-0" />
          <span>Edit profile</span>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={itemClassName}>
          <Link to="/settings" className="flex items-center gap-2">
            <Lock strokeWidth={HEADER_ICON_STROKE} className="size-5 shrink-0" />
            <span>Privacy & settings</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={itemClassName}>
          <Link to="/analytics" className="flex items-center gap-2">
            <LineChart strokeWidth={HEADER_ICON_STROKE} className="size-5 shrink-0" />
            <span>Progress</span>
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
