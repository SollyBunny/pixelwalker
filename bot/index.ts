#!/usr/bin/env -S npx tsx

import { connectEnv } from "../api/bot.js";
import { Chat } from "../api/components/chat.js";
import { Commands } from "../api/components/commands.js";
import { Players } from "../api/components/players.js";
import { ReplyConstructor } from "../api/components/reply.js";
import { LineBot } from "./linebot.js";

const { client, room } = await connectEnv();
const chat = new Chat(room);
const commands = new Commands(chat);
const players = new Players(room);
const reply = ReplyConstructor({ chat, players });

room.on("error", console.error);
room.on("close", console.error);

chat.send("Hello world");

chat.on("chat", ({ id, message, direct }) => {
	console.log(`Chat ${id}${direct ? " (dm)" : ""}: ${message}`);
});

commands.add({
	name: "echo",
	help: "Echo back exactly what you said",
	callback: ({ id, direct, args }) => reply(id, direct, args),
});

const components = { client, room, chat, commands, players, reply };

new LineBot(components);
