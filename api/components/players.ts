import { PlayerRights, PlayerWorldState, type PlayerProperties } from "../data/world.js";
import { type Room } from "../room.js";
import { createNanoEvents, type Emitter } from "nanoevents";

interface Events {
	join: (_: PlayerProperties) => void;
	leave: (_: PlayerProperties) => void;
}

export class Players implements Emitter<Events> {
	private emitter = createNanoEvents<Events>();
	on = this.emitter.on;
	emit = this.emitter.emit;
	events = this.emitter.events;

	private room: Room;
	private players: Map<number, PlayerProperties> = new Map();
	private static UUIDCounter = 0;
	constructor(room: Room) {
		this.room = room;
		this.room.on("packet", (packet) => {
			if (packet.$case === "playerJoinedPacket") {
				const player = packet.playerJoinedPacket.properties;
				if (!player) return;
				this.players.set(player.playerId, player);
				this.emit("join", player);
			} else if (packet.$case === "playerLeftPacket") {
				const data = packet.playerLeftPacket;
				const player = this.players.get(data.playerId);
				if (!player) return;
				this.players.delete(player.playerId);
				this.emit("leave", player);
			}
		});
	}
	// Get player properties, treat returned object as ephermal: do not keep it
	get(id: number): Readonly<PlayerProperties> | undefined {
		return this.players.get(id);
	}
}
