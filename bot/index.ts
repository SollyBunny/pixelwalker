#!/usr/bin/env -S npx tsx

import { connectEnv } from "../api/bot.js";
import { Chat } from "../api/components/chat.js";
import { Commands } from "../api/components/commands.js";

const { client, room } = await connectEnv();
const chat = new Chat(room);
chat.send("Hello world");

chat.on("chat", ({ id, message, direct }) => {
	console.log(`Chat ${id}${direct ? " (dm)" : ""}: ${message}`);
});

room.on("error", console.error);
room.on("close", console.error);

const commands = new Commands(chat);

commands.add({
	name: "echo",
	help: "Echo back exactly what you said",
	callback: ({ id, direct, args }) => {
		chat.send(args, direct ? id : undefined);
	},
});
