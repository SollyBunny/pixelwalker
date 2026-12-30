#!/usr/bin/env -S npx tsx

import { connectEnv } from "../api/bot.js";

const { client, room } = await connectEnv();

console.log(client, room);
