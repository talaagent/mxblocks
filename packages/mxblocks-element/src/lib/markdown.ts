import { Parser, type Node } from "commonmark";

/** Unicode code points; refuse rather than truncate a Markdown document. */
export const MAX_MARKDOWN = 8000;
const MAX_DEPTH = 64;

type SafeTag =
  | "p"
  | "em"
  | "strong"
  | "blockquote"
  | "ul"
  | "ol"
  | "li"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "pre"
  | "code"
  | "br"
  | "hr"
  | "a";
export type MarkdownNode =
  | { kind: "text"; text: string }
  | { kind: "element"; tag: SafeTag; children: MarkdownNode[]; href?: string; start?: number };

/** Absolute http(s) only, after CommonMark resolves entities and escapes. */
export function linkTarget(destination: string | null, httpsOnly = false): string | undefined {
  if (!destination || destination.length > 2048 || /[\u0000-\u0020\u007f\\]/u.test(destination))
    return undefined;
  try {
    const authority = destination
      .slice(destination.indexOf("://") + 3)
      .split("/")[0]
      ?.split("?")[0]
      ?.split("#")[0];
    if (authority?.includes("@")) return undefined;
    const parsed = new URL(destination);
    if (parsed.username || parsed.password || !/^https?:\/\//i.test(destination)) return undefined;
    return parsed.protocol === "https:" || (!httpsOnly && parsed.protocol === "http:")
      ? parsed.href
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * CommonMark AST -> allow-listed React data, never HTML. Raw HTML nodes and
 * images (including their children) are discarded. Unsafe links keep their text.
 */
export function sanitizeMarkdown(source: string): MarkdownNode[] | null {
  if (!source.trim() || Array.from(source).length > MAX_MARKDOWN) return null;
  const document = new Parser({ smart: false }).parse(source);
  function children(parent: Node, depth: number): MarkdownNode[] {
    if (depth > MAX_DEPTH) return [];
    const output: MarkdownNode[] = [];
    for (let child = parent.firstChild; child; child = child.next) {
      const text = (value: string): MarkdownNode => ({ kind: "text", text: value });
      const element = (tag: SafeTag, content = children(child, depth + 1)): MarkdownNode => ({
        kind: "element",
        tag,
        children: content,
      });
      switch (child.type) {
        case "text":
          output.push(text(child.literal ?? ""));
          break;
        case "softbreak":
          output.push(text("\n"));
          break;
        case "linebreak":
          output.push(element("br", []));
          break;
        case "thematic_break":
          output.push(element("hr", []));
          break;
        case "code":
          output.push(element("code", [text(child.literal ?? "")]));
          break;
        case "code_block":
          output.push(element("pre", [element("code", [text(child.literal ?? "")])]));
          break;
        case "paragraph":
          output.push(element("p"));
          break;
        case "emph":
          output.push(element("em"));
          break;
        case "strong":
          output.push(element("strong"));
          break;
        case "block_quote":
          output.push(element("blockquote"));
          break;
        case "item":
          output.push(element("li"));
          break;
        case "list": {
          const list = element(child.listType === "ordered" ? "ol" : "ul");
          if (
            list.kind === "element" &&
            child.listType === "ordered" &&
            Number.isSafeInteger(child.listStart) &&
            (child.listStart ?? 0) > 0
          ) {
            list.start = child.listStart ?? undefined;
          }
          output.push(list);
          break;
        }
        case "heading": {
          const headings: SafeTag[] = ["h1", "h2", "h3", "h4", "h5", "h6"];
          output.push(element(headings[(child.level ?? 1) - 1] ?? "h6"));
          break;
        }
        case "link": {
          const content = children(child, depth + 1);
          const href = linkTarget(child.destination);
          if (href) output.push({ kind: "element", tag: "a", href, children: content });
          else output.push(...content);
          break;
        }
        // Includes html_inline, html_block and image. No raw node attributes survive.
        default:
          break;
      }
    }
    return output;
  }
  return children(document, 0);
}
