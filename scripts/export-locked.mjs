import assert from "node:assert/strict";
import { getAddress } from "viem";
import { reader, verifyNetwork } from "./network.mjs";
import { readFileSync } from "node:fs";

const [editor, reference] = process.argv.slice(2);
assert(editor && /^[a-z0-9-]{1,48}$/.test(reference ?? ""), "Usage: npm run --silent export:locked -- <editor> <reference>");
const { address } = JSON.parse(readFileSync("src/deployment.json", "utf8"));
await verifyNetwork();
const raw = await reader.readContract({ address, functionName: "get_job",
  args: [getAddress(editor.toLowerCase()), reference], transactionHashVariant: "latest-final" });
assert(raw, "No finalized job");
const record = JSON.parse(raw);
assert.equal(record.state, "LOCKED", "Only finalized LOCKED jobs can be exported");
console.log(JSON.stringify({ chainId: 61999, contract: address, record }, null, 2));
