// The sidebar's switch in a real page (reads this machine's Tailscale, turns nothing). Needs Chrome or Chromium.
import assert from "node:assert/strict";
import { it } from "node:test";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { RailSwitch } from "../rail.tsx";

it("shows nothing to someone who may not turn it", async () => {
	const page = await componentPage({ as: "editor" });
	page.render(<RailSwitch />);
	await page.loaded();
	assert.ok(page.screen.queryByRole("switch") === null);
});
