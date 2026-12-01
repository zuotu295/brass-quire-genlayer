# Brass Quire

[Open the proofing room](https://zuotu295.github.io/brass-quire-genlayer/) · [Contract](https://explorer-studio.genlayer.com/address/0xafF53D82c53e236a9b2774219FEE35C8255caa45) · [Studionet evidence](evidence/README.md)

Brass Quire gives small presses a shared prepress sign-off for short self-cover booklets. The editor seals the page count and original print instructions, naming a separate operator. Independent GenLayer validators agree on the production interpretation before the contract issues a sheet map. The operator locks a valid proof, and anyone can retrieve the exact finalized manifest for production handoff.

## Use the bench

- **Visitor:** Select a locked or blocked example. Turn over a sheet or step through the stack to inspect its positions. Look up a job by editor address and reference.
- **Editor:** Connect MetaMask, OKX Wallet, or an ephemeral Demo / Test Wallet. Open a job with 4–32 pages including covers, the operator address, and a brief specifying self-cover saddle stitch, binding edge and whether blanks are permitted before the back cover.
- **Operator:** Connect the exact account assigned at intake. Request a proof. Check both sides of the sheets and lock a proofed job. For a blocked job the editor must issue a new reference.

Both the web export and the command-line export require a locked record:

```sh
npm run --silent export:locked -- <editor-address> <reference> > sheet-map.json
```

The public manifest contains the original editor and operator addresses, brief, consensus-agreed instruction vector, page count and sheets. Position zero denotes an inserted blank. Each side lists positions as viewed upright. The list runs from the outermost to innermost sheet.

## Contract rules

`OPEN → PROOFED → LOCKED` or `OPEN → BLOCKED`. The editor's namespace prevents another wallet from overwriting its references. Only the named operator may proof or lock. Terminal jobs cannot be advanced again.

The leader and validators independently compile the immutable brief into a binding direction and padding permission, or an unsupported classification. Each compares all normalized decision fields. Invalid outputs and disagreements fail closed. The contract computes sheet positions itself using integer indexing, preserves the back cover as the final page, and blocks a non-multiple-of-four page count when padding is denied. [Background on booklet imposition](https://helpx.adobe.com/indesign/desktop/print/print-booklets/booklet-types.html).

Scope is one self-cover booklet, with no separate cover stock, creep, trim, bleed, printer duplex setup, or PDF rendering. A locked manifest is a sheet mapping for an operator or prepress integration. The app handles no payment and does not verify the supplied manuscript or send a job to a printer.

## Develop and verify

```sh
npm ci
npm test
npm run build
npm run verify:live
npm run verify:browser
GENVM_VERSION=v0.2.16 genvm-lint check contracts/brass_quire.py
```

GitHub Actions runs `npm ci`, `npm test`, and `npm run build` on pushes and pull requests. The lint log uses genvm-linter 0.11.0 and the SDK hash declared in the contract. The live verifier reads the official Stable Studionet RPC (61999), compares deployed source bytes, checks FINALIZED receipts and MAJORITY_AGREE consensus, and compares latest-final records with the acceptance evidence. The browser verifier independently checks the recorded wallet transactions and finalized job states. On a successful push to `main` by `zuotu295`, the verified production artifact is published to the `gh-pages` branch.

To reproduce the chain scenario with a **new test deployment**, run `STUDIO_SIGNERS=ephemeral npm run live` or supply distinct funded `STUDIO_OWNER_KEY` and `STUDIO_DELEGATE_KEY` through the environment. Fresh demo accounts use the Stable Studionet test faucet. The browser's demo keys exist in session memory only; refreshing discards them. Public job identifiers and transaction hashes are the only locally persisted wallet-related data.
