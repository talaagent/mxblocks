import { AuthorView } from "./presentation";
import { React } from "../react";
import { sanitizeMarkdown, type MarkdownNode } from "../lib/markdown.ts";
import type { MarkdownBlock } from "../schema/index.ts";

function renderNodes(nodes: MarkdownNode[]): React.ReactNode[] {
  return nodes.map((node, index) =>
    node.kind === "text"
      ? node.text
      : React.createElement(
          node.tag,
          {
            key: index,
            ...(node.href ? { href: node.href, target: "_blank", rel: "noopener noreferrer" } : {}),
            ...(node.start ? { start: node.start } : {}),
          },
          ...renderNodes(node.children),
        ),
  );
}

/** The sanitizer produces text nodes and fixed HTML tags, never raw HTML. */
export function Markdown({ block }: { block: MarkdownBlock }): React.JSX.Element {
  const [expanded, setExpanded] = React.useState(false);
  const lines = expanded ? null : block.preview_lines;
  return (
    <div className="mxblocks_markdown">
      <AuthorView author={block.author} />
      <div
        style={
          lines
            ? {
                display: "-webkit-box",
                WebkitBoxOrient: "vertical",
                WebkitLineClamp: lines,
                overflow: "hidden",
              }
            : undefined
        }
      >
        <div className="mxblocks_markdownContent">
          {renderNodes(sanitizeMarkdown(block.text) ?? [])}
        </div>
      </div>
      {lines && block.expandable !== false ? (
        <button type="button" className="mxblocks_expand" onClick={() => setExpanded(true)}>
          Show more
        </button>
      ) : null}
    </div>
  );
}
