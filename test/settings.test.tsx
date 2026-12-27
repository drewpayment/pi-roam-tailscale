// The Settings part in a real page. Its Pi asks this machine's own Tailscale (reads only), so the test holds whatever
// that answers. Needs Chrome or Chromium (`CHROMIUM_BIN`).
import { it } from "node:test";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { TailscaleKind } from "../contract.ts";

it("shows the switch", async () => {
	const page = await componentPage({ as: "admin" });
	// Without a view of its own, the thing opens at its Settings.
	page.show(await page.make(TailscaleKind));
	await page.screen.findByRole("switch", { name: /Forward over Tailscale/ });
});
