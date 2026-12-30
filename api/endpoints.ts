let endpoint = "pixelwalker.net";
if (process.env.PIXELWALKER_ENDPOINT?.toLowerCase() === "staging")
	endpoint = "pw-staging.rnc.priddle.nl";

/**
 * The API server link is the link to the [PocketBase](https://pocketbase.io/)-
 * based server. This part of the PixelWalker backend architecture manages
 * accounts, and persistant storage.
 */
export const URL_SERVER_API = `https://api.${endpoint}`;

/**
 * The Game server link is the link to the game server, which manages runtime
 * world connections.
 */
export const URL_SERVER_SOCKET_GAME = `wss://server.${endpoint}`;

/**
 * The Game server link is the link to the game server, which manages runtime
 * world connections.
 */
export const URL_SERVER_GAME = `https://server.${endpoint}`;
