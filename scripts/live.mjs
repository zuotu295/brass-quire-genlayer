import assert from "node:assert/strict";
import { lab } from "./studionet.mjs";

const { deploy, read, tx, owner, delegate, evidence, save } = lab("contracts/brass_quire.py");
await deploy();
evidence.finalReadbacks = [];
const beforePad = "Self-cover saddle stitch. Bind on the left edge. ";
for (const [reference, brief, state] of [
  ["lightkeeper-issue", beforePad + "Allow blanks immediately before the back cover.", "PROOFED"],
  ["no-padding", beforePad + "Do not add blank pages anywhere.", "BLOCKED"],
]) {
  const args = [owner.checksum, reference];
  const get = () => read("get_job", ...args);
  const opened = await tx(reference + "-open", "open_job",
    [reference, delegate.checksum, 10, brief], async () => {
      const row = await get();
      assert.equal(row.state, "OPEN");
      return row;
    });
  if (state === "PROOFED") {
    await tx("wrong-operator", "proof", args, async () => {
      const row = await get();
      assert.deepEqual(row, opened);
      return row;
    }, { expectedError: "OPERATOR_REQUIRED" });
    await tx("missing-record", "proof", [owner.checksum, "missing"], async () => {
      const row = await get();
      assert.deepEqual(row, opened);
      assert.equal(await read("get_job", owner.checksum, "missing"), null);
      return row;
    }, { actor: delegate, expectedError: "OPERATOR_REQUIRED" });
  }
  const reviewed = await tx(reference + "-proof", "proof", args, async () => {
    const row = await get();
    assert.equal(row.state, state);
    if (state === "PROOFED") {
      assert.deepEqual(row.sheets, [
        { front: [10, 1], back: [2, 0] }, { front: [0, 3], back: [4, 9] },
        { front: [8, 5], back: [6, 7] },
      ]);
    } else {
      assert.equal(row.reason, "PADDING_FORBIDDEN");
      assert.deepEqual(row.sheets, []);
    }
    return row;
  }, { actor: delegate });
  const final = state === "PROOFED"
    ? await tx("lock", "lock_job", args, async () => {
        const row = await get();
        assert.equal(row.state, "LOCKED");
        assert.deepEqual(row.sheets, reviewed.sheets);
        return row;
      }, { actor: delegate })
    : reviewed;
  await tx(reference + "-rejected-lock", "lock_job", args, async () => {
    const row = await get();
    assert.deepEqual(row, final);
    return row;
  }, { actor: delegate, expectedError: "JOB_NOT_PROOFED" });
  evidence.finalReadbacks.push({ method: "get_job", args, snapshot: final });
  save();
}
