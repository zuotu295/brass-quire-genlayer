import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { reader, leaderReceipt, verifyNetwork } from "./network.mjs";
import { getAddress } from "viem";

const { address } = JSON.parse(readFileSync("src/deployment.json", "utf8"));
const records = JSON.parse(readFileSync("evidence/browser-transactions.json", "utf8"));
await verifyNetwork();
for (const record of records) {
  for (const [key, actor] of [["open", record.editor], ["proof", record.operator], ["lock", record.operator]]) {
    if (key === "lock" && record.kind === "blocked") continue;
    const hash = record[key].split("/").at(-1);
    assert.match(hash, /^0x[0-9a-f]{64}$/i);
    const receipt = await reader.getTransaction({ hash });
    assert.equal(receipt.statusName, "FINALIZED");
    assert.equal(receipt.result_name, "MAJORITY_AGREE");
    assert.equal(leaderReceipt(receipt)?.execution_result, "SUCCESS");
    assert.equal(receipt.from_address.toLowerCase(), actor.toLowerCase());
    assert.equal(receipt.to_address.toLowerCase(), address.toLowerCase());
    console.log(record.reference, key, receipt.statusName, "SUCCESS", hash);
  }
  const job = JSON.parse(await reader.readContract({
    address, functionName: "get_job", args: [getAddress(record.editor), record.reference],
    transactionHashVariant: "latest-final",
  }));
  assert.equal(job.state, record.kind === "locked" ? "LOCKED" : "BLOCKED");
  assert.equal(job.operator.toLowerCase(), record.operator.toLowerCase());
  assert.equal(job.reason, record.kind === "locked" ? "LAYOUT_READY" : "PADDING_FORBIDDEN");
  if (record.kind === "locked") assert.deepEqual(job.sheets[0], { front: [10, 1], back: [2, 0] });
  else assert.deepEqual(job.sheets, []);
  console.log(record.reference, "latest-final", job.state, job.reason);
}
