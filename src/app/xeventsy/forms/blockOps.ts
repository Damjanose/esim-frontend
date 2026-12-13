// Small immutable helpers shared by the form modules. Pure.
import type { Block, BlockType } from "../eventModal";

export function findBlock(blocks: Block[], type: BlockType): Block | undefined {
  return blocks.find((block) => block.type === type);
}

export function removeFirstOfType(blocks: Block[], type: BlockType): Block[] {
  const index = blocks.findIndex((block) => block.type === type);
  return index < 0 ? blocks : blocks.filter((_, i) => i !== index);
}

export function replaceBlock(blocks: Block[], id: string, next: Block): Block[] {
  return blocks.map((block) => (block.id === id ? next : block));
}

/**
 * Inserts `block` right after the last existing block whose type comes before it in `order`
 * (or at the start when none does), so unmanaged blocks keep their relative position.
 */
export function insertInOrder(blocks: Block[], block: Block, order: readonly BlockType[]): Block[] {
  const rank = order.indexOf(block.type);
  let at = 0;
  blocks.forEach((existing, index) => {
    const existingRank = order.indexOf(existing.type);
    if (existingRank >= 0 && existingRank < rank) at = index + 1;
  });
  return [...blocks.slice(0, at), block, ...blocks.slice(at)];
}

export function idsOf(blocks: Block[]): string[] {
  return blocks.map((block) => block.id);
}
