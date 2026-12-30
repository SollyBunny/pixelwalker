import { WorldPacket } from "./data/world.js";
import { URL_SERVER_SOCKET_GAME } from "./endpoints.js";
import { TokenRateLimit } from "./ratelimit.js";
import Denque from "denque";
import WebSocket from "isomorphic-ws";
import mitt, { Handler, type Emitter } from "mitt";
import exitHook from 'exit-hook';

export type RoomPacket = Exclude<WorldPacket["packet"], undefined>;

type Events = {
	error: Error;
	open: undefined;
	close: string;
	packet: RoomPacket;
};

export enum RoomPacketPriority {
	// Send as soon as possible, this is for interactive behavior
	INTERACTIVE,
	// Use for most things
	DEFAULT,
	// Used for large tasks
	BACKGROUND,
}

export class Room implements Emitter<Events> {
	private emitter = mitt<Events>();
	on = this.emitter.on;
	off = this.emitter.off;
	emit = this.emitter.emit;
	all = this.emitter.all;

	roomToken: string;
	ws: WebSocket;

	private constructor(roomToken: string) {
		this.roomToken = roomToken;
		this.ws = new WebSocket(`${URL_SERVER_SOCKET_GAME}/ws?joinKey=${roomToken}`);
        this.ws.binaryType = "arraybuffer";

       	const ref = new WeakRef(this.ws);
    	exitHook(() => {
    		ref.deref()?.close();
    	});

		this.ws.addEventListener("message", (message) => {
			const buf = new Uint8Array(message.data as ArrayBuffer);
			const { packet } = WorldPacket.decode(buf);
			if (!packet) {
				this.emit("error", new Error("Server sent empty packet"));
				return;
			}
			this.emit("packet", packet);
		});
		this.ws.addEventListener("open", () => this.emit("open"));
		this.ws.addEventListener("close", (event) => {
			const reason = event.reason ? `: ${event.reason}` : "";
			const unclean = !event.wasClean ? " (unclean)" : "";
			this.emit("close", `WebSocket closed with code ${event.code}${reason}${unclean}`);
		});
		this.ws.addEventListener("error", (error) => {
			this.emit("error", new Error(error.message));
		});

		this.on("packet", (packet) => {
			if (packet.$case === "ping") {
				this.send({ $case: "ping", ping: {} });
			} else if (packet.$case === "playerInitPacket") {
				this.send({ $case: "playerInitReceived", playerInitReceived: {} });
			}
		});
	}

	static async connect(roomId: string) {
		let onPacket: Handler<RoomPacket> | undefined;
		let onError: Handler<Error> | undefined;
		let onClose: Handler<string> | undefined;

		const room = new Room(roomId);
		try {
			await new Promise<void>((resolve, reject) => {
                onPacket = (packet) => {
					if (packet.$case === "playerInitPacket") {
						resolve();
					}
				};
				onError = (error) => reject(error);
				onClose = (message) => reject(new Error(message));
				room.on("packet", onPacket);
				room.on("error", onError);
				room.on("close", onClose);
			});
		} finally {
			room.off("packet", onPacket);
			room.off("error", onError);
			room.off("close", onClose);
		}
		return room;
	}

	private rateLimitTotal = TokenRateLimit.total(false, () => this.sendQueuesCheck());
	private rateLimitChat = TokenRateLimit.chat(false, () => this.sendQueuesCheck());
	private sendQueueInteractive = new Denque<RoomPacket>();
	private sendQueueChat = new Denque<RoomPacket>();
	private sendQueueDefault = new Denque<RoomPacket>();
	private sendQueueBackground = new Denque<RoomPacket>();
	private sendQueuesCheck() {
		const sendPacketsFromQueue = (queue: Denque<RoomPacket>, n: number) => {
			for (let i = 0; i < n; ++i) {
				let packet = queue.shift();
				if (!packet) break;
				this.ws.send(WorldPacket.encode({ packet }).finish());
			}
		};
		sendPacketsFromQueue(
			this.sendQueueInteractive,
			this.rateLimitTotal.use(this.sendQueueInteractive.size(), false),
		);
		if (!this.sendQueueChat.isEmpty()) {
			const avail = Math.min(this.rateLimitTotal.tokens, this.rateLimitChat.tokens);
			const wantedUse = Math.min(avail, this.sendQueueChat.size());
			const actualUse = Math.min(
				this.rateLimitTotal.use(wantedUse, false),
				this.rateLimitChat.use(wantedUse, false),
			);
			sendPacketsFromQueue(this.sendQueueChat, actualUse);
		}
		sendPacketsFromQueue(
			this.sendQueueDefault,
			this.rateLimitTotal.use(this.sendQueueDefault.size(), false),
		);
		sendPacketsFromQueue(
			this.sendQueueBackground,
			this.rateLimitTotal.use(this.sendQueueBackground.size(), true),
		);
	}
	send(packet: RoomPacket, priority = RoomPacketPriority.DEFAULT) {
		let queue: Denque<RoomPacket>;
		if (packet.$case === "playerDirectMessagePacket") {
			queue = this.sendQueueChat;
		} else {
			switch (priority) {
				case RoomPacketPriority.INTERACTIVE:
					queue = this.sendQueueInteractive;
					break;
				case RoomPacketPriority.DEFAULT:
					queue = this.sendQueueDefault;
					break;
				case RoomPacketPriority.BACKGROUND:
					queue = this.sendQueueDefault;
					break;
			}
		}
		queue.push(packet);
		this.sendQueuesCheck();
	}
}
