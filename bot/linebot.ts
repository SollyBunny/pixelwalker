import { type Commands } from "../api/components/commands.js";
import { type Players } from "../api/components/players.js";
import { type Reply } from "../api/components/reply.js";
import { RoomPacketPriority, type Room } from "../api/room.js";
import {
	getBlockData,
	blockPlacementInfoEq,
	type BlockPlacementInfo,
	BlockPlacements,
} from "../api/util/world.js";

const PATTERNS = [["beveled_red", "beveled_orange", "beveled_yellow", "beveled_green"]].map((i) =>
	i.map(getBlockData),
);

const INTERVAL = 250;

interface LineBotComponents {
	room: Room;
	players: Players;
	commands: Commands;
	reply: Reply;
}

export class LineBot {
	private active: {
		positions: { x: number; y: number }[];
		pattern: BlockPlacementInfo[];
		index: number;
	}[] = [];
	private interval: NodeJS.Timeout | undefined;

	private players = new Set<number>();
	private components: LineBotComponents;
	constructor(components: LineBotComponents) {
		this.components = components;

		this.components.commands.add({
			name: "linebot",
			help: "Enable or disable linebot (makes blocks slowly dissapear with rainbow pattern)",
			callback: ({ id, direct }) => {
				if (this.players.has(id)) {
                    this.players.delete(id);
					this.components.reply(id, direct, "linebot disabled");
				} else {
					this.players.add(id);
					this.components.reply(id, direct, "linebot enabled");
				}
			},
		});
		this.components.players.on("leave", (player) => this.players.delete(player.playerId));

		this.components.room.on("packet", (packet) => {
			if (packet.$case !== "worldBlockPlacedPacket") return;
            const data = packet.worldBlockPlacedPacket;
            if (data.playerId === undefined) return;
            if (!this.players.has(data.playerId)) return;
			let patternMatch: { pattern: BlockPlacementInfo[]; index: number } | undefined =
				undefined;
			PATTERN_SEARCH_LOOP: for (const pattern of PATTERNS) {
                for (const [index, block] of pattern.entries()) {
					if (blockPlacementInfoEq(block, data)) {
						patternMatch = { pattern, index };
						break PATTERN_SEARCH_LOOP;
					}
				}
			}
			if (!patternMatch) return;
			this.active.push({
				positions: data.positions,
				...patternMatch,
			});
			if (!this.interval) this.interval = setInterval(() => this.update(), INTERVAL);
		});
	}

	private update() {
		const placements = new BlockPlacements();
		for (const entry of this.active) {
			entry.index -= 1;
			if (entry.index < 0)
                placements.add({ blockId: 0, layer: entry.pattern[0].layer, fields: {} }, entry.positions);
			else placements.add(entry.pattern[entry.index], entry.positions);
		}
		for (const packet of placements.packets())
			this.components.room.send(packet, RoomPacketPriority.BACKGROUND);
		this.active = this.active.filter((i) => i.index >= 0);
		if (!this.active.length) {
			clearTimeout(this.interval);
			this.interval = undefined;
		}
	}
}
