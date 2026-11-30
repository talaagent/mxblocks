import { MediaContext, type MediaResolver } from "./media-context.ts";
import { React } from "./react";
import type { RichPayload } from "./schema/index.ts";
import { readOnlyBlocks } from "./read-only.ts";
import { renderBlock } from "./ui/tile";
import { Boundary } from "./ui/util";

export { safeUrl } from "./schema/common.ts";
export { parseRich, parseBlock } from "./schema/index.ts";
export type { RichPayload, Block, FallbackBlock } from "./schema/index.ts";
export { CardTimeView, BadgeView } from "./ui/presentation";
export { CSS } from "./styles.ts";

/** Display blocks only: never attaches Matrix event listeners or sends events. */
export function ReadOnlyBlocks({ payload, resolveMedia }: { payload: RichPayload; resolveMedia?: MediaResolver }): React.JSX.Element {
  const context = {
    roomId: "",
    eventId: "",
    mine: new Set<string>(),
    counts: new Map<string, number>(),
    sent: new Set<string>(),
    used: new Map<string, Record<string, unknown> | null>(),
  };
  return (
    <MediaContext.Provider value={resolveMedia ?? null}><div className="mxblocks">
      {readOnlyBlocks(payload.blocks).map((block, index) => (
        <Boundary key={`${index}-${block.type}`} name={block.type}>
          {renderBlock(block, context)}
        </Boundary>
      ))}
    </div></MediaContext.Provider>
  );
}
