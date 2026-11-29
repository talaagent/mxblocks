import { React } from "../react";
import type { Author, Badge, Icon } from "../schema/presentation.ts";
import { useMediaUrl } from "../matrix";

function Avatar({ avatar }: { avatar: NonNullable<Author["avatar"]> }): React.JSX.Element | null {
  const [failed, setFailed] = React.useState(false);
  const source = React.useMemo(
    () => (avatar.url.startsWith("mxc://") ? { kind: "plain" as const, mxc: avatar.url } : null),
    [avatar.url],
  );
  const media = useMediaUrl(
    source ?? { kind: "plain", mxc: "" },
    null,
    { w: avatar.size, h: avatar.size },
    source !== null,
  );
  const url = source ? media.url : avatar.url;
  if (failed || !url) return <AvatarFallback size={avatar.size} />;
  return (
    <img
      className="mxblocks_avatar"
      src={url}
      alt=""
      width={avatar.size}
      height={avatar.size}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}
export function AuthorView({ author }: { author: Author | null }): React.JSX.Element | null {
  if (!author) return null;
  return (
    <div className="mxblocks_author">
      {author.avatar ? <Avatar avatar={author.avatar} /> : <AvatarFallback size={20} />}
      <span>{author.name}</span>
      {author.at ? (
        <span className="mxblocks_muted">
          {" "}
          · <AuthorTime at={author.at} />
        </span>
      ) : null}
      {author.detail && !author.at ? (
        <span className="mxblocks_muted"> · {author.detail}</span>
      ) : null}
    </div>
  );
}
export function BadgeView({ badge }: { badge: Badge | null }): React.JSX.Element | null {
  return badge ? (
    <span className={`mxblocks_status mxblocks_status--${badge.tone}`}>{badge.text}</span>
  ) : null;
}

/** The browser's locale and time zone; tooltip is the full local date/time. */
function AuthorTime({ at }: { at: number }): React.JSX.Element {
  const date = new Date(at);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  const label = new Intl.DateTimeFormat(
    undefined,
    sameDay
      ? { hour: "numeric", minute: "2-digit" }
      : {
          month: "short",
          day: "numeric",
        },
  ).format(date);
  return (
    <time dateTime={date.toISOString()} title={date.toLocaleString("en")}>
      {label}
    </time>
  );
}
/** Closed icon vocabulary: fixed local SVG geometry, never a wire-supplied path. */
export function FieldIcon({ icon }: { icon: Icon | null }): React.JSX.Element | null {
  if (!icon) return null;
  const level = Number(icon.slice(-1));
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      className="mxblocks_fieldIcon"
    >
      {(level === 4 ? [0, 1, 2, 3] : [0, 1, 2]).map((index) => (
        <rect
          key={index}
          x={level === 4 ? 1 + index * 4 : 2 + index * 5}
          y={level === 4 ? 12 - index * 3 : 10 - index * 4}
          width={level === 4 ? 2 : 3}
          height={level === 4 ? 3 + index * 3 : 4 + index * 4}
          rx="1"
          fill={
            index < level ? "currentColor" : "var(--cpd-color-border-interactive-secondary,#ccc)"
          }
        />
      ))}
    </svg>
  );
}

function AvatarFallback({ size }: { size: number }): React.JSX.Element {
  return (
    <span
      className="mxblocks_avatarFallback"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        width={size * 0.6}
        height={size * 0.6}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="8" r="5" />
        <path d="M20 21a8 8 0 0 0-16 0" />
      </svg>
    </span>
  );
}
