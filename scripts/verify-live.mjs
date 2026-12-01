import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {reader as client, leaderReceipt as leader} from "./network.mjs"

const evidence=JSON.parse(readFileSync(process.env.STUDIO_EVIDENCE_PATH ?? 'evidence/studionet.json','utf8'))
assert.equal(Number(await client.getChainId()),61999)
const source=readFileSync(evidence.sourceFile)
assert.equal(createHash('sha256').update(source).digest('hex'),evidence.sourceSha256)
assert.deepEqual(Buffer.from(await client.getContractCode(evidence.address)),source)
for(const [label,step] of Object.entries(evidence.steps)){
  assert.equal(step.verified, true, label)
  const receipt=await client.getTransaction({hash:step.hash})
  assert.equal(receipt.statusName,'FINALIZED',label)
  assert.equal(receipt.result_name,'MAJORITY_AGREE',label)
  assert.equal(receipt.from_address.toLowerCase(),step.sender,label)
  if(label!=="deployment") assert.equal(receipt.to_address.toLowerCase(),evidence.address.toLowerCase(),label)
  assert.equal(leader(receipt)?.execution_result,step.execution,label)
  if(step.expectedError) assert.ok(JSON.stringify(leader(receipt).result).includes(step.expectedError),label)
  if(label==='deployment') assert.equal(receipt.data.contract_address.toLowerCase(),evidence.address.toLowerCase())
  console.log(label,receipt.statusName,step.execution,step.hash)
}
assert.ok(evidence.finalReadbacks?.length, "Missing finalized business state")
for(const {method,args,snapshot} of evidence.finalReadbacks){
  const result=await client.readContract({
    address:evidence.address,functionName:method,args,transactionHashVariant:'latest-final',
  })
  assert.deepEqual(JSON.parse(result),snapshot)
  console.log(method, args, "latest-final readback matched")
}

const [locked, blocked] = evidence.finalReadbacks.map((item) => item.snapshot)
assert.equal(locked.state, 'LOCKED')
assert.equal(locked.sheets.length, 3)
assert.equal(blocked.state, 'BLOCKED')
assert.equal(blocked.reason, 'PADDING_FORBIDDEN')
assert.deepEqual(blocked.sheets, [])
assert.equal(evidence.steps['wrong-operator'].expectedError, 'OPERATOR_REQUIRED')
assert.deepEqual(evidence.steps['wrong-operator'].readback, evidence.steps['lightkeeper-issue-open'].readback)
assert.deepEqual(evidence.steps['missing-record'].readback, evidence.steps['lightkeeper-issue-open'].readback)
assert.deepEqual(evidence.steps['lightkeeper-issue-rejected-lock'].readback, locked)
assert.deepEqual(evidence.steps['no-padding-rejected-lock'].readback, blocked)
