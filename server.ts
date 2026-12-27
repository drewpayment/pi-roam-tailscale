// The Tailscale switch on the server. One object for the plugin's life asks Tailscale every `POLL_MS` (the forward can
// be changed in a terminal too) and, while it is on, has Pi answer at its Tailscale host name and open its links there.
import {
	contribute,
	defineFacet,
	type FacetHost,
	method,
	type PiRoamPrincipal,
	sleep,
} from "@earendil-works/pi-roam/v1";
import { Http, PublicAddresses, ServerRuntime, thingServer } from "@earendil-works/pi-roam/v1/server";
import { APP_ROUTES } from "./app-page.ts";
import { Status, TailscaleKind, Turn } from "./contract.ts";
import { tailscalePlugin } from "./plugin.ts";
import { type Cli, readStatus, systemCli, turn } from "./tailscale.ts";

const POLL_MS = 30_000;
/** While Pi doesn't listen yet: at a start. */
const START_MS = 500;

const Forward = tailscalePlugin.local("forward", {
	version: 1,
	params: {},
	members: { status: Status, setOn: method(Turn, Status) },
});

export default defineFacet((host) => {
	serveForward(host, systemCli);
	thingServer(host, TailscaleKind, {
		implement: ({ self }) => {
			const forward = self.get(Forward, {});
			return { status: () => forward.status, setOn: (args, ctx) => forward.setOn(args, ctx) };
		},
	});
	contribute(host, tailscalePlugin.id("app"), (self) => {
		self.contribute(Http, { routes: APP_ROUTES });
	});
	contribute(host, tailscalePlugin.id("admission"), (self) => {
		const { status } = self.get(Forward, {});
		self.contribute(
			Http,
			self.derive([status], ([now]) => ({ hosts: now.kind === "on" ? [now.host] : [] })),
		);
		self.contribute(
			PublicAddresses,
			self.derive([status], ([now]) => (now.kind === "on" ? { kind: "host", origin: `https://${now.host}` } : null)),
		);
	});
});

function serveForward(host: FacetHost<PiRoamPrincipal>, cli: Cli): void {
	host.serve(Forward, (_params, self) => {
		const runtime = self.registry(ServerRuntime);
		const status = self.writable<Status>({ kind: "checking" });
		const port = () => runtime.value.listening()?.port;
		// One at a time, so a read begun before a turn never overwrites what the turn found.
		let last: Promise<unknown> = Promise.resolve();
		const next = (ask: (port: number) => Promise<Status>): Promise<Status> => {
			const answer = last.then(async () => {
				const at = port();
				const now: Status = at === undefined ? { kind: "checking" } : await ask(at);
				if (JSON.stringify(now) !== JSON.stringify(status.value)) status.set(now);
				return now;
			});
			last = answer.catch(() => {});
			return answer;
		};
		self.onLive(async (ctx) => {
			while (!ctx.abortSignal?.aborted) {
				await next((at) => readStatus(cli, at));
				await sleep(port() === undefined ? START_MS : POLL_MS, ctx).catch(() => {});
			}
		});
		return {
			status: self.derive([status], ([now]) => now),
			setOn: ({ on }) => next((at) => turn(cli, at, on)),
		};
	});
}
