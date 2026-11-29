import type { Block, FallbackBlock } from "./schema/index.ts";

/** Remove prompt/form controls and card actions without mutating the caller's payload. */
export function readOnlyBlocks(blocks: (Block | FallbackBlock)[]): (Block | FallbackBlock)[] {
  return blocks.flatMap((block): (Block | FallbackBlock)[] => {
    switch (block.type) {
      case "buttons":
      case "chips":
      case "form":
        return [];
      case "card":
        return [{ ...block, actions: [] }];
      case "cards":
        return [{ ...block, cards: block.cards.map((card) => ({ ...card, actions: [] })) }];
      default:
        return [block];
    }
  });
}
