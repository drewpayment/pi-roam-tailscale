// The page a phone's Home Screen app starts at. iOS gives such an app its own storage, so Safari's sign-in isn't in it,
// and Pi's signed-out page takes no link: this page signs the app in from inside. Its address carries a one-time sign-in
// link's token (`?link=`), which it uses only as an installed app, never in the browser it is added from. Signed in, each
// start goes on to Pi. When the token is used up or expired and there is no sign-in, it asks for a new link.
import { SIGN_IN_STORAGE } from "@earendil-works/pi-roam/v1";
import type { HttpRouteOptions } from "@earendil-works/pi-roam/v1/server";
import { APP_PATH } from "./contract.ts";
import { messages } from "./messages.ts";

const MANIFEST_PATH = `${APP_PATH}/manifest`;
/** Answers 401 without a valid sign-in: how the page knows the app's own one still holds. */
const CHECK_PATH = `${APP_PATH}/signed-in`;
/** The sign-in plugin's device link, whose post answers a link's token with a sign-in, and its page's stylesheet. */
const SIGN_IN = "/_pi-roam/sign-in/";

/** The page's routes. The page and its manifest are public: they hold nothing but what their address says. */
export const APP_ROUTES: Readonly<Record<string, HttpRouteOptions>> = {
	[`GET ${APP_PATH}`]: {
		public: true,
		handler: async (request) => ({
			kind: "html",
			body: appPage(tokenOf(request.query), request.nonce),
			headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
		}),
	},
	[`GET ${MANIFEST_PATH}`]: {
		public: true,
		handler: async (request) => ({
			kind: "json",
			value: manifest(tokenOf(request.query)),
			headers: { "Cache-Control": "no-store" },
		}),
	},
	[`GET ${CHECK_PATH}`]: { handler: async () => ({ kind: "json", value: true }) },
};

/** The address's token when it looks like one (a trust boundary: anyone writes an address), else `""`. */
export function tokenOf(query: URLSearchParams): string {
	const token = query.get("link") ?? "";
	return /^[\w.-]{1,200}$/.test(token) ? token : "";
}

const withToken = (path: string, token: string) => (token === "" ? path : `${path}?link=${token}`);

/** Pi's own manifest, but starting at this page. */
function manifest(token: string) {
	return {
		name: "Pi Roam",
		short_name: "Pi Roam",
		id: APP_PATH,
		start_url: withToken(APP_PATH, token),
		scope: "/",
		display: "standalone",
		background_color: "#1b1b1b",
		theme_color: "#1b1b1b",
		icons: [
			{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
			{ src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
		],
	};
}

function appPage(token: string, nonce: string): string {
	const text = (key: "appAdd" | "appAddMore" | "appPaste" | "appLink" | "appSignIn" | "appOpening") =>
		messages(key).replaceAll("&", "&amp;").replaceAll("<", "&lt;");
	return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Pi Roam</title>
<link rel="manifest" href="${withToken(MANIFEST_PATH, token)}">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-title" content="Pi Roam">
<meta name="apple-mobile-web-app-capable" content="yes">
<link rel="stylesheet" href="/fonts/elanor/niphra-sans.css">
<link rel="stylesheet" href="/tokens.css">
<link rel="stylesheet" href="${SIGN_IN}link/link.css">
<main>
<div id="add" hidden><p>${text("appAdd")}</p><p class="hint">${text("appAddMore")}</p></div>
<p id="opening" hidden>${text("appOpening")}</p>
<form id="paste" hidden>
<label for="link">${text("appLink")}</label>
<input id="link" type="text" required autocomplete="off" autocapitalize="none" spellcheck="false">
<p class="hint" id="hint">${text("appPaste")}</p>
<button type="submit">${text("appSignIn")}</button>
</form>
</main>
<script nonce="${nonce}">
const show = (id) => { for (const each of ["add", "opening", "paste"]) document.getElementById(each).hidden = each !== id; };
const enter = () => location.replace("/");
const redeem = async (provider, token) => {
	const answer = await fetch("${SIGN_IN}" + provider + "/", { method: "POST",
		headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) }).catch(() => undefined);
	if (answer === undefined) return ${JSON.stringify(messages("appOffline"))};
	const given = answer.ok ? await answer.json().catch(() => undefined) : undefined;
	if (typeof given?.token !== "string") return ${JSON.stringify(messages("appRefused"))};
	localStorage.setItem(${JSON.stringify(SIGN_IN_STORAGE)}, given.token);
	enter();
};
const start = async () => {
	if (navigator.standalone !== true && !matchMedia("(display-mode: standalone)").matches) return show("add");
	show("opening");
	const kept = localStorage.getItem(${JSON.stringify(SIGN_IN_STORAGE)});
	if (kept !== null) {
		const check = await fetch("${CHECK_PATH}", { headers: { authorization: "Bearer " + kept } }).catch(() => undefined);
		// Only a refused sign-in asks for a new one: without an answer, Pi's own page says it is offline.
		if (check?.status !== 401) return enter();
	}
	const token = new URLSearchParams(location.search).get("link");
	if (token !== null && (await redeem("link", token)) === undefined) return;
	show("paste");
};
document.getElementById("paste").addEventListener("submit", async (event) => {
	event.preventDefault();
	const typed = document.getElementById("link").value.trim();
	// A sign-in link (or one pi-roam login prints), or this page's own address.
	const found = /\\/sign-in\\/(link|owner)\\/#([\\w.-]+)$/.exec(typed) ?? /[?&](link)=([\\w.-]+)$/.exec(typed);
	const button = event.target.querySelector("button");
	button.disabled = true;
	const problem = found === null ? ${JSON.stringify(messages("appNoLink"))} : await redeem(found[1], found[2]);
	button.disabled = false;
	if (problem !== undefined) document.getElementById("hint").textContent = problem;
});
void start();
</script>`;
}
