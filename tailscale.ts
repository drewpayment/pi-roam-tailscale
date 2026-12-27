// The Tailscale CLI: what it says about this Pi's forward (`readStatus`) and the forward turned on and off (`turn`).
// Tailscale keeps the forward itself (`serve --bg`), across restarts of it and of Pi; nothing is stored here.
import { execFile } from "node:child_process";
import { SERVE_PORT, type Status } from "./contract.ts";

/** Runs the CLI with `args`; answers its standard output, or rejects with a `CliError`. */
export type Cli = (args: readonly string[]) => Promise<string>;

/** Why a run failed: no CLI on the machine, or what it said. */
export class CliError extends Error {
	readonly missing: boolean;
	constructor(message: string, missing = false) {
		super(message);
		this.missing = missing;
	}
}

/** Where the CLI is: Pi started from the Dock has no shell's PATH. */
const PLACES = [
	"/usr/local/bin/tailscale",
	"/opt/homebrew/bin/tailscale",
	"/usr/bin/tailscale",
	"/Applications/Tailscale.app/Contents/MacOS/Tailscale",
	"tailscale",
];

/** The CLI of this machine. */
export const systemCli: Cli = async (args) => {
	for (const file of PLACES) {
		const out = await run(file, args);
		if (out !== undefined) return out;
	}
	throw new CliError("tailscale not found", true);
};

/** One run of `file`; `undefined` when there is none. The macOS app's binary is the CLI only with TAILSCALE_BE_CLI. */
function run(file: string, args: readonly string[]): Promise<string | undefined> {
	return new Promise((resolve, reject) => {
		const child = execFile(
			file,
			[...args],
			{ timeout: 15_000, maxBuffer: 16 * 1024 * 1024, env: { ...process.env, TAILSCALE_BE_CLI: "1" } },
			(error, stdout, stderr) => {
				if (error === null) resolve(stdout);
				else if (error.code === "ENOENT") resolve(undefined);
				else {
					const said = (stderr.trim() || stdout.trim()).slice(0, 500);
					reject(new CliError(said || (error.killed ? "it took too long" : "it stopped without a reason")));
				}
			},
		);
		child.stdin?.end();
	});
}

/** The parts read of `tailscale status --json`. */
type NodeStatus = {
	readonly BackendState?: string;
	readonly Self?: { readonly DNSName?: string };
	readonly CertDomains?: readonly string[] | null;
};

/** The parts read of `tailscale serve status --json`; a serve running in a terminal is under `Foreground`. */
type ServeConfig = {
	readonly TCP?: Readonly<Record<string, unknown>>;
	readonly Web?: Readonly<
		Record<string, { readonly Handlers?: Readonly<Record<string, { readonly Proxy?: string }>> }>
	>;
	readonly AllowFunnel?: Readonly<Record<string, boolean>>;
	readonly Foreground?: Readonly<Record<string, ServeConfig>> | null;
};

/** What Tailscale says about a forward to Pi on `port`; never rejects. */
export async function readStatus(cli: Cli, port: number): Promise<Status> {
	try {
		const node = JSON.parse(await cli(["status", "--json"])) as NodeStatus;
		const name = node.Self?.DNSName?.replace(/\.$/, "").toLowerCase();
		if (node.BackendState !== "Running" || !name) return { kind: "stopped" };
		if (!node.CertDomains?.length) return { kind: "noHttps" };
		const serve = (JSON.parse(await cli(["serve", "status", "--json"])) ?? {}) as ServeConfig;
		return { kind: forwardOf(serve, `${name}:${SERVE_PORT}`, port), host: `${name}:${SERVE_PORT}` };
	} catch (error) {
		if (error instanceof CliError && error.missing) return { kind: "missing" };
		return { kind: "failed", detail: error instanceof Error ? error.message : String(error) };
	}
}

/** `on` only when all the port does is forward to Pi, for the tailnet alone. */
function forwardOf(serve: ServeConfig, host: string, port: number): "on" | "off" | "busy" {
	const held = (config: ServeConfig) => config.TCP?.[SERVE_PORT] !== undefined || config.Web?.[host] !== undefined;
	if (Object.values(serve.Foreground ?? {}).some(held)) return "busy";
	if (!held(serve)) return "off";
	const handlers = Object.entries(serve.Web?.[host]?.Handlers ?? {});
	const ours = handlers.length === 1 && handlers[0]?.[0] === "/" && handlers[0][1].Proxy === target(port);
	return ours && serve.AllowFunnel?.[host] !== true ? "on" : "busy";
}

/** Turns the forward on or off unless it is so already; answers the status after. A port used otherwise is left alone. */
export async function turn(cli: Cli, port: number, on: boolean): Promise<Status> {
	const now = await readStatus(cli, port);
	if (now.kind !== (on ? "off" : "on")) return now;
	const serve = ["serve", "--yes", `--https=${SERVE_PORT}`];
	try {
		await cli(on ? [...serve, "--bg", target(port)] : [...serve, "off"]);
	} catch (error) {
		return { kind: "failed", detail: error instanceof Error ? error.message : String(error) };
	}
	return readStatus(cli, port);
}

/** Pi's own address, as Tailscale forwards to it. */
function target(port: number): string {
	return `http://127.0.0.1:${port}`;
}
