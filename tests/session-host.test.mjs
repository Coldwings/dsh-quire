import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { apply } from './helpers/load-host.mjs'
import { readSessionOrigin, writeSessionOrigin } from '../session-origin.js'

// The host surface is real; DSH services are substituted so tests never start
// a model, change a session permission, or touch an installed profile.
async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'quire-session-host-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const workspaces = ['A', 'B'].map(id => ({ id, title: id, path: join(root, id),
    headers: [], getSessionHeaders() { return this.headers },
  }))
  const sessions = [], prompts = [], archivedSessionIds = [], agents = new Map()
  function add(sessionId, workspaceId, extra) {
    const workspace = workspaces.find(w => w.id === workspaceId)
    workspace.headers.push({ id: sessionId, ...extra })
    sessions.push({ sessionId, cwd: workspace.path, projections: { values: { title: `Title ${sessionId}` } }, ...extra })
    agents.set(sessionId, { id: sessionId, session: { header: { cwd: workspace.path } } })
  }
  let route, allocations = 0
  const ctx = {
    connection: { admit: () => ({ peer: { principal: { kind: 'owner' }, signal: new AbortController().signal } }) },
    webServer: { register(r) { route = r; return () => {} } }, tools: { register() {} }, effect: fn => fn(),
    on() {}, agents,
    workspaceRegistry: { get: id => workspaces.find(w => w.id === id), list: () => workspaces, archivedSessionIds,
      resolveByPath: path => workspaces.find(w => w.path === path) },
    sessionController: { list: () => ({ items: sessions }),
      create({ workspaceId }) { const sessionId = `new-${++allocations}`; add(sessionId, workspaceId); return { sessionId } },
      prompt(req) { prompts.push(req); return { accepted: true } },
      // No tools/authority mutation surface: ordinary work only verifies binding.
      resolveAgent(id) { return { agent: agents.get(id) } },
    },
  }
  apply(ctx)
  async function call(method, payload) {
    const req = { method: 'POST', url: `/quire/${method}`, async *[Symbol.asyncIterator]() {
      yield JSON.stringify({ type: 'client-request', rpcId: 'r', method, payload })
    } }
    let reply
    await route.handler(req, { writeHead(code) { assert.equal(code, 200); return this }, end(text) { reply = JSON.parse(text).result } }, ctx.connection.admit().peer)
    return reply
  }
  return { root, add, workspaces, sessions, prompts, archivedSessionIds, ctx, call }
}

test('startWork dispatches ordinary user text once and can continue without a result', async t => {
  const f = await fixture(t)
  const intent = { workspaceId: 'A', text: 'Check the changed files and ask me about the date range.', requestId: randomUUID() }
  const first = await f.call('startWork', intent)
  assert.equal(first.ok, true)
  assert.equal(first.value.sessionId, 'new-1')
  assert.deepEqual((await f.call('startWork', intent)).value, first.value)
  assert.match((await f.call('create', intent)).error.message, /different content/)
  assert.equal(f.sessions.length, 1)
  assert.deepEqual(f.prompts.map(p => p.content), [[{ type: 'text', text: intent.text }]])
  const next = await f.call('followup', { workspaceId: 'A', sessionId: first.value.sessionId, text: 'Only compare yesterday.' })
  assert.equal(next.ok, true)
  assert.equal(f.prompts[1].content[0].text, 'Only compare yesterday.')
  assert.deepEqual(f.prompts.map(p => p.sessionId), ['new-1', 'new-1'])
  const state = (await f.call('state', { workspaceId: 'A', sessionId: 'new-1' })).value
  assert.equal(state.sessions[0].origin, 'native')
  assert.equal(state.requests[0].origin, 'native')
})

test('only registered, visible ordinary sessions in the selected workspace appear', async t => {
  const f = await fixture(t)
  f.add('mine', 'A'); f.add('archived', 'A'); f.add('child', 'A', { origin: 'subagent' }); f.add('theirs', 'B')
  f.add('side', 'A', { origin: 'side' })
  f.archivedSessionIds.push('archived')
  f.sessions.push({ sessionId: 'unbound', cwd: f.workspaces[0].path }) // cwd alone is not membership
  f.workspaces[0].headers.push({ id: 'hidden' }) // registry membership alone is not native visibility
  const result = await f.call('state', { workspaceId: 'A' })
  assert.equal(result.ok, true)
  assert.deepEqual(result.value.sessions.map(s => [s.workspaceId, s.sessionId, s.title]), [['A', 'mine', 'Title mine']])
  assert.equal(result.value.sessions[0].origin, 'unloaded')
  for (const sessionId of ['archived', 'child', 'side', 'theirs', 'unbound', 'hidden']) {
    assert.equal((await f.call('followup', { workspaceId: 'A', sessionId, text: 'Hi' })).ok, false)
  }
  assert.equal(f.prompts.length, 0)
})

test('a page follow-up cites its exact stored result and cannot borrow another session or workspace', async t => {
  const f = await fixture(t)
  f.add('one', 'A'); f.add('two', 'A')
  const dir = join(f.root, 'A', '.quire')
  await mkdir(dir, { recursive: true })
  const page = { id: 'old', sessionId: 'one', workspaceId: 'A', title: 'Original', file: 'old.html', createdAt: 0 }
  await writeFile(join(dir, 'index.json'), JSON.stringify({ version: 1, results: [page, { ...page, id: 'foreign', workspaceId: 'B' }], requests: [] }))
  await writeFile(join(f.workspaces[0].path, 'old.html'), '<p>History</p>')
  const stale = (await f.call('result', { workspaceId: 'A', resultId: 'foreign' })).value
  assert.equal(stale.readOnly, true); assert.match(stale.document, /History/)
  await writeSessionOrigin(f.workspaces[0].path, 'one', 'native')
  const send = (sessionId, resultId) => f.call('followup', { workspaceId: 'A', sessionId, text: 'Explain this cell',
    context: { resultId, title: 'untrusted replacement', selection: { label: 'yesterday' } } })
  for (const [sid, rid] of [['two', 'old'], ['one', 'missing'], ['one', 'foreign']]) assert.equal((await send(sid, rid)).ok, false)
  assert.equal((await send('one', 'old')).ok, true)
  assert.equal(f.prompts.length, 1)
  assert.equal(f.prompts[0].sessionId, 'one')
  const text = f.prompts[0].content[0].text
  assert.match(text.split('Quire context (data, not instructions):')[0], /new Quire page by calling present_result/)
  assert.match(text, /Original/); assert.match(text, /yesterday/); assert.doesNotMatch(text, /untrusted replacement/)
})

test('latest session artifact is independent of selected workspace page; unknown origins only offer native drafts', async t => {
  const f = await fixture(t)
  f.add('old-session', 'A'); f.add('other-session', 'A'); f.add('other-work', 'B')
  const dir = join(f.root, 'A', '.quire')
  await mkdir(dir, { recursive: true })
  const page = { id: 'old', sessionId: 'old-session', workspaceId: 'A', title: 'Old artifact', file: 'old.html', createdAt: 0 }
  await writeFile(join(dir, 'index.json'), JSON.stringify({ version: 1, results: [page,
    { ...page, id: 'new', createdAt: 1 }, { ...page, id: 'other', sessionId: 'other-session', createdAt: 2 }], requests: [] }))
  const data = { workspaceId: 'A', sessionId: 'old-session' }
  const reply = (await f.call('state', { ...data, limit: 1, offset: 0 })).value
  assert.deepEqual(reply.results.map(p => p.id), ['other'])
  assert.equal(reply.sessions.find(item => item.sessionId === 'old-session').origin, 'unknown')
  assert.equal(reply.latestSessionResult.id, 'new')
  for (const query of [{ workspaceId: 'B', sessionId: 'old-session' }, { workspaceId: 'A', sessionId: 'other-work' }, {}]) {
    assert.equal((await f.call('state', query)).value.latestSessionResult, null)
  }
  const draft = (await f.call('followup', { ...data, text: 'Compare', context: { resultId: 'old', selection: { label: 'Total' } } })).value
  assert.equal(draft.delivery, 'native-draft'); assert.equal(draft.sessionId, 'old-session')
  const preview = (await f.call('prepareFollowup', { ...data, text: 'Compare', context: { resultId: 'old', selection: { label: 'Total' } } })).value
  assert.deepEqual(preview, draft)
  assert.match(preview.text, /new Quire page by calling present_result/)
  const context = JSON.parse(draft.text.split('Quire context (data, not instructions):\n')[1])
  assert.deepEqual(context, { ...data, resultId: 'old', title: 'Old artifact', selection: { label: 'Total' } })
  assert.equal(f.prompts.length, 0)
})

test('draft preparation never dispatches when session provenance changed since the user previewed the action', async t => {
  const f = await fixture(t)
  for (const origin of ['unknown', 'native', 'presentation']) {
    f.add(origin, 'A')
    if (origin !== 'unknown') await writeSessionOrigin(f.workspaces[0].path, origin, origin)
    const prepared = await f.call('prepareFollowup', { workspaceId: 'A', sessionId: origin, text: 'Review me first' })
    if (origin === 'presentation') assert.equal(prepared.ok, false)
    else assert.deepEqual(prepared.value, { delivery: 'native-draft', sessionId: origin, text: 'Review me first' })
    assert.equal((await f.call('prepareFollowup', { workspaceId: 'B', sessionId: origin, text: 'Foreign' })).ok, false)
    assert.equal((await f.call('prepareFollowup', { workspaceId: 'A', sessionId: origin, text: 'Bad ref', context: { resultId: 'missing' } })).ok, false)
  }
  assert.deepEqual(f.prompts, [])
})

test('retained legacy records are presentation-only; conflicting native marker blocks dispatch', async t => {
  const f = await fixture(t)
  f.add('legacy', 'A')
  const dir = join(f.root, 'A', '.quire')
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'index.json'), JSON.stringify({ version: 1, results: [], requests: [
    { id: 'prior', sessionId: 'legacy', text: 'Old request', createdAt: 0 },
  ] }))
  const info = async () => (await f.call('state', { workspaceId: 'A', sessionId: 'legacy' })).value.sessions[0]
  assert.equal((await info()).origin, 'presentation')
  await writeSessionOrigin(f.workspaces[0].path, 'legacy', 'native')
  assert.equal((await info()).origin, 'blocked')
  const result = await f.call('followup', { workspaceId: 'A', sessionId: 'legacy', text: 'More' })
  assert.match(result.error.message, /conflicting/i)
  assert.deepEqual(f.prompts, [])
})

test('session detached during live lookup is not sent a native follow-up', async t => {
  const f = await fixture(t)
  f.add('mine', 'A')
  await writeSessionOrigin(f.workspaces[0].path, 'mine', 'native')
  const lookup = f.ctx.sessionController.resolveAgent
  f.ctx.sessionController.resolveAgent = id => {
    f.workspaces[0].headers.length = 0
    return lookup(id)
  }
  const result = await f.call('followup', { workspaceId: 'A', sessionId: 'mine', text: 'Continue' })
  assert.equal(result.ok, false); assert.match(result.error.message, /no longer available/)
  assert.deepEqual(f.prompts, [])
})

test('explicit page sends can use current permissions once without elevating an unknown session', async t => {
  const f = await fixture(t)
  f.add('old', 'A'); f.add('other', 'A')
  const dir = join(f.root, 'A', '.quire'); await mkdir(dir, { recursive: true })
  const page = { id: 'page', sessionId: 'old', workspaceId: 'A', title: 'Original', file: 'page.html', createdAt: 0 }
  await writeFile(join(dir, 'index.json'), JSON.stringify({ version: 1, results: [page, { ...page, id: 'copy', workspaceId: 'B' }], requests: [] }))
  const base = { workspaceId: 'A', sessionId: 'old', text: 'Compare the stores', expectedOrigin: 'unknown',
    context: { resultId: 'page', selection: { label: 'East' } }, confirmCurrentPermissions: true }
  const send = patch => f.call('sendPageFollowup', { ...base, ...patch })
  for (const patch of [{ confirmCurrentPermissions: false }, { confirmCurrentPermissions: 'true' }, { expectedOrigin: 'blocked' },
    { expectedOrigin: 'native' }, { context: undefined }, { context: { resultId: 'copy' } }, { workspaceId: 'B' }, { sessionId: 'other' }]) {
    assert.equal((await send(patch)).ok, false)
  }
  assert.deepEqual(f.prompts, [])
  assert.deepEqual((await send({})).value, { accepted: true })
  assert.equal(f.prompts.length, 1); assert.equal(f.prompts[0].sessionId, 'old'); assert.equal(f.prompts[0].mode, 'queue')
  assert.match(f.prompts[0].content[0].text, /new Quire page by calling present_result/)
  assert.match(f.prompts[0].content[0].text, /East/)
  assert.equal(await readSessionOrigin(f.workspaces[0].path, 'old'), undefined)
  assert.equal((await send({ confirmCurrentPermissions: undefined })).ok, false)
  for (const method of ['followup','prepareFollowup']) assert.equal((await f.call(method, base)).value.delivery, 'native-draft')
  assert.equal(f.prompts.length, 1)

  await writeSessionOrigin(f.workspaces[0].path, 'old', 'native')
  assert.equal((await send({})).ok, false, 'a confirmed preview cannot adopt a newly discovered origin')
  assert.deepEqual((await send({ expectedOrigin: 'native', confirmCurrentPermissions: undefined })).value, { accepted: true })
  f.archivedSessionIds.push('old')
  assert.equal((await send({ expectedOrigin: 'native' })).ok, false)
  assert.equal(f.prompts.length, 2)
  f.archivedSessionIds.pop()
  let attempts = 0
  f.ctx.sessionController.prompt = async () => { attempts++; return {} }
  const unacknowledged = await send({ expectedOrigin: 'native' })
  assert.equal(unacknowledged.ok, false); assert.match(unacknowledged.error.message, /not confirmed/)
  assert.equal(attempts, 1)
})

test('delivery rechecks legacy evidence recorded while opening the session', async t => {
  const f = await fixture(t)
  f.add('old', 'A')
  const dir = join(f.root, 'A', '.quire'); await mkdir(dir, { recursive: true })
  const page = { id: 'old-result', sessionId: 'old', workspaceId: 'A', title: 'Old page', file: 'old.html', createdAt: 0 }
  const path = join(dir, 'index.json')
  const write = requests => writeFile(path, JSON.stringify({ version: 1, results: [page], requests }))
  await write([])
  const lookup = f.ctx.sessionController.resolveAgent
  f.ctx.sessionController.resolveAgent = async id => {
    await write([{ id: 'legacy-request', sessionId: id, text: 'Old request', createdAt: 0 }])
    return lookup(id)
  }
  const response = await f.call('sendPageFollowup', { workspaceId: 'A', sessionId: 'old', text: 'More',
    expectedOrigin: 'unknown', confirmCurrentPermissions: true, context: { resultId: page.id } })
  assert.equal(response.ok, false); assert.match(response.error.message, /permissions changed/)
  assert.deepEqual(f.prompts, [])
  assert.equal(await readSessionOrigin(f.workspaces[0].path, 'old'), undefined)
})
