import { mxcUri } from "../schema/common.ts";
import { React } from "../react";
import type { Author, Badge, Icon } from "../schema/presentation.ts";
import { useMediaUrl } from "../matrix";

function Avatar({
  avatar,
  name,
}: {
  avatar: NonNullable<Author["avatar"]>;
  name: string;
}): React.JSX.Element | null {
  const [failed, setFailed] = React.useState(false);
  const source = React.useMemo(
    () => (mxcUri(avatar.url) ? { kind: "plain" as const, mxc: avatar.url } : null),
    [avatar.url],
  );
  const media = useMediaUrl(
    source ?? { kind: "plain", mxc: "" },
    null,
    { w: avatar.size, h: avatar.size },
    source !== null,
  );
  const url = source ? media.url : null;
  if (failed || !url) return <AvatarFallback name={name} size={avatar.size} />;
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
      {author.avatar ? (
        <Avatar avatar={author.avatar} name={author.name} />
      ) : (
        <AvatarFallback name={author.name} size={20} />
      )}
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

function AvatarFallback({ name, size }: { name: string; size: number }): React.JSX.Element {
  let hash = 0;
  for (const character of name.normalize("NFC").toLowerCase()) {
    hash = (Math.imul(hash, 31) + (character.codePointAt(0) ?? 0)) >>> 0;
  }
  return (
    <span
      className="mxblocks_avatarFallback"
      data-avatar-tone={hash % 5}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 16 16"
        width={size * 0.58}
        height={size * 0.58}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M10.5 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM3 14v-1.5a5 5 0 0 1 10 0V14" />
      </svg>
    </span>
  );
}
