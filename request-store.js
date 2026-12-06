import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const requestIdPattern = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/

async function readReceipt(path) {
  const value = JSON.parse(await readFile(path, 'utf8'))
  const associated = typeof value?.sessionId === 'string' && value.sessionId.length > 0
  if (typeof value?.workspaceId !== 'string' || !value.workspaceId || typeof value.digest !== 'string' || !/^[a-f0-9]{64}$/.test(value.digest)
    || !(value.delivery === 'allocating' || (associated && ['prepared', 'unknown', 'accepted'].includes(value.delivery)))) {
    throw new Error('Invalid request receipt')
  }
  return value
}

export async function visibleDelivery(workspace, record) {
  if (!record.receipted) return 'legacy'
  if (!requestIdPattern.test(record.id)) return 'unknown'
  try {
    const receipt = await readReceipt(join(workspace.path, '.quire', 'receipts', `${record.id}.json`))
    return receipt.workspaceId === workspace.id && receipt.sessionId === record.sessionId ? receipt.delivery : 'unknown'
  } catch {
    return 'unknown'
  }
}

// A receipt outlives the bounded request history. It carries only an ID,
// session association, delivery state and digest, never a second prompt copy.
export async function createOnce({ workspace, requestId, text, intent = 'presentation', withIndex, readIndex, writeIndex, allocate, prepare, dispatch }) {
  if (typeof requestId !== 'string' || !requestIdPattern.test(requestId)) {
    throw new Error('A UUID requestId is required. Refresh the panel before retrying.')
  }
  const dir = join(workspace.path, '.quire', 'receipts')
  const path = join(dir, `${requestId}.json`)
  const digest = createHash('sha256').update(JSON.stringify([intent, text])).digest('hex')
  async function save(receipt) {
    const tmp = `${path}.${randomUUID()}.tmp`
    await writeFile(tmp, JSON.stringify({ workspaceId: workspace.id, ...receipt }), { mode: 0o600 })
    await rename(tmp, path)
  }
  let sessionId
  let binding
  let start
  try {
    start = await withIndex(workspace.path, async () => {
      let receipt
      try {
        receipt = await readReceipt(path)
      } catch (error) {
        if (error.code !== 'ENOENT') throw new Error(`Cannot verify prior delivery; no new dispatch: ${error.message}`)
      }
      if (receipt !== undefined) {
        if (receipt.workspaceId !== workspace.id) throw new Error('This request receipt belongs to another workspace. Inspect the original session.')
        if (receipt?.digest !== digest) throw new Error('requestId already in use with different content')
        sessionId = receipt.sessionId
        if (receipt.delivery === 'accepted') return false
        if (receipt.delivery === 'unknown') throw new Error(`Delivery unconfirmed. Inspect session ${sessionId}; not resending.`)
        if (receipt.delivery === 'allocating') throw new Error('Not dispatched. Session creation was interrupted; inspect the workspace before starting a new request.')
        if (receipt.delivery !== 'prepared' || !sessionId) throw new Error('Invalid receipt; no new dispatch.')
      }
      const index = await readIndex(workspace.path)
      if (!receipt) {
        const indexed = index.requests.find(item => item.id === requestId)
        if (indexed) throw new Error(`Missing receipt. Delivery unconfirmed; inspect session ${indexed.sessionId}.`)
        await mkdir(dir, { recursive: true })
        await save({ digest, delivery: 'allocating' })
        sessionId = await allocate()
        if (typeof sessionId !== 'string' || !sessionId) throw new Error('Session allocation returned no ID; not dispatched.')
        await save({ digest, sessionId, delivery: 'prepared' })
      }
      binding = await prepare(sessionId)
      const record = { id: requestId, workspaceId: workspace.id, sessionId, text, createdAt: Date.now(), receipted: true,
        origin: intent === 'work' ? 'native' : 'presentation' }
      index.requests = [record, ...index.requests.filter(item => item.id !== requestId)].slice(0, 100)
      await writeIndex(workspace.path, index)
      // Commit the ambiguity marker *before* calling the external queue. Never
      // replay an unacknowledged external side effect on a retry or restart.
      await save({ digest, sessionId, delivery: 'unknown' })
      return true
    })
  } catch (error) {
    throw new Error(`No new dispatch: ${error.message}`)
  }
  if (start) {
    try {
      await dispatch(sessionId, requestId, binding)
    } catch (error) {
      throw new Error(`Delivery unconfirmed. Inspect session ${sessionId}; not resending. ${error.message}`)
    }
    try {
      await save({ digest, sessionId, delivery: 'accepted' })
    } catch {
      return { sessionId, delivery: 'accepted', warning: `Dispatched to ${sessionId}; acknowledgement could not be saved. Do not resend.` }
    }
  }
  return { sessionId, delivery: 'accepted' }
}
