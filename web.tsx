// The Tailscale switch on the page: its Settings part (Global → Settings → Tailscale) and the one in the sidebar
// (`rail.tsx`). It has no view of its own.
import { Link, Stack } from "@earendil-works/elanor-react";
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import {
	ErrorLine,
	PublicIcon,
	RowList,
	RowNote,
	SwitchRow,
	type ThingSettingsProps,
	thingPage,
	useAction,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { SERVE_PORT, type Status, TailscaleKind } from "./contract.ts";
import { HomeScreenSetup } from "./home-screen.tsx";
import { messages } from "./messages.ts";
import { tailscalePlugin } from "./plugin.ts";
import { RailSwitch } from "./rail.tsx";

const READ = ["status"] as const;

export default defineFacet((_host, self) => {
	thingPage(self, TailscaleKind, {
		title: messages.message("kindTitle"),
		icon: PublicIcon,
		views: [],
		configuration: true,
		settings: { component: TailscaleSettings, read: READ },
	});
	self.contribute(CodingRailSections, [
		// Right below Search (2).
		{ slot: "header", part: tailscalePlugin.id("rail-switch"), order: 3, component: RailSwitch },
	]);
	self.contribute(Translations, messages.translations);
});

function TailscaleSettings({ held, readOnly }: ThingSettingsProps<typeof TailscaleKind, typeof READ>) {
	const { status } = held.data;
	const edit = readOnly ? undefined : held.can.edit;
	const action = useAction(held);
	const { t } = useMessages(messages);
	const on = status.kind === "on";
	const turnable = on || status.kind === "off";
	return (
		<Stack align="stretch" gap="small" data-tailscale={status.kind}>
			<RowNote>{t("help")}</RowNote>
			<RowList>
				<SwitchRow
					checked={on}
					data={{ "data-tailscale-switch": "" }}
					description={turnable ? status.host : undefined}
					disabled={action.pending || !turnable}
					label={t("forward")}
					onChange={
						edit === undefined ? undefined : (next) => void action.run((ctx) => edit.setOn({ on: next }, ctx))
					}
				/>
			</RowList>
			{status.kind === "checking" ? <RowNote>{t("checking")}</RowNote> : null}
			<ErrorLine text={action.error} />
			<StatusProblem status={status} />
			{on ? (
				<>
					{window.location.host.toLowerCase() === status.host ? (
						<RowNote>{t("here")}</RowNote>
					) : (
						<Link href={`https://${status.host}`} target="_blank" rel="noreferrer">
							{t("open")}
						</Link>
					)}
					<RowNote>{t("signInElsewhere")}</RowNote>
					<HomeScreenSetup host={status.host} />
				</>
			) : null}
		</Stack>
	);
}

/** What stands in the way, in words; nothing when nothing does. */
function StatusProblem({ status }: { readonly status: Status }) {
	const { t } = useMessages(messages);
	switch (status.kind) {
		case "busy":
			return <ErrorLine text={t("busy", SERVE_PORT)} />;
		case "failed":
			return <ErrorLine text={t("failed", status.detail)} />;
		case "missing":
		case "stopped":
		case "noHttps":
			return <ErrorLine text={t(status.kind)} />;
		default:
			return null;
	}
}
