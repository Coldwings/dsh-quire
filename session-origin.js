import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

// Independent of result/request retention. A partial write fails closed.
function pathFor(workspacePath, sessionId) {
  const key = createHash('sha256').update(sessionId).digest('hex')
  return join(workspacePath, '.quire', 'session-origins', `${key}.json`)
}

export async function readSessionOrigin(workspacePath, sessionId) {
  let bytes
  try { bytes = await readFile(pathFor(workspacePath, sessionId), 'utf8') }
  catch (error) { if (error?.code === 'ENOENT') return undefined; throw error }
  const record = JSON.parse(bytes)
  if (record?.sessionId !== sessionId || !['native', 'presentation'].includes(record.origin)) {
    throw new Error('Invalid session origin. Open the session in DSH to continue.')
  }
  return record.origin
}

export async function writeSessionOrigin(workspacePath, sessionId, origin) {
  if (!['native', 'presentation'].includes(origin)) throw new Error('Unknown session origin')
  const file = pathFor(workspacePath, sessionId)
  await mkdir(dirname(file), { recursive: true })
  try { await writeFile(file, JSON.stringify({ sessionId, origin }), { flag: 'wx', mode: 0o600 }) }
  catch (error) {
    if (error?.code !== 'EEXIST') throw error
    if (await readSessionOrigin(workspacePath, sessionId) !== origin) throw new Error('Conflicting session origin')
  }
}
