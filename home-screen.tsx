// "Add to a phone's Home Screen", in the Settings while the forward is on: a press makes a one-time sign-in link for the
// person and shows the setup page's address carrying it, as a QR code and as a link for the phone they may be on.
import { Button, Link, Stack } from "@earendil-works/elanor-react";
import { MySignIns } from "@earendil-works/pi-roam/v1/sign-in";
import { ErrorLine, RowHeading, RowNote, useAction, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { QrCode } from "@earendil-works/pi-roam/v1/web/things";
import { useState } from "react";
import { APP_PATH } from "./contract.ts";
import { messages } from "./messages.ts";

const NO_READ = [] as const;

export function HomeScreenSetup({ host }: { readonly host: string }) {
	const { t } = useMessages(messages);
	const hold = useHeld(MySignIns, {}, NO_READ);
	const action = useAction();
	const [address, setAddress] = useState<string>();
	if (hold.kind !== "ready") return null;
	const { linkDevice } = hold.held.plain;
	const make = async () => {
		const made = await action.run((ctx) => linkDevice({ origin: window.location.origin }, ctx));
		if (made.kind !== "done") return;
		// At the Tailscale address, whichever the link names: the app is for that one.
		setAddress(`https://${host}${APP_PATH}?link=${new URL(made.value.url).hash.slice(1)}`);
	};
	return (
		<Stack align="stretch" gap="small" data-tailscale-app="">
			<RowHeading>{t("app")}</RowHeading>
			<RowNote>{t(address === undefined ? "appHint" : "appOpen")}</RowNote>
			{address === undefined ? null : (
				<>
					<QrCode label={t("appQr")} text={address} />
					<Link href={address}>{t("appHere")}</Link>
				</>
			)}
			<Button hierarchy="secondary" onClick={() => void make()} pending={action.pending}>
				{t(address === undefined ? "appMake" : "appAgain")}
			</Button>
			<ErrorLine text={action.error} />
		</Stack>
	);
}
