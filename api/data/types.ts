export type BlockDatum = {
	palette: string;
	layer: number;
	fields: Record<
		string,
		{
			description: string;
			required: boolean;
		} & (
			| {
					type: "uint32" | "int32";
					default: number;
					min: number;
					max: number;
			  }
			| {
					type: "boolean";
					default: boolean;
			  }
			| {
					type: "string";
					pattern: string;
			  }
			| {
					type: "drumnote[]" | "pianonote[]" | "guitarnote[]";
					max: number;
					min: number;
			  }
		)
	>;
};

export type BlockData = Map<number, BlockDatum>;

export type PaletteDatum = { blockId: number; layer: number };

export type PaletteData = Map<string, PaletteDatum[]>;

export type RoomTypes = string[];
