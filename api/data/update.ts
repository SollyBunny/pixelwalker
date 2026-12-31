import { URL_SERVER_GAME } from "../endpoints.js";
import { type PaletteDatum, type BlockDatum } from "./types.js";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import * as v from "valibot";

const pathAbs = (...args: string[]) => path.resolve(import.meta.dirname, ...args);

async function generateProto() {
	const res = await fetch(
		"https://raw.githubusercontent.com/PixelWalkerGame/Protocol/refs/heads/main/world.proto",
	);
	await fs.writeFile(pathAbs("world.proto"), await res.bytes());

	await new Promise((resolve, reject) => {
		const child = spawn(
			"protoc",
			[
				`--plugin=protoc-gen-ts_proto=${pathAbs("..", "..", "node_modules", ".bin", "protoc-gen-ts_proto")}`,
				`--ts_proto_out=${pathAbs()}`,
				"--ts_proto_opt=oneof=unions",
				"--ts_proto_opt=globalThisPolyfill=true",
				"--ts_proto_opt=initializeFieldsAsUndefined=false",
				"-I",
				pathAbs(),
				pathAbs("world.proto"),
			],
			{
				cwd: pathAbs(),
				stdio: "inherit",
			},
		);

		child.once("error", reject);

		child.once("close", (code) => {
			if (code !== 0) {
				reject(new Error(`protoc exited with code ${code}`));
			} else {
				resolve(undefined);
			}
		});
	});
}

async function fetchBlockData() {
	const Uint32Schema = v.pipe(
		v.number(),
		v.safeInteger(),
		v.minValue(0),
		v.maxValue(2 ** 32 - 1),
	);
	const Int32Schema = v.pipe(
		v.number(),
		v.safeInteger(),
		v.minValue(-(2 ** 31)),
		v.maxValue(2 ** 31 - 1),
	);
	const BlockDataSourceSchema = v.array(
		v.object({
			Id: v.pipe(v.number(), v.safeInteger()),
			PaletteId: v.pipe(v.string(), v.regex(/^[a-z0-9_]+$/)),
			Layer: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(3)),
			Fields: v.array(
				v.intersect([
					v.object({
						Name: v.pipe(v.string(), v.regex(/^[a-z0-9_]+$/)),
						Description: v.string(),
						Required: v.boolean(),
					}),
					v.union([
						v.pipe(
							v.object({
								Type: v.literal("UInt32"),
								DefaultValue: Uint32Schema,
								MinValue: Uint32Schema,
								MaxValue: Uint32Schema,
							}),
							v.check(
								(value) => value.MaxValue >= value.MinValue,
								"MaxValue must be >= MinValue",
							),
							v.check(
								(value) =>
									value.DefaultValue >= value.MinValue &&
									value.DefaultValue <= value.MaxValue,
								"DefaultValue must be >= MinValue and <= MaxValue",
							),
						),
						v.pipe(
							v.object({
								Type: v.literal("Int32"),
								DefaultValue: Int32Schema,
								MinValue: Int32Schema,
								MaxValue: Int32Schema,
							}),
							v.check(
								(value) => value.MaxValue >= value.MinValue,
								"MaxValue must be >= MinValue",
							),
							v.check(
								(value) =>
									value.DefaultValue >= value.MinValue &&
									value.DefaultValue <= value.MaxValue,
								"DefaultValue must be >= MinValue and <= MaxValue",
							),
						),
						v.object({
							Type: v.literal("Boolean"),
							DefaultValue: v.boolean(),
						}),
						v.object({
							Type: v.literal("String"),
							// .NET regexes, don't use these
							Pattern: v.string(),
						}),
						v.pipe(
							v.object({
								Type: v.picklist(["DrumNote[]", "PianoNote[]", "GuitarNote[]"]),
								MinLength: v.pipe(v.number(), v.safeInteger()),
								MaxLength: v.pipe(v.number(), v.safeInteger()),
							}),
							v.check(
								(value) => value.MaxLength >= value.MinLength,
								"MaxLength must be >= MinLength",
							),
						),
					]),
				]),
			),
			LegacyMorphs: v.record(
				v.pipe(
					v.string(),
					v.check((key) => Number.isSafeInteger(Number(key))),
				),
				v.nullable(v.array(v.pipe(v.number(), v.safeInteger(), v.minValue(0)))),
			),
			// ARGB
			MinimapColor: v.optional(
				v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(2 ** 32 - 1)),
			),
		}),
	);

	const res = await fetch(`${URL_SERVER_GAME}/listblocks`);
	const blockDataSource = v.parse(BlockDataSourceSchema, await res.json());

	type FieldSource = (typeof blockDataSource)[number]["Fields"][number];
	type Field = BlockDatum["fields"][number];

	function mapField(field: FieldSource): [string, Field] {
		const base = {
			description: field.Description,
			required: field.Required,
		};

		switch (field.Type) {
			case "UInt32":
			case "Int32":
				return [
					field.Name,
					{
						...base,
						type: field.Type.toLowerCase() as "uint32" | "int32",
						default: field.DefaultValue,
						min: field.MinValue,
						max: field.MaxValue,
					},
				];

			case "Boolean":
				return [
					field.Name,
					{
						...base,
						type: "boolean",
						default: field.DefaultValue,
					},
				];

			case "String":
				return [
					field.Name,
					{
						...base,
						type: "string",
						pattern: field.Pattern,
					},
				];

			case "DrumNote[]":
			case "PianoNote[]":
			case "GuitarNote[]":
				return [
					field.Name,
					{
						...base,
						type: field.Type.toLowerCase() as
							"drumnote[]" | "pianonote[]" | "guitarnote[]",
						min: field.MinLength,
						max: field.MaxLength,
					},
				];
		}
	}

	const blockData: [number, BlockDatum][] = [];
	const paletteData = new Map<string, PaletteDatum[]>();
	for (const blockSource of blockDataSource) {
		const id = blockSource.Id;
		const block = {
			palette: blockSource.PaletteId,
			layer: blockSource.Layer,
			fields: Object.fromEntries(blockSource.Fields.map(mapField)),
		};
		blockData.push([id, block]);
		const palette = paletteData.get(block.palette);
		if (palette) palette.push({ blockId: id, layer: block.layer });
		else paletteData.set(block.palette, [{ blockId: id, layer: block.layer }]);
	}
	await fs.writeFile(pathAbs("blockdata.json"), JSON.stringify(blockData));
	await fs.writeFile(
		pathAbs("palettedata.json"),
		JSON.stringify(Array.from(paletteData.entries())),
	);
}

async function updateVersion() {
	const res = await fetch(`${URL_SERVER_GAME}/version`);
	const { protoVersion } = await res.json();
	await fs.writeFile(pathAbs("version.txt"), protoVersion);
}

await fetchBlockData();
await generateProto();
await updateVersion();
