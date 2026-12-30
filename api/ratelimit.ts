// https://github.com/MartenM/PixelPilot/blob/main/src/PixelPilot.Core/Client/Messages/Queue/TokenBucketPacketOutQueue.cs

export class TokenRateLimit {
	tokens: number;
	private tokensMax: number;
	private replenishTokens: number;
	private replenishIntervalMillis: number;
	private replenishInterval: NodeJS.Timeout | undefined = undefined;
	private replenishCallback: () => void;

	private constructor(params: {
		tokensMax: number;
		replenishTokens: number;
		replenishIntervalMillis: number;
		replenishCallback: () => void;
	}) {
		if (params.replenishTokens > params.tokensMax) {
			throw new Error("tokensMax must be equal to or greater than replenishTokens");
		}
		this.tokens = params.tokensMax;
		this.tokensMax = params.tokensMax;
		this.replenishTokens = params.replenishTokens;
		this.replenishIntervalMillis = params.replenishIntervalMillis;
		this.replenishCallback = params.replenishCallback;
	}

	static chat(owner: boolean, replenishCallback: () => void) {
		return new TokenRateLimit({
			tokensMax: 1,
			replenishTokens: 1,
			replenishIntervalMillis: owner ? 67 : 200,
			replenishCallback,
		});
	}

	static total(owner: boolean, replenishCallback: () => void) {
		return new TokenRateLimit({
			tokensMax: 50,
			replenishTokens: 20,
			replenishIntervalMillis: owner ? 80 : 200,
			replenishCallback,
		});
	}

	private replenish() {
		this.tokens = Math.min(this.tokensMax, this.tokens + this.replenishTokens);
		if (this.tokens >= this.tokensMax) {
			clearInterval(this.replenishInterval);
			this.replenishInterval = undefined;
		}
		this.replenishCallback();
	}

	/**
	 * @param tokens Number of tokens to consume
	 * @param background Whether to limit usage to maintain buffer
	 * @returns Tokens used up, in the range [0, tokens]
	 */
	use(tokens: number, background: boolean): number {
		tokens = Math.max(0, tokens);

		const buffer = background ? this.tokensMax - this.replenishTokens : 0;

		const available = Math.max(0, this.tokens - buffer);
		const used = Math.min(tokens, available);

		this.tokens -= used;

		if (used > 0 && this.replenishInterval === undefined) {
			this.replenishInterval = setInterval(
				() => this.replenish(),
				this.replenishIntervalMillis,
			);
		}

		return used;
	}
}
