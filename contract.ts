// The Tailscale kind (`drewpayment.tailscale.access`), one seeded in Pi: whether `tailscale serve` forwards this Pi to
// the tailnet, and the switch. Everyone at Viewer reads it; only a person who is Admin of Pi turns it. Data only: every
// facet imports it.
import { bool, lit, method, obj, type Static, str, union, viewer } from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { tailscalePlugin } from "./plugin.ts";

/** The HTTPS port on the tailnet: not 443, which other things on the machine often serve on already. */
export const SERVE_PORT = 8443;

/** Where a phone's Home Screen app starts (`app-page.ts`). */
export const APP_PATH = "/x/drewpayment.tailscale/app";

/** What Tailscale says now. `host` is this Pi's name on the tailnet, with the port. */
export const Status = union([
	/** Not asked yet, or Pi doesn't listen yet. */
	obj({ kind: lit("checking") }),
	obj({ kind: lit("off"), host: str() }),
	obj({ kind: lit("on"), host: str() }),
	/** The port serves something else, or is open to the internet (Funnel): never touched. */
	obj({ kind: lit("busy"), host: str() }),
	obj({ kind: lit("missing") }),
	obj({ kind: lit("stopped") }),
	/** The tailnet has HTTPS certificates off. */
	obj({ kind: lit("noHttps") }),
	obj({ kind: lit("failed"), detail: str() }),
]);

export type Status = Static<typeof Status>;

/** The switch's argument. */
export const Turn = obj({ on: bool() });

export const TailscaleKind = tailscalePlugin.thing("access", {
	version: 1,
	seed: { name: "Tailscale", input: {} },
	input: obj({}),
	state: { status: Status },
	methods: {
		/** Turns the forward on or off; answers what Tailscale says after. */
		setOn: method(Turn, Status),
	},
	ticks: {
		read: { label: messages.message("tickRead"), gives: ["status"], atLeast: viewer },
		// No rung: Admin's. People only: an agent never opens the Pi to the tailnet.
		edit: { label: messages.message("tickEdit"), for: "people", gives: ["read", "setOn"] },
	},
});
