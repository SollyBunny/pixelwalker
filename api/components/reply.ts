import { type Chat } from "./chat.js";
import { type Players } from "./players.js";

export type Reply = (id: number, direct: boolean, message: string) => void;

interface ReplyComponents {
	chat: Chat;
	players: Players;
}

export function ReplyConstructor(components: ReplyComponents) {
	return (id: number, direct: boolean, message: string) => {
		if (direct) {
			components.chat.send(message, id);
		} else {
			const name = components.players.get(id)?.username;
			components.chat.send((name ? `${name}: ` : "") + message);
		}
	};
}
