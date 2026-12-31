import { BLOCK_DATA, PALETTE_DATA } from "../data/data.js";
import { type PaletteDatum } from "../data/types.js";
import { type BlockFieldValue } from "../data/world.js";
import { type RoomPacket } from "../room.js";
import { HashMap, hashTuple, hashValue } from "@reactodia/hashmap";
import { dequal } from "dequal";

type Pos = { x: number; y: number };
export type BlockFields = Record<string, number | string | boolean>;
export type BlockPlacementInfo = {
	layer: number;
	blockId: number;
	fields: { [key: string]: BlockFieldValue };
};

export function blockPlacementInfoEq(a: BlockPlacementInfo, b: BlockPlacementInfo) {
    return a.blockId === b.blockId && a.layer === b.layer && dequal(a.fields, b.fields);
}

function createBlockBucket() {
	const hash = (e: BlockPlacementInfo) =>
		hashTuple(e.layer, e.blockId, ...Object.values(e.fields).flatMap(Object.values));
	return new HashMap<BlockPlacementInfo, Pos[]>(hash, blockPlacementInfoEq);
}

export class BlockPlacements {
	private blockBuckets = createBlockBucket();
	add(block: BlockPlacementInfo, positions: Pos[]) {
		const oldPositions = this.blockBuckets.getOrInsert(block, positions);
		if (positions === oldPositions) return;
		this.blockBuckets.set(block, oldPositions.concat(positions));
	}
	packets() {
		const out: RoomPacket[] = [];
		for (const [info, positions] of this.blockBuckets.entries()) {
			for (let i = 0; i < positions.length; i += 100) {
				out.push({
					$case: "worldBlockPlacedPacket",
					worldBlockPlacedPacket: {
						blockId: info.blockId,
						layer: info.layer,
						positions: positions.slice(i, i + 100),
						fields: info.fields,
					},
				});
			}
		}
		return out;
	}
}

export function getBlockData(paletteName: string): BlockPlacementInfo {
	const palette = PALETTE_DATA.get(paletteName);
	if (!palette) throw new Error(`No palette named ${paletteName}`);
	return {
		...palette[0],
		fields: {},
	};
}
