import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chmod, cp, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { apply } from './helpers/load-host.mjs'

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'quire-store-test-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const spaces = ['A', 'B'].map(id => ({ id, title: id, path: join(root, id), headers: [], getSessionHeaders() { return this.headers } }))
  await Promise.all(spaces.map(w => mkdir(join(w.path, '.quire'), { recursive: true })))
  const sessions = [], prompts = [], tools = []
  const { signal } = new AbortController()
  let handler
  const live = new Map()
  const controller = {
    list: async () => ({ items: [] }),
    create: async ({ workspaceId }) => {
      const sessionId = randomUUID()
      sessions.push(sessionId)
      spaces.find(w => w.id === workspaceId).headers.push({ id: sessionId })
      live.set(sessionId, { id: sessionId, session: { id: sessionId, header: { cwd: spaces.find(w => w.id === workspaceId).path } },
        ctx: { tools: { restrict: () => () => {}, guard: () => () => {}, getAll: () => tools } },
        followup: message => controller.onDispatch({ sessionId, requestId: message.source.rpcId }),
      })
      return { sessionId }
    },
    resolveAgent: async id => ({ agent: live.get(id) }),
    rename: async () => {},
    onDispatch: async prompt => { prompts.push(prompt) },
    prompt: () => { throw new Error('Must dispatch on the verified agent, not on a fresh by-ID lookup') },
  }
  function mount() {
    tools.length = 0
    apply({
      workspaceRegistry: { list: () => spaces, get: id => spaces.find(w => w.id === id), resolveByPath: path => spaces.find(w => w.path === path) },
      sessionController: controller,
      agents: live, on() {},
      tools: { register: tool => tools.push(tool) },
      connection: { requestRejection: () => undefined, admit: () => ({ peer: { principal: { kind: 'owner' }, signal }, signal }) },
      webServer: { register: route => { handler = route.handler } },
      effect: effect => effect(),
    })
  }
  mount()
  async function rpc(method, payload = {}) {
    const req = Object.assign(Readable.from([JSON.stringify({ type: 'client-request', method, payload, rpcId: 'test' })]),
      { method: 'POST', url: `/quire/${method}`, headers: {} })
    let response
    await handler(req, { writeHead() { return this }, end(v) { response = v } }, { principal: { kind: 'owner' }, signal })
    return JSON.parse(response).result
  }
  return { spaces, sessions, prompts, controller, rpc, mount, tools, index: id => join(root, id, '.quire', 'index.json') }
}

test('only ENOENT initializes a workspace; malformed index blocks publishing without replacing the bytes', async t => {
  const { index, rpc, spaces, tools } = await fixture(t)
  let value = (await rpc('state')).value
  assert.equal(value.workspaces[0].resultCount, 0)
  assert.equal(value.workspaces[0].indexError, undefined)
  const malformed = '{"version":1,"results":['
  await writeFile(index('A'), malformed)
  value = (await rpc('state')).value
  assert.match(value.workspaces[0].indexError, /Cannot read Quire index/)
  assert.equal(value.workspaces[1].resultCount, 0)
  await assert.rejects(tools[0].execute({ title: 'x', html: '<p>x</p>' }, { agent: { session: { id: 's', header: { cwd: spaces[0].path } } } }), /Cannot read Quire index/)
  assert.equal(await readFile(index('A'), 'utf8'), malformed)
})

test('unreadable and unsupported indexes are errors rather than empty indexes', async t => {
  const { index, rpc } = await fixture(t)
  // EISDIR also works in containers where root can read a chmod(000) file.
  await mkdir(index('A'))
  await writeFile(index('B'), '{"version":2,"results":[]}')
  const workspaces = (await rpc('state')).value.workspaces
  assert.match(workspaces[0].indexError, /EISDIR/)
  assert.match(workspaces[1].indexError, /invalid v1 index/)
  assert.equal(workspaces[0].resultCount, undefined)
  if (process.getuid?.() !== 0) {
    await chmod(index('B'), 0)
    assert.match((await rpc('state')).value.workspaces[1].indexError, /EACCES/)
  }
})

test('after a successful prompt and a failed receipt write, a restart and retry never dispatch again', async t => {
  const { spaces, index, rpc, controller, sessions, prompts, mount } = await fixture(t)
  const text = 'Private presentation data'
  const requestId = randomUUID(), dir = join(spaces[0].path, '.quire', 'receipts')
  controller.onDispatch = async prompt => {
    prompts.push(prompt)
    assert.equal(prompt.requestId, requestId)
    const entry = JSON.parse(await readFile(index('A'), 'utf8')).requests[0]
    assert.equal(entry.sessionId, prompt.sessionId)
    assert.equal(entry.id, requestId)
    const receipt = await readFile(join(dir, `${requestId}.json`), 'utf8')
    assert.equal(JSON.parse(receipt).delivery, 'unknown')
    assert.ok(!receipt.includes(text))
    await rename(dir, `${dir}-offline`)
  }
  const intent = { text, workspaceId: 'A', requestId }
  const first = await rpc('create', intent)
  assert.equal(first.value.delivery, 'accepted')
  assert.match(first.value.warning, /not be saved/)
  await rename(`${dir}-offline`, dir)
  mount()
  const retry = await rpc('create', intent)
  assert.equal(retry.ok, false)
  assert.match(retry.error.message, /Delivery unconfirmed/)
  assert.ok(retry.error.message.includes(sessions[0]))
  assert.equal(sessions.length, 1)
  assert.equal(prompts.length, 1)
})

test('a missing receipt with a retained index entry fails closed, even after remount', async t => {
  const { rpc, spaces, mount, sessions, prompts } = await fixture(t)
  const intent = { workspaceId: 'A', requestId: randomUUID(), text: 'first' }
  assert.equal((await rpc('create', intent)).ok, true)
  await rm(join(spaces[0].path, '.quire', 'receipts', `${intent.requestId}.json`))
  mount()
  assert.equal((await rpc('state')).value.requests[0].delivery, 'unknown')
  assert.match((await rpc('create', intent)).error.message, /Missing receipt/)
  assert.equal(sessions.length, 1)
  assert.equal(prompts.length, 1)
})

test('replay after acknowledgement returns the original session; different text cannot reuse its ID', async t => {
  const { rpc, mount, sessions, prompts } = await fixture(t)
  const intent = { requestId: randomUUID(), workspaceId: 'A', text: 'first' }
  const first = await rpc('create', intent)
  assert.equal(first.ok, true, JSON.stringify(first))
  mount()
  assert.deepEqual(await rpc('create', intent), first)
  assert.equal((await rpc('create', { ...intent, text: 'second' })).ok, false)
  assert.equal(sessions.length, 1)
  assert.equal(prompts.length, 1)
})

test('index failure before dispatch leaves no prompt; after repair, retry reuses the prepared session', async t => {
  const { index, rpc, controller, sessions, prompts } = await fixture(t)
  controller.rename = async () => { await mkdir(index('A')) }
  const intent = { requestId: randomUUID(), workspaceId: 'A', text: 'first' }
  const first = await rpc('create', intent)
  assert.match(first.error.message, /No new dispatch/)
  assert.equal(prompts.length, 0)
  await rm(index('A'), { recursive: true })
  controller.rename = async () => {}
  assert.equal((await rpc('create', intent)).ok, true)
  assert.equal(sessions.length, 1)
  assert.equal(prompts.length, 1)
})

test('an in-flight duplicate or ambiguous acknowledgement cannot spawn another task', async t => {
  const { rpc, controller, sessions, prompts } = await fixture(t)
  let notify, rejectDispatch
  const started = new Promise(resolve => { notify = resolve })
  controller.onDispatch = prompt => {
    prompts.push(prompt)
    return new Promise((_, reject) => { rejectDispatch = reject; notify() })
  }
  const intent = { requestId: randomUUID(), workspaceId: 'A', text: 'first' }
  const first = rpc('create', intent)
  await started
  assert.match((await rpc('create', intent)).error.message, /Delivery unconfirmed/)
  rejectDispatch(new Error('lost acknowledgement'))
  assert.match((await first).error.message, /Delivery unconfirmed/)
  assert.match((await rpc('create', intent)).error.message, /Delivery unconfirmed/)
  assert.equal(prompts.length, 1)
  assert.equal(sessions.length, 1)
})

for (const status of ['prepared', 'unknown', 'accepted']) test(`a copied ${status} receipt never authorizes replay in its new workspace`, async t => {
  const { spaces, rpc, index, controller, sessions, prompts, mount } = await fixture(t)
  const intent = { workspaceId: 'A', text: 'transfer', requestId: randomUUID() }
  if (status === 'prepared') controller.rename = () => mkdir(index('A'))
  if (status === 'unknown') controller.onDispatch = prompt => { prompts.push(prompt); throw new Error('ack lost') }
  const result = await rpc('create', intent)
  assert.equal(result.ok, status === 'accepted')
  if (status === 'prepared') await rm(index('A'), { recursive: true })
  await cp(join(spaces[0].path, '.quire'), join(spaces[1].path, '.quire'), { recursive: true })
  mount()
  const calls = prompts.length
  let resolved = false
  controller.resolveAgent = () => { resolved = true; throw Error('must not resolve another workspace receipt') }
  const copy = await rpc('create', { ...intent, workspaceId: 'B' })
  assert.equal(copy.ok, false); assert.match(copy.error.message, /another workspace/)
  assert.equal(resolved, false); assert.equal(prompts.length, calls); assert.equal(sessions.length, 1)
})

test('prepared receipt cannot touch an agent whose live workspace no longer matches', async t => {
  const { spaces, rpc, index, controller, sessions, prompts, mount } = await fixture(t)
  const intent = { workspaceId: 'A', text: 'transfer', requestId: randomUUID() }
  controller.rename = () => mkdir(index('A'))
  assert.equal((await rpc('create', intent)).ok, false)
  await rm(index('A'), { recursive: true })
  const origins = join(spaces[0].path, '.quire', 'session-origins')
  await rm(origins, { recursive: true })
  const { agent } = await controller.resolveAgent(sessions[0])
  agent.session.header.cwd = spaces[1].path
  let changed = false
  controller.rename = agent.ctx.tools.restrict = () => { changed = true }
  mount()
  const retry = await rpc('create', intent)
  assert.match(retry.error.message, /cannot verify the session workspace/)
  assert.equal(changed, false); assert.equal(prompts.length, 0); assert.equal(sessions.length, 1)
  await assert.rejects(readdir(origins), { code: 'ENOENT' })
})

test('workspace paging keeps a quiet workspace visible, counts full history and excludes off-page completed requests', async t => {
  const { index, rpc } = await fixture(t)
  const result = (id, i) => ({ id: `r-${i}`, sessionId: `done-${i}`, title: `R${i}`, file: `r-${i}.html`, workspaceId: id, createdAt: i })
  const request = (id, i) => ({ id: `q-${i}`, sessionId: `pending-${i}`, text: `Q${i}`, workspaceId: id, createdAt: i })
  const results = Array.from({ length: 300 }, (_, i) => result('A', i + 1))
  const requests = Array.from({ length: 100 }, (_, i) => request('A', i + 1))
  requests[99].sessionId = results[0].sessionId
  await writeFile(index('A'), JSON.stringify({ version: 1, results, requests }))
  await writeFile(index('B'), JSON.stringify({ version: 1, results: [result('previous-B-id', 0)], requests: [request('previous-B-id', 0)] }))
  const page = (await rpc('state', { workspaceId: 'B', limit: 1 })).value
  assert.equal(page.results[0].workspaceId, 'B')
  assert.equal(page.requests[0].workspaceId, 'B')
  assert.deepEqual(page.workspaces.map(w => [w.resultCount, w.pendingCount]), [[300, 99], [1, 1]])
  const next = (await rpc('state', { workspaceId: 'A', offset: 1, limit: 1 })).value
  assert.deepEqual(next.results.map(r => r.createdAt), [299])
  assert.deepEqual(next.requests.map(r => r.createdAt), [98])
})
