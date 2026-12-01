import "./style.css";
import { getAddress, isAddress } from "viem";
import * as wallet from "./wallet.js";
import config from "./deployment.json";

const $ = (id) => document.getElementById(id);
const dialog = $("dialog");
const body = $("dialog-body");
const address = config.address;
const referencePattern = /^[a-z0-9-]{1,48}$/;
const storageKey = "brass-quire:" + address;
const reasons = {
  LAYOUT_READY: "The binding and padding rules agree. The operator can lock this sheet map.",
  PADDING_FORBIDDEN: "This page count needs blank pages. The brief forbids them. Open a new job with corrected terms.",
  UNSUPPORTED_BRIEF: "The brief does not specify a supported binding and padding combination. Open a corrected job.",
  OPERATOR_REQUIRED: "Only the operator named on the job can perform this action.",
  JOB_NOT_PROOFED: "The job must be proofed before it can be locked.",
  JOB_NOT_OPEN: "Only an open job can be proofed.",
  JOB_EXISTS: "This editor already used the reference. Choose another.",
};
let current;
let position = 0;
let side = "front";
let busy = false;
let readSequence = 0;
const needsReadback = new Set();

function escape(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}
function hashes() {
  try { return JSON.parse(localStorage.getItem(storageKey) ?? "{}"); }
  catch { return {}; }
}
function remember(job, hash) {
  if (!job || !hash) return;
  const key = job.editor.toLowerCase() + ":" + job.reference;
  try { localStorage.setItem(storageKey, JSON.stringify({ ...hashes(), [key]: hash })); }
  catch { /* transaction remains visible in this session */ }
}
function txLink(hash, label = "Explorer ↗") {
  return /^0x[0-9a-f]{64}$/i.test(hash ?? "")
    ? `<a href="${wallet.explorer}/tx/${hash}" target="_blank" rel="noreferrer">${label}</a>` : "";
}
function feedback(message, hash) {
  $("feedback").innerHTML = escape(message) + (hash ? " " + txLink(hash) : "");
}
function modal(title, html) {
  $("dialog-title").textContent = title;
  body.innerHTML = html;
  if (!dialog.open) dialog.showModal();
}
function dialogError(error) {
  body.querySelector(".error")?.remove();
  const p = document.createElement("p");
  p.className = "error";
  p.setAttribute("role", "alert");
  p.textContent = error.shortMessage || error.message;
  body.append(p);
}
function identity() {
  const selected = wallet.session();
  $("wallet").textContent = selected
    ? selected.name.split(" · ")[0] + " · " + selected.address.slice(0, 6) : "Connect Wallet";
  render();
}
function showWallet() {
  const selected = wallet.session();
  const choices = wallet.wallets();
  modal("Wallets", `
    ${selected ? `<p>${escape(selected.name)}</p><p class="address">${escape(selected.address)}</p>
      <p>Network ${selected.chainId === 61999 ? "Stable Studionet (61999)" : escape(selected.chainId)}</p>
      <p>Balance <span id="balance">Reading…</span></p>` : "<p>Connect a wallet to sign print-room operations.</p>"}
    <div class="actions">
    ${choices.map((row, index) => `<button data-wallet="${index}">${escape(row.name)}</button>`).join("")}
    </div>
    ${choices.length ? "" : "<p>Install MetaMask or OKX Wallet to connect an extension.</p>"}
    <h3>Demo / Test Wallet</h3><p>Session-only keys. Save addresses before refreshing.</p>
    <div class="actions">
      <button id="editor-wallet">${wallet.demoNames().includes("Editor") ? "Switch to" : "Create"} editor</button>
      <button id="operator-wallet">${wallet.demoNames().includes("Operator") ? "Switch to" : "Create"} operator</button>
      <button id="reset-wallets">Reset demo wallets</button>
      ${selected?.mode === "demo" ? '<button id="fund-wallet">Fund with test GEN</button>' : ""}
      ${selected ? '<button id="disconnect">Disconnect</button>' : ""}
      ${selected?.mode === "external" && selected.chainId !== 61999 ? '<button id="switch-network">Switch to Studionet</button>' : ""}
    </div>`);
  if (selected) wallet.balance(selected.address).then(value => {
    if (wallet.session() === selected && $("balance")) $("balance").textContent = value + " GEN";
  }).catch(() => { if ($("balance")) $("balance").textContent = "Unavailable"; });
  function bind(id, action) {
    if (!$(id)) return;
    $(id).onclick = async (event) => {
      event.currentTarget.disabled = true;
      try { await action(); identity(); showWallet(); }
      catch (error) { dialogError(error); if ($(id)) $(id).disabled = false; }
    };
  }
  choices.forEach((row, index) => {
    body.querySelector(`[data-wallet="${index}"]`).id = "wallet-option-" + index;
    bind("wallet-option-" + index, () => wallet.connectExternal(row, () => {
      identity();
      if ($("reset-wallets")) showWallet();
    }));
  });
  bind("editor-wallet", () => wallet.useDemo("Editor"));
  bind("operator-wallet", () => wallet.useDemo("Operator"));
  bind("disconnect", wallet.disconnect);
  bind("reset-wallets", () => {
    if (window.confirm("Forget demo signing keys? Their chain records remain public.")) wallet.resetDemos();
  });
  bind("switch-network", wallet.switchNetwork);
  bind("fund-wallet", wallet.fundDemo);
}
function render() {
  const row = current;
  const sheet = row?.sheets?.[position];
  $("sheet-controls").hidden = !sheet;
  $("position").textContent = sheet ? `SHEET ${position + 1} / ${row.sheets.length} · ${side.toUpperCase()}` : "NO SHEET LOADED";
  $("sheet").innerHTML = sheet
    ? sheet[side].map((page) => `<div class="leaf"><strong>${page || "–"}</strong><span>${page === 0 ? "Inserted blank" : page === 1 ? "Front cover" : page === row.pages ? "Back cover" : "Page"}</span></div>`).join("")
    : `<p>${row?.state === "BLOCKED" ? "No printable sheet map was issued." : row ? "The assigned operator can proof this open job." : "Open a job to inspect its sheets."}</p>`;
  $("prev").disabled = position === 0;
  $("next").disabled = !sheet || position >= row.sheets.length - 1;
  $("flip").textContent = side === "front" ? "Flip to back" : "Flip to front";
  if (!row) return;
  const selected = wallet.session();
  const operator = selected?.address.toLowerCase() === row.operator.toLowerCase();
  const key = row.editor.toLowerCase() + ":" + row.reference;
  const sample = config.cases.find(c => c.reference === row.reference && c.editor.toLowerCase() === row.editor.toLowerCase());
  const hash = hashes()[key] || sample?.hash;
  const action = row.state === "OPEN" ? ["proof", "Proof with GenLayer"] : row.state === "PROOFED" ? ["lock_job", "Lock sheet map"] : undefined;
  $("details").innerHTML = `<h3>${escape(row.reference)}</h3>
    <p><span class="status ${row.state === "BLOCKED" ? "blocked" : ""}">${escape(row.state)}</span></p>
    <p>${row.state === "LOCKED" ? "The operator locked the proof. This sheet map is available for handoff." : escape(reasons[row.reason] || "The print brief is sealed and awaiting an operator proof.")}</p>
    <dl><dt>Editor</dt><dd>${escape(row.editor)}</dd><dt>Assigned operator</dt><dd>${escape(row.operator)}</dd>
    <dt>Pages</dt><dd>${escape(row.pages)}</dd><dt>Submitted brief</dt><dd>${escape(row.brief)}</dd>
    ${row.rule?.binding ? `<dt>Agreed rule</dt><dd>${escape(row.rule.binding)} binding · padding ${row.rule.blank === "allow" ? "allowed" : "forbidden"}</dd>` : ""}</dl>
    <div class="actions">
      ${action && operator ? `<button id="operate" class="brass" ${busy || needsReadback.has(key) || selected.chainId !== 61999 ? "disabled" : ""}>${action[1]}</button>` : ""}
      ${row.state === "LOCKED" ? '<button id="download" class="brass">Download locked sheet map</button>' : ""}
      <button id="refresh-job" ${busy ? "disabled" : ""}>Read latest state</button>
      ${txLink(hash, "Job transaction ↗")}
    </div>
    ${needsReadback.has(key) ? "<p>Reload the latest state before performing another operation.</p>" : ""}
    ${action && !operator ? "<p>Only the assigned operator can advance this job.</p>" : ""}
    ${action && operator && selected.chainId !== 61999 ? "<p>Switch to Stable Studionet to continue.</p>" : ""}`;
  if (action && $("operate")) $("operate").onclick = () => confirm(action[0], [row.editor, row.reference], row, action[1]);
  $("refresh-job").onclick = () => load(row.editor, row.reference);
  if ($("download")) $("download").onclick = () => {
    const payload = { chainId: 61999, contract: address, record: row };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = row.reference + "-sheet-map.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
}
async function load(editor, reference, quiet = false) {
  const request = ++readSequence;
  if (!quiet) feedback("Reading latest finalized state…");
  try {
    if (!isAddress(editor) || !referencePattern.test(reference)) throw Error("Enter a valid editor address and reference.");
    if (!isAddress(address ?? "")) throw Error("Deployment configuration unavailable.");
    const raw = await wallet.reader.readContract({
      address, functionName: "get_job", args: [getAddress(editor.toLowerCase()), reference],
      transactionHashVariant: "latest-final",
    });
    if (request !== readSequence) return false;
    if (!raw) throw Error("No finalized job found for that address and reference.");
    const row = JSON.parse(raw);
    if (current?.editor !== row.editor || current.reference !== row.reference) { position = 0; side = "front"; }
    current = row;
    needsReadback.delete(row.editor.toLowerCase() + ":" + row.reference);
    render();
    if (!quiet) feedback("Finalized chain record loaded.");
    return true;
  } catch(error) {
    if (request === readSequence && !quiet) feedback(error.shortMessage || error.message);
    return false;
  }
}
function confirm(method, args, job, title) {
  const selected = wallet.session();
  if (!selected) return showWallet();
  if (selected.chainId !== 61999) return showWallet();
  const signerAddress = selected.address;
  modal("Review signature", `<p>${escape(title)}</p><p class="address">${escape(signerAddress)}</p>
    <p>Stable Studionet · 61999 · ${escape(selected.name)}</p>
    <p>Zero transferred value. Test GEN consensus fees apply.</p>
    <button id="send" class="brass">Confirm and sign</button>`);
  $("send").onclick = async () => {
    if (busy) return;
    busy = true; render();
    const send = $("send");
    send.disabled = true;
    let hash;
    let finalizedSuccess = false;
    try {
      if (wallet.session() !== selected) throw Error("Wallet changed. Review the transaction again.");
      if (Number(await wallet.reader.getChainId()) !== 61999) throw Error("Unexpected RPC network.");
      const fees = await wallet.reader.estimateTransactionFees();
      if (fees.feeValue > 200000000000000000n) throw Error("Consensus fee exceeds 0.2 test GEN.");
      const client = await wallet.signer(signerAddress);
      feedback("Waiting for signature…");
      send.textContent = "Waiting for signature…";
      hash = await client.writeContract({ address, functionName: method, args, fees, value: 0n, leaderOnly: false });
      needsReadback.add(job.editor.toLowerCase() + ":" + job.reference);
      remember(job, hash);
      if ($("send") === send) dialog.close();
      $("bench").scrollIntoView({ block: "start" });
      feedback("Submitted. Waiting for consensus and finalization…", hash);
      const receipt = await wallet.reader.waitForTransactionReceipt({ hash, status: "FINALIZED", interval: 4000, retries: 100 });
      if (![7, "FINALIZED"].includes(receipt.status) && receipt.status_name !== "FINALIZED")
        throw Error("Transaction finalization could not be confirmed.");
      if (receipt.result_name !== "MAJORITY_AGREE") {
        feedback("Finalized · consensus not accepted (" + (receipt.result_name || "unknown") +
          "). Read the latest state before retrying.", hash);
        return;
      }
      const receipts = [receipt.consensus_data?.leader_receipt].flat();
      const leader = receipts.find(item => item?.mode === "leader") ?? receipts[0];
      if (leader?.execution_result !== "SUCCESS") {
        needsReadback.delete(job.editor.toLowerCase() + ":" + job.reference);
        const code = leader?.result?.payload?.readable ?? leader?.result?.payload;
        feedback("Finalized · MAJORITY_AGREE · execution failed. " +
          (reasons[code] || "Inspect the transaction for its reason."), hash);
        return;
      }
      finalizedSuccess = true;
      feedback("Finalized · MAJORITY_AGREE · execution success. Reading chain state…", hash);
      const loaded = await load(job.editor, job.reference, true);
      feedback(loaded ? "Finalized · MAJORITY_AGREE · success. Chain state refreshed." :
        "Finalized · MAJORITY_AGREE · success. Readback failed. Use Find a job to reload; do not submit again.", hash);
    } catch(error) {
      const message = finalizedSuccess ? "Execution succeeded. Reload the latest state."
        : hash ? "Outcome unconfirmed. Check the transaction before trying again."
          : error.shortMessage || error.message;
      feedback(message, hash);
      if ($("send") === send) dialogError(Error(message));
    } finally {
      busy = false;
      if ($("send") === send) { send.disabled = Boolean(hash); send.textContent = "Confirm and sign"; }
      render();
    }
  };
}
function openJob() {
  if (!wallet.session()) return showWallet();
  modal("Open a print job", `<form id="job-form">
    <label>Reference<input name="reference" pattern="[a-z0-9\\-]{1,48}" placeholder="spring-issue" required></label>
    <label>Assigned operator address<input name="operator" placeholder="0x…" required></label>
    <label>Pages including both covers<input name="pages" type="number" min="4" max="32" required></label>
    <label>Print brief<textarea name="brief" minlength="10" maxlength="600" rows="4" required placeholder="Self-cover saddle stitch. Bind on the left edge. Allow blanks immediately before the back cover."></textarea></label>
    <button class="brass">Review job</button></form>`);
  $("job-form").onsubmit = (ev) => {
    ev.preventDefault();
    const data = new FormData(ev.currentTarget);
    const editor = wallet.session()?.address;
    const reference = String(data.get("reference")).trim();
    const operator = String(data.get("operator")).trim();
    if (!editor) return showWallet();
    if (!referencePattern.test(reference) || !isAddress(operator)) return dialogError(Error("Check the reference and operator address."));
    if (editor.toLowerCase() === operator.toLowerCase()) return dialogError(Error("Choose an operator other than the editor."));
    confirm("open_job", [reference, operator, Number(data.get("pages")), String(data.get("brief")).trim()],
      { editor, reference }, "Open print job " + reference);
  };
}
function findJob() {
  const recent = Object.keys(hashes()).slice(-8).reverse();
  modal("Find a job", `<form id="find-form"><label>Editor address<input name="editor" required value="${escape(current?.editor ?? "")}"></label>
    <label>Reference<input name="reference" required value="${escape(current?.reference ?? "")}"></label>
    <button class="brass">Read finalized job</button></form>
    ${recent.length ? `<p>Recently submitted jobs</p><div class="actions">${recent.map((key, i) => `<button data-recent="${i}">${escape(key.split(":")[1])}</button>`).join("")}</div>` : ""}`);
  const open = (editor, ref) => { dialog.close(); load(editor.trim(), ref.trim()); };
  $("find-form").onsubmit = (e) => {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    open(String(values.get("editor")), String(values.get("reference")));
  };
  body.querySelectorAll("[data-recent]").forEach(button => {
    button.onclick = () => open(...recent[Number(button.dataset.recent)].split(":"));
  });
}
$("wallet").onclick = showWallet;
$("start").onclick = openJob;
$("lookup").onclick = findJob;
$("close").onclick = () => dialog.close();
$("flip").onclick = () => { side = side === "front" ? "back" : "front"; render(); };
$("prev").onclick = () => { position -= 1; render(); };
$("next").onclick = () => { position += 1; render(); };
for (const kind of ["locked", "blocked"]) {
  const example = config.cases.find(row => row.kind === kind);
  $("sample-" + kind).disabled = !example;
  if (example) $("sample-" + kind).onclick = () => load(example.editor, example.reference);
}
const page = new URL(window.location.href);
const first = config.cases.find(row => row.kind === "locked");
if (page.searchParams.has("editor") && page.searchParams.has("job")) load(page.searchParams.get("editor"), page.searchParams.get("job"));
else if (first) load(first.editor, first.reference);
else feedback("Live deployment examples are not configured.");
