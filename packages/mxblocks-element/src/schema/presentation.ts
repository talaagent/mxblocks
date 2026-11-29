import { isObj, line, mxcUri, timestamp } from "./common.ts";

export const MAX_AVATAR_SIZE = 64;
export interface Author {
  name: string;
  at: number | null;
  detail: string | null;
  avatar: { url: string; size: number } | null;
}
export interface Badge {
  text: string;
  tone: "neutral" | "positive" | "warning" | "negative";
}

/** Strictly project untrusted metadata; invalid images never reach a DOM sink. */
export function parseAuthor(value: unknown): Author | null {
  if (!isObj(value)) return null;
  const name = line(value.name, 120);
  if (!name) return null;
  let avatar: Author["avatar"] = null;
  if (isObj(value.avatar)) {
    const url = mxcUri(value.avatar.url);
    const size = value.avatar.size ?? 32;
    if (
      url &&
      typeof size === "number" &&
      Number.isInteger(size) &&
      size >= 1 &&
      size <= MAX_AVATAR_SIZE
    )
      avatar = { url, size };
  }
  return {
    name,
    at:
      typeof value.at === "string" && !/^\d{4}-\d{2}-\d{2}/.test(value.at)
        ? null
        : timestamp(value.at),
    detail: line(value.detail, 200),
    avatar,
  };
}
export function parseBadge(value: unknown): Badge | null {
  if (!isObj(value)) return null;
  const text = line(value.text, 80);
  if (!text) return null;
  const tone = value.tone;
  return {
    text,
    tone: tone === "positive" || tone === "negative" || tone === "warning" ? tone : "neutral",
  };
}

export const ICONS = [
  "urgent",
  "signal-0",
  "signal-1",
  "signal-2",
  "signal-3",
  "signal-4",
] as const;
export type Icon = (typeof ICONS)[number];
export function parseIcon(value: unknown): Icon | null {
  return typeof value === "string" && ICONS.some((icon) => icon === value) ? (value as Icon) : null;
}
export function previewLines(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 20
    ? value
    : null;
}

export type Tone = Badge["tone"];
export function parseTone(value: unknown): Tone | null {
  return value === "neutral" || value === "positive" || value === "warning" || value === "negative"
    ? value
    : null;
}
export interface CardTime {
  at: number;
  format: "relative" | "date" | "short";
}
export function parseCardTime(value: unknown): CardTime | null {
  if (!isObj(value)) return null;
  const at =
    typeof value.at === "string" && !/^\d{4}-\d{2}-\d{2}/.test(value.at)
      ? null
      : timestamp(value.at);
  return at !== null &&
    (value.format === "relative" || value.format === "date" || value.format === "short")
    ? { at, format: value.format }
    : null;
}
