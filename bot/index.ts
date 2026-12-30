#!/usr/bin/env -S npx tsx

import { connectEnv } from "../api/bot.js";
import { Chat } from "../api/components/chat.js";

const { client, room } = await connectEnv();
const chat = new Chat(room);
chat.send("Hello world");
