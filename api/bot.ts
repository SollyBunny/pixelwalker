import { Client } from "./client.js";
import { Room } from "./room.js";
import "dotenv/config";

export async function connectToken(token: string, roomId: string) {
	const client = await Client.authWithToken(token);
	const room = await Room.connect(await client.roomToken(roomId));
	return { client, room };
}

export async function connectCreds(email: string, password: string, roomId: string) {
	const client = await Client.authWithCreds(email, password);
	const room = await Room.connect(await client.roomToken(roomId));
	return { client, room };
}

export async function connectEnv(roomId?: string) {
	function oneOf(...envs: string[]): string | undefined {
		let out: { env: string; value: string } | undefined;
		for (const env of envs) {
			const value = process.env[env];
			if (value) {
				if (out) {
					throw new Error(`Duplicate env ${env} and ${out.env}`);
				} else {
					out = { env, value };
				}
			}
		}
		return out?.value;
	}
	const token = process.env.TOKEN;
	const email = oneOf("EMAIL", "IDENTITY");
	const password = oneOf("PASS", "PASSWORD");
	let auth: { token: string } | { email: string; password: string } | undefined;
	if (token && !email && !password) auth = { token };
	if (!token && email && password) auth = { email, password };
	if (!auth) {
		console.error(`Create file .env with contents
    ROOM=r6c16af1d0ffff6
    TOKEN=69
or
    ROOM=r6c16af1d0ffff6
    EMAIL=pixelwalker@example.com
    PASS=password12345
Do not add both TOKEN and EMAIL/PASS credentials`);
		throw new Error("No auth");
	}
	roomId = oneOf("ROOM", "ROOM_ID") || roomId;
	if (!roomId) throw new Error("Pass roomId or add ROOM to env");
	if ("token" in auth) return connectToken(auth.token, roomId);
	else return connectCreds(auth.email, auth.password, roomId);
}
