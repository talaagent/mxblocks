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
  if (failed || !url) return <Initials name={name} size={avatar.size} />;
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
        <Initials name={author.name} size={20} />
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
          ...(date.getFullYear() === today.getFullYear() ? {} : { year: "numeric" }),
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
      width="14"
      height="14"
      viewBox="0 0 16 16"
      className="mxblocks_fieldIcon"
    >
      {[0, 1, 2, 3].map((index) => (
        <rect
          key={index}
          x={1 + index * 4}
          y={12 - index * 3}
          width="2"
          height={3 + index * 3}
          fill="currentColor"
          opacity={index < level ? 1 : 0.2}
        />
      ))}
    </svg>
  );
}

function Initials({ name, size }: { name: string; size: number }): React.JSX.Element {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0] ?? "")
    .join("");
  return (
    <span
      className="mxblocks_avatarFallback"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}
