// The switch in the sidebar, under Search: its name opens the Settings (which say what is wrong when it can't be
// turned), the switch turns the forward. Only for whoever may turn it, and only where Tailscale is installed.
import { Button, ButtonLink, Switch } from "@earendil-works/elanor-react";
import { idOf, PI_WORKSPACE, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	ConfirmPopover,
	ErrorLine,
	PublicIcon,
	useAction,
	useLinks,
	useMessages,
	useThing,
	useThings,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { TailscaleKind } from "./contract.ts";
import { messages } from "./messages.ts";

const INFO = ["info"] as const;
const READ = ["status"] as const;
const SETTINGS = { kind: "settings" } as const;

export function RailSwitch() {
	const hold = useWorkspace(PI_WORKSPACE, INFO);
	const pi = hold.kind === "ready" && hold.held.data.info.present ? hold.held.data.info.workspace : undefined;
	return pi === undefined ? null : <InPi pi={pi} />;
}

function InPi({ pi }: { readonly pi: WorkspaceId }) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const listed = useThings(pi, { kind: TailscaleKind });
	const thing =
		listed.kind === "ready"
			? listed.rows.map((row) => idOf(TailscaleKind, row)).find((id) => id !== undefined)
			: undefined;
	const hold = useThing(TailscaleKind, pi, thing, READ);
	const action = useAction();
	if (thing === undefined || hold.kind !== "ready") return null;
	const { status } = hold.held.data;
	const edit = hold.held.can.edit;
	if (edit === undefined || status.kind === "missing") return null;
	const on = status.kind === "on";
	const here = on && window.location.host.toLowerCase() === status.host;
	return (
		<>
			<div
				data-tailscale-rail={status.kind}
				style={{ display: "flex", alignItems: "center", paddingInlineEnd: "var(--rail-row-end)" }}
			>
				<ButtonLink
					hierarchy="tertiary"
					href={links.href({ kind: "thing", workspace: pi, thing }, SETTINGS)}
					iconStart={<PublicIcon />}
					style={{ flex: 1 }}
				>
					{t("kindTitle")}
				</ButtonLink>
				{here ? (
					// Turning it off from the Tailscale address cuts this page off, with no way back from here: asked first.
					<ConfirmPopover
						trigger={
							<Button density="compact" hierarchy="secondary">
								{t("turnOff")}
							</Button>
						}
						title={t("turnOffTitle")}
						text={t("here")}
						act={t("turnOff")}
						onConfirm={async (ctx) => {
							await edit.setOn({ on: false }, ctx);
						}}
					/>
				) : (
					<Switch.Root
						aria-label={t("forward")}
						checked={on}
						disabled={action.pending || !(on || status.kind === "off")}
						onCheckedChange={(next) => void action.run((ctx) => edit.setOn({ on: next }, ctx))}
					>
						<Switch.Thumb />
					</Switch.Root>
				)}
			</div>
			<ErrorLine text={action.error} />
		</>
	);
}
