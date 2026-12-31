import { useMemo } from "react";
import { Heart, MessageCircle, Pencil, X } from "lucide-react";
import { useTheme } from "../contexts/ThemeContext";
import { cn } from "../lib/utils";
import {
  defaultProfileImageUrl,
  isUploadedProfilePhoto,
} from "../utils/defaultProfileImage";
import {
  formatSetReps,
  parseWorkoutDescription,
} from "../utils/workoutParser";
import { HEADER_ICON_STROKE } from "../constants/headerIconStroke.js";

function formatLiftDetail(exercise) {
  if (exercise.minutes) {
    const minutes = Math.round(exercise.minutes);
    return [
      minutes === 1 ? "1 min" : `${minutes} min`,
      exercise.incline != null ? `${exercise.incline} incline` : "",
      exercise.level != null ? `lvl ${exercise.level}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
  }
  const unit = exercise.sets?.[0]?.unit;
  const weight =
    exercise.maxWeight > 0 && unit && unit !== "bodyweight"
      ? `${exercise.maxWeight} ${unit}`
      : "";
  const reps = (exercise.sets || [])
    .map((set) => formatSetReps(set))
    .filter(Boolean)
    .join("  ");
  return [weight, reps].filter(Boolean).join(" · ");
}

function viewLines(description) {
  const lifts = [];
  const notes = [];
  if (typeof description !== "string") return { lifts, notes };

  for (const raw of description.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const parsed = parseWorkoutDescription(line)[0];
    if (parsed) {
      lifts.push({
        name: parsed.name,
        detail: formatLiftDetail(parsed),
      });
    } else {
      notes.push(line);
    }
  }
  return { lifts, notes };
}

function OutlineAction({ children, className, ...props }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-9 items-center justify-center gap-1.5 rounded-[var(--radius-continuous)] border border-zinc-900/15 bg-transparent px-3.5 text-[12px] font-medium tracking-tight text-zinc-900 transition-colors hover:bg-black/[0.04] dark:border-white/20 dark:text-zinc-100 dark:hover:bg-white/10",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

function CloseButton({ onClose }) {
  return (
    <button
      type="button"
      aria-label="Close"
      onClick={onClose}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-black text-black transition-colors hover:bg-black/[0.04] dark:border-white dark:text-white dark:hover:bg-white/10"
    >
      <X className="h-4 w-4" strokeWidth={HEADER_ICON_STROKE} />
    </button>
  );
}

function AuthorRow({
  author,
  avatarSrc,
  date,
  dateTime,
  onProfileClick,
}) {
  const { currentTheme } = useTheme();
  const photo = isUploadedProfilePhoto(avatarSrc)
    ? avatarSrc
    : defaultProfileImageUrl(currentTheme);

  const body = (
    <>
      <img src={photo} alt="" className="h-7 w-7 rounded-full object-cover" />
      <p className="min-w-0 truncate text-[12px] font-medium tracking-tight text-zinc-600 dark:text-zinc-300">
        {author}
        {date ? (
          <>
            <span className="px-1.5 text-muted-foreground/70">·</span>
            <time dateTime={dateTime || undefined}>{date}</time>
          </>
        ) : null}
      </p>
    </>
  );

  if (!onProfileClick) {
    return <div className="mt-2.5 flex min-w-0 items-center gap-2">{body}</div>;
  }

  return (
    <button
      type="button"
      onClick={onProfileClick}
      className="mt-2.5 flex min-w-0 items-center gap-2 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-black/20"
      aria-label={`View ${author}'s profile`}
    >
      {body}
    </button>
  );
}

function LiftRows({ lifts, notes, variant }) {
  if (lifts.length === 0 && notes.length === 0) return null;

  if (variant === "menu") {
    return (
      <div className="nav-menu-surface p-1.5">
        {lifts.map((lift) => (
          <div key={`${lift.name}-${lift.detail}`} className="rounded-xl px-3 py-2.5">
            <p className="text-[13px] font-medium tracking-tight text-zinc-900 dark:text-zinc-100">
              {lift.name}
            </p>
            <p className="mt-0.5 text-[12px] font-medium tracking-tight text-zinc-600 dark:text-zinc-300">
              {lift.detail}
            </p>
          </div>
        ))}
        {notes.map((note) => (
          <p
            key={note}
            className="px-3 py-2 text-[13px] leading-relaxed tracking-tight text-zinc-700 dark:text-zinc-300"
          >
            {note}
          </p>
        ))}
      </div>
    );
  }

  return (
    <div>
      {lifts.length > 0 ? (
        <ul>
          {lifts.map((lift) => (
            <li
              key={`${lift.name}-${lift.detail}`}
              className="flex items-baseline justify-between gap-4 border-b border-black/[0.06] py-3 last:border-b-0 dark:border-white/10"
            >
              <span className="min-w-0 truncate text-[14px] font-medium tracking-tight text-zinc-900 dark:text-zinc-100">
                {lift.name}
              </span>
              <span className="shrink-0 text-right text-[12px] font-medium tracking-tight text-zinc-600 dark:text-zinc-300">
                {lift.detail}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {notes.map((note) => (
        <p
          key={note}
          className="py-2 text-[13px] leading-relaxed tracking-tight text-zinc-700 dark:text-zinc-300"
        >
          {note}
        </p>
      ))}
    </div>
  );
}

function SocialActions({
  liked,
  likesCount,
  commentsCount,
  onToggleLike,
  onCommentClick,
}) {
  return (
    <div className="flex items-center gap-2">
      <OutlineAction
        aria-pressed={liked}
        aria-label={liked ? "Unlike" : "Like"}
        onClick={onToggleLike}
      >
        <Heart
          className={cn("h-3.5 w-3.5", liked && "fill-current")}
          strokeWidth={HEADER_ICON_STROKE}
        />
        {likesCount > 0 ? likesCount : "Like"}
      </OutlineAction>
      <OutlineAction aria-label="Comment" onClick={onCommentClick}>
        <MessageCircle className="h-3.5 w-3.5" strokeWidth={HEADER_ICON_STROKE} />
        {commentsCount > 0 ? commentsCount : "Comment"}
      </OutlineAction>
    </div>
  );
}

function HeaderActions({ onEdit, onClose }) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      {onEdit ? (
        <OutlineAction aria-label="Edit workout" onClick={onEdit} className="h-8 px-3">
          <Pencil className="h-3.5 w-3.5" strokeWidth={HEADER_ICON_STROKE} />
          Edit
        </OutlineAction>
      ) : null}
      <CloseButton onClose={onClose} />
    </div>
  );
}

export default function WorkoutViewPanel({
  title,
  author,
  avatarSrc,
  date,
  dateTime,
  renderMedia,
  description,
  liked,
  likesCount,
  commentsCount,
  onToggleLike,
  onCommentClick,
  onProfileClick,
  onClose,
  onEdit,
  footer,
}) {
  const { lifts, notes } = useMemo(() => viewLines(description), [description]);

  return (
    <div
      data-workout-view="panel"
      className="eg-glass-panel flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden text-left lg:min-h-[540px] lg:flex-row"
    >
      <div className="relative hidden overflow-hidden lg:block lg:w-[44%] lg:shrink-0">
        <div className="absolute inset-0">{renderMedia()}</div>
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-4 px-5 pb-3 pt-5 lg:px-6 lg:pt-6">
          <div className="min-w-0">
            <h2 className="truncate text-[1.35rem] font-medium leading-tight tracking-[-0.03em] text-zinc-900 dark:text-zinc-100 lg:text-[1.55rem]">
              {title}
            </h2>
            <AuthorRow
              author={author}
              avatarSrc={avatarSrc}
              date={date}
              dateTime={dateTime}
              onProfileClick={onProfileClick}
            />
          </div>
          <HeaderActions onEdit={onEdit} onClose={onClose} />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 lg:px-6 lg:pb-6">
          <div className="overflow-hidden rounded-[18px] lg:hidden">
            <div className="relative aspect-[16/10] w-full">{renderMedia()}</div>
          </div>

          <div className="mt-5 lg:mt-1">
            <div className="lg:hidden">
              <LiftRows lifts={lifts} notes={notes} variant="rows" />
            </div>
            <div className="hidden lg:block">
              <LiftRows lifts={lifts} notes={notes} variant="menu" />
            </div>
          </div>

          <div className="mt-5">
            <SocialActions
              liked={liked}
              likesCount={likesCount}
              commentsCount={commentsCount}
              onToggleLike={onToggleLike}
              onCommentClick={onCommentClick}
            />
          </div>

          {footer ? <div className="mt-5">{footer}</div> : null}
        </div>
      </div>
    </div>
  );
}
