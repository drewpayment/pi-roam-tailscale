// The plugin's texts people read.
import { tailscalePlugin } from "./plugin.ts";

export const messages = tailscalePlugin.messages({
	en: {
		kindTitle: "Tailscale",
		tickRead: "Read",
		tickEdit: "Turn on and off",
		help: "Reach this Pi from your other Tailscale devices. Only your tailnet can open it, and people still sign in to Pi.",
		forward: "Forward over Tailscale",
		turnOff: "Turn off",
		turnOffTitle: "Turn off Tailscale forwarding?",
		open: "Open at its Tailscale address",
		here: "This page uses the Tailscale address: turning it off disconnects this page.",
		signInElsewhere:
			"To sign in on another device, make a link in Your settings → Sign-ins and security → Sign in another device.",
		app: "Home Screen app",
		appHint: "Put Pi on your phone's Home Screen as an app that stays signed in.",
		appMake: "Set up a phone",
		appAgain: "Make a new code",
		appOpen:
			"Scan this with the phone's camera within 10 minutes. It signs the app in as you and works once, so don't share it.",
		appQr: "The setup page's address as a QR code",
		appHere: "On the phone already? Open the setup page",
		appAdd: "Tap Share, then Add to Home Screen. Keep Open as Web App on if you see it.",
		appAddMore:
			"Then open Pi Roam from your Home Screen within 10 minutes of making the code. It signs itself in and stays signed in.",
		appOpening: "Opening Pi…",
		appLink: "Sign-in link",
		appPaste:
			"Where you're signed in to Pi (Safari on this phone works), open Your settings → Sign-ins and security → Sign in another device. Copy the link and paste it here.",
		appSignIn: "Sign in",
		appNoLink: "That isn't a sign-in link. Copy the whole link and paste it here.",
		appRefused: "This link is used up or expired. Make a new one and paste it here.",
		appOffline: "Pi didn't answer. Check that this phone is connected to Tailscale, then try again.",
		checking: "Asking Tailscale…",
		busy: (port: number) =>
			`Port ${port} on Tailscale is already used by something else, or is open to the internet. Free it with: tailscale serve --https=${port} off`,
		missing: "Tailscale isn't installed on this Pi's machine.",
		stopped: "Tailscale isn't connected. Open Tailscale and sign in.",
		noHttps: "HTTPS certificates are off for your tailnet. Turn them on in the Tailscale admin console, under DNS.",
		failed: (detail: string) => `Tailscale didn't answer as expected: ${detail}`,
	},
});
