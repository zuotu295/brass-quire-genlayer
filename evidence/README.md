# Brass Quire verification

Stable Studionet, chain 61999. The [read-only verifier](verify-live.txt) rechecks [receipts and finalized records](studionet.json) through the official RPC. The source hash recorded in the [GenVM lint and SDK log](genvm-lint.txt) matches the repository and deployed bytes.

The 10-page normal job reached LOCKED and retains three double-sided sheets and two inserted blanks before the back cover. The same size without permission to add blanks reached BLOCKED with PADDING_FORBIDDEN and no sheet map. Expected authorization and state errors were checked from actual receipts; their relevant records were unchanged after the failed execution.

| Step | Finalized execution | Explorer |
| --- | --- | --- |
| deployment | SUCCESS | [Receipt](https://explorer-studio.genlayer.com/tx/0x3e01491ef0e5e6006838a832d3694a2becbabff786fa2368a79b04cff734260a) |
| lightkeeper-issue-open | SUCCESS | [Receipt](https://explorer-studio.genlayer.com/tx/0x072877fc62f3eb80ce688a7ba33e7515f9e4738785ea819d011c10805e8acd88) |
| wrong-operator | ERROR · OPERATOR_REQUIRED | [Receipt](https://explorer-studio.genlayer.com/tx/0x9a6d3ad3912e098e72539720b8c5dd033f5ff8106ce298044b6d639148309246) |
| missing-record | ERROR · OPERATOR_REQUIRED | [Receipt](https://explorer-studio.genlayer.com/tx/0x41967c690ddcc4a8bde06593cefbd24938963d48b96e7f2ab65f0851b3a20abe) |
| lightkeeper-issue-proof | SUCCESS | [Receipt](https://explorer-studio.genlayer.com/tx/0x57379077eb79ff8e460ac4c280226b05bec6d3c7cc052270e1cef6ce9b461c6a) |
| lock | SUCCESS | [Receipt](https://explorer-studio.genlayer.com/tx/0xc21a4f17996453a31cee06a3182fe6809ef1b0b7d7210303ff4c3dda2ff6f1f1) |
| lightkeeper-issue-rejected-lock | ERROR · JOB_NOT_PROOFED | [Receipt](https://explorer-studio.genlayer.com/tx/0x62259cc5bf7267a1977efccfd5c767933c0451ddcdcc0370972727a645352fe1) |
| no-padding-open | SUCCESS | [Receipt](https://explorer-studio.genlayer.com/tx/0x6b8e0b95d11a8a73e88676e166864bf89859275d1df58355518af998b891904f) |
| no-padding-proof | SUCCESS | [Receipt](https://explorer-studio.genlayer.com/tx/0xef78653164bdd57f12b605edd8f383daf1656b8ca81c1b89ff22234206d98dc8) |
| no-padding-rejected-lock | ERROR · JOB_NOT_PROOFED | [Receipt](https://explorer-studio.genlayer.com/tx/0xd6e2357f05cf8bde22cf1ef5ff96e669c3d5a1575ae0618bcb901423d9e1f7b1) |

## Browser and wallet evidence

Chromium used two session-only Demo / Test Wallet accounts to sign one normal job (open, proof, lock) and one blocked job (open, proof) against the deployed contract. The preview browser relayed RPC traffic to the official endpoint because its direct network egress was unavailable. The five signatures, receipts and finalized records were independently checked by `npm run verify:browser`. [Browser transactions](browser-transactions.json) · [Independent verification output](verify-browser.txt).

[Desktop 1440 × 1000](desktop-1440.jpg) · [Narrow 390 × 844](narrow-390.jpg) · [Viewport assertions](layout-checks.jsonl). Both Chromium viewports verified the sheet flip, sheet navigation, locked export, blocked export gate, and horizontal layout. These are simulated viewport sizes. Physical mobile signing and real MetaMask/OKX extension signing were not exercised. Browser-wallet signing is routed through the selected EIP-1193 provider.
