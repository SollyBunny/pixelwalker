import { type Chat } from "./components/chat.js";

const PREFIX = "!";

type Command = {
	name: string;
	help: string;
	callback: (_: { id: number; direct: boolean; args: string }) => void;
};

export class Commands {
	private chat: Chat;
	commands: Map<string, Command> = new Map();
	constructor(chat: Chat) {
		this.chat = chat;
		this.add({
			name: "help",
			help: "Show list of commands or info about a singular command",
			callback: ({ id, direct, args }) => {
				let help: string;
				if (args) {
					args = args.toLowerCase();
					const command = this.commands.get(args);
					if (command) {
						help = `${PREFIX}${command.name}: ${command.help}`;
					} else {
						help = `Could not find command ${PREFIX}${args}`;
					}
				} else {
					help =
						"Commands: " +
						Array.from(this.commands.values())
							.map(({ name }) => `${PREFIX}${name}`)
							.join(", ");
				}
				this.chat.send(help, direct ? id : undefined);
			},
		});
		this.chat.on("chat", ({ id, direct, message }) => {
			message = message.trim();
			if (!message.startsWith(PREFIX)) return;
			message = message.slice(PREFIX.length);
			let name: string, args: string;
			const spaceIndex = message.indexOf(" ");
			if (spaceIndex > 0) {
				name = message.slice(0, message.indexOf(" ")).trim();
				args = message.slice(message.indexOf(" ") + 1).trim();
			} else {
				name = message;
				args = "";
			}
			message = message.toLowerCase();
			const command = this.commands.get(name);
			if (!command) {
				if (name.length > 2 && /^[a-z]+$/.test(name))
					this.chat.send(
						`No such command ${PREFIX}${name}, use ${PREFIX}help`,
						direct ? id : undefined,
					);
				return;
			}
			command.callback({ id, direct, args });
		});
	}
	add(command: Command) {
		if (this.commands.has(command.name))
			throw new Error(`Command with name ${command.name} already present`);
		this.commands.set(command.name, command);
	}
}
