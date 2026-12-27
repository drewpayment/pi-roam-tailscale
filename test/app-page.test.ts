// The setup page's address is anyone's to write: only a token's characters reach its HTML and its manifest.
import assert from "node:assert/strict";
import { it } from "node:test";
import { tokenOf } from "../app-page.ts";

it("takes a token from the address and nothing else", () => {
	const of = (link: string) => tokenOf(new URLSearchParams({ link }));
	assert.equal(of("01a2b64c-c9be-7257.a_B-9"), "01a2b64c-c9be-7257.a_B-9");
	for (const bad of ['"><script>', "a b", "a&b", "", "x".repeat(201)]) assert.equal(of(bad), "");
	assert.equal(tokenOf(new URLSearchParams()), "");
});
