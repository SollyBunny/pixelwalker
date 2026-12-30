import { type SystemMessagePacket } from "../data/world.js";
import { type Room } from "../room.js";
import { createNanoEvents, type Emitter } from "nanoevents";

interface Events {
    "chat": (_: { id: number, message: string, direct: boolean }) => void,
    "system": (_: SystemMessagePacket) => void
};

export class Chat implements Emitter<Events> {
	private emitter = createNanoEvents<Events>();
	on = this.emitter.on;
	emit = this.emitter.emit;
    events = this.emitter.events;

    private room: Room;
    constructor(room: Room, listeners: boolean = true) {
        this.room = room;
        if (listeners) {
            this.room.on("packet", (packet) => {
                if (packet.$case === "playerChatPacket") {
                    const data = packet.playerChatPacket;
                    if (!data.playerId) {
                        console.warn(`playerChatPacket with no playerId: ${data.message}`);
                        return;
                    }
                    this.emit("chat", { id: data.playerId, message: data.message, direct: false });
                } else if (packet.$case === "playerDirectMessagePacket") {
                    const data = packet.playerDirectMessagePacket
                    this.emit("chat", { id: data.fromPlayerId, message: data.message, direct: true });
                } else if (packet.$case === "systemMessagePacket") {
                    this.emit("system", packet.systemMessagePacket);
                }
            })
        }
    }

    private packet(message: string) {
        this.room.send({ $case: "playerChatPacket", playerChatPacket: { message } });
    }

    /**
     * Send a chat message
     * @param message
     * @direct Whether to use /dm #id, note this decreases the per line limit
     * @param split If the message is over 150 chars long split it into multiple messages
     * @todo Currently breaks words when splitting
     */
    send(message: string, direct: number | undefined = undefined, split = true) {
        for (let line of message.split("\n")) {
            line = line.trim();
            if (split) {
                while (line.length) {
                    if (direct !== undefined)
                        line = `/dm #${direct} ${line}`;
                    else if (line.startsWith("/"))
                        line = "&#47;" + line.slice(1);
                    const part = line.slice(0, 150);
                    line = line.slice(150);
                    this.packet(part);
                }
            } else {
                if (direct !== undefined)
                    message = `/dm #${direct} ${message}`;
                else if (message.startsWith("/"))
                    message = "&#47;" + message.slice(1);
                this.packet(message);
            }
        }
    }
}
