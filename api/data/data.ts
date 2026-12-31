import { URL_SERVER_GAME } from "../endpoints.js";
import { type PaletteData, type BlockData, type BlockDatum, type PaletteDatum } from "./types.js";
import fs from "node:fs/promises";
import path from "node:path";

const pathAbs = (...args: string[]) => path.resolve(import.meta.dirname, ...args);

let oldVersion: string | undefined;
try {
	oldVersion = await fs.readFile(pathAbs("version.txt"), "utf-8");
} catch (e) {
	console.warn(e);
}

let newVersion: string;
{
	const res = await fetch(`${URL_SERVER_GAME}/version`);
	const { protoVersion } = await res.json();
	newVersion = protoVersion;
}

if (newVersion !== oldVersion) {
	console.warn(`Proto version mismatch. ours: ${oldVersion}, theirs: ${newVersion}`);
	console.warn(`Run npm run update`);
}

export const PROTO_VERSION = newVersion;

export const BLOCK_DATA: BlockData = new Map(
	JSON.parse(await fs.readFile(pathAbs("./blockdata.json"), "utf-8")) as [number, BlockDatum][],
);

export const PALETTE_DATA: PaletteData = new Map(
	JSON.parse(await fs.readFile(pathAbs("./palettedata.json"), "utf-8")) as [
		string,
		PaletteDatum[],
	][],
);
