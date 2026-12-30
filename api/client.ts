import { PROTO_VERSION } from "./data/data.js";
import { URL_SERVER_API } from "./endpoints.js";
import PocketBase from "pocketbase";

export class Client {
	pocketbase: PocketBase;
	id: string;
	token: string;
	private constructor(pocketbase: PocketBase, id: string, token: string) {
		this.pocketbase = pocketbase;
		this.id = id;
		this.token = token;
	}
	static async authWithCreds(identity: string, password: string) {
		if (!identity) throw new Error("Identity cannot be empty");
		if (!password) throw new Error("Password cannot be empty");
		const pocketbase = new PocketBase(URL_SERVER_API);
		const {
			token,
			record: { id },
		} = await pocketbase.collection("users").authWithPassword(identity, password);
		return new Client(pocketbase, id, token);
	}
	static async authWithToken(token: string) {
		if (!token) throw new Error("Token cannot be empty");
		const pocketbase = new PocketBase(URL_SERVER_API);
		pocketbase.authStore.save(token);
		const {
			record: { id },
		} = await pocketbase.collection("users").authRefresh();
		return new Client(pocketbase, id, token);
	}
	async roomToken(roomId: string) {
		return (
			await this.pocketbase.send(`/api/joinkey/${roomId}`, {
				method: "POST",
				body: {
					protoVersion: PROTO_VERSION,
				},
			})
		).token;
	}
}
