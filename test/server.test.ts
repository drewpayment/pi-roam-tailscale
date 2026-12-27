// The forward against a stand-in CLI: what each answer of Tailscale means, and what a turn runs. No test touches the
// machine's own Tailscale.
import assert from "node:assert/strict";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { kindServer } from "@earendil-works/pi-roam/v1/testing";
import { TailscaleKind } from "../contract.ts";
import { tailscalePlugin } from "../plugin.ts";
import server from "../server.ts";
import { type Cli, CliError, readStatus, turn } from "../tailscale.ts";

const HOST = "mac.tail1.ts.net:8443";
const NODE = { BackendState: "Running", Self: { DNSName: "mac.tail1.ts.net." }, CertDomains: ["mac.tail1.ts.net"] };
const OTHER = { TCP: { 443: { HTTPS: true } }, Web: { "mac.tail1.ts.net:443": { Handlers: { "/": { Proxy: "x" } } } } };
const to = (proxy: string) => ({
	TCP: { ...OTHER.TCP, 8443: { HTTPS: true } },
	Web: { ...OTHER.Web, [HOST]: { Handlers: { "/": { Proxy: proxy } } } },
});
const PI = to("http://127.0.0.1:8799");

/** A Tailscale with `serve` as its configuration; a turn changes it. */
function fake(serve: object | null, node: object = NODE) {
	const ran: string[] = [];
	let now = serve;
	const cli: Cli = async (args) => {
		if (args[0] === "status") return JSON.stringify(node);
		if (args[1] === "status") return JSON.stringify(now);
		ran.push(args.join(" "));
		now = args.at(-1) === "off" ? OTHER : PI;
		return "";
	};
	return { cli, ran };
}

it("turns on and off, leaving the other port alone", async () => {
	const { cli, ran } = fake(OTHER);
	assert.deepEqual(await readStatus(cli, 8799), { kind: "off", host: HOST });
	assert.deepEqual(await turn(cli, 8799, true), { kind: "on", host: HOST });
	assert.deepEqual(await turn(cli, 8799, true), { kind: "on", host: HOST });
	assert.deepEqual(await turn(cli, 8799, false), { kind: "off", host: HOST });
	assert.deepEqual(ran, ["serve --yes --https=8443 --bg http://127.0.0.1:8799", "serve --yes --https=8443 off"]);
});

it("reads an empty configuration as off", async () => {
	for (const serve of [{}, null]) assert.equal((await readStatus(fake(serve).cli, 8799)).kind, "off");
});

it("never touches a port that serves something else, or the internet", async () => {
	const funnel = { ...PI, AllowFunnel: { [HOST]: true } };
	const terminal = { Foreground: { a: PI } };
	const paths = { ...PI, Web: { [HOST]: { Handlers: { "/": { Proxy: "http://127.0.0.1:8799" }, "/x": {} } } } };
	for (const serve of [to("http://127.0.0.1:3000"), { TCP: { 8443: {} } }, funnel, terminal, paths])
		for (const on of [true, false]) {
			const { cli, ran } = fake(serve);
			assert.equal((await turn(cli, 8799, on)).kind, "busy");
			assert.deepEqual(ran, []);
		}
});

it("says why it can't", async () => {
	assert.equal((await readStatus(fake({}, { ...NODE, BackendState: "Stopped" }).cli, 1)).kind, "stopped");
	assert.equal((await readStatus(fake({}, { ...NODE, CertDomains: null }).cli, 1)).kind, "noHttps");
	const failing =
		(error: Error): Cli =>
		() =>
			Promise.reject(error);
	assert.equal((await readStatus(failing(new CliError("", true)), 1)).kind, "missing");
	assert.deepEqual(await readStatus(failing(new CliError("no")), 1), { kind: "failed", detail: "no" });
});

it("lets only an Admin turn it", async () => {
	const k = await kindServer(
		{ name: tailscalePlugin.name, root: fileURLToPath(new URL("../", import.meta.url)), server },
		TailscaleKind,
		context,
	);
	try {
		const thing = await k.thingIn(k.pi);
		for (const [role, may] of [
			["viewer", false],
			["editor", false],
			["admin", true],
		] as const) {
			const person = await k.person(role);
			await k.role(k.pi, thing, { kind: "person", person: person.person }, role);
			await k.holding(person, k.pi, thing, async (ref) => {
				assert.notEqual(ref.status, undefined);
				assert.equal(ref.setOn !== undefined, may, role);
			});
		}
	} finally {
		await k.close();
	}
});
