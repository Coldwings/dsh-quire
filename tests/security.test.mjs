import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { apply } from './helpers/load-host.mjs'
import { readSessionOrigin, writeSessionOrigin } from '../session-origin.js'

// No network listener, real credentials, DSH profile, model, or live session.
async function fixture(t) {
  const path = await mkdtemp(join(tmpdir(), 'quire-security-'))
  t.after(() => rm(path, { recursive: true, force: true }))
  const workspace = { id: 'w', title: 'Demo', path, getSessionHeaders: () => [{ id: 's' }] }
  const calls = []
  let registered, route, guard, observeSession
  const agent = { id: 's', session: { id: 's', firstLiveSeq: 0, header: { cwd: path, isSeeded: false } },
    followup(msg) { assert.equal(msg.source.kind, 'user'); calls.push(['prompt', 's']) },
    ctx: { tools: {
    restrict(filter) { calls.push(['restrict', filter]); return () => {} },
    getAll(scope) { assert.equal(scope, agent); return [registered] },
    guard(fn) { guard = fn; return () => {} },
  } } }
  const lifetime = new AbortController()
  const owner = { principal: { kind: 'owner' }, signal: lifetime.signal }
  const ctx = {
    connection: { admit: () => ({ peer: owner }) },
    webServer: { register(r) { route = r; return () => {} } },
    tools: { register(def) { registered = def } }, effect: fn => fn(),
    on(event, record) { if (event === 'session/created') observeSession = record },
    agents: { get: () => agent },
    workspaceRegistry: { get: () => workspace, resolveByPath: () => workspace, list: () => [workspace], archivedSessionIds: [] },
    sessionController: {
      create: () => ({ sessionId: agent.id }), resolveAgent: () => ({ agent }), list: () => ({ items: [{ sessionId: 's' }] }),
      rename() {}, prompt(input) { calls.push(['controller-prompt', input.sessionId]) },
    },
  }
  apply(ctx)
  const send = async (method = 'create', payload = { workspaceId: 'w', text: 'Report', requestId: '5096da37-d470-4e30-b433-0e0aa7ac9f30' }) => {
    const res = { writeHead(code) { this.code = code; return this }, end(text) { this.text = text } }
    const req = { method: 'POST', url: '/quire/' + method, async *[Symbol.asyncIterator]() {
      calls.push(['body'])
      yield JSON.stringify({ type: 'client-request', rpcId: 'r', method, payload })
    } }
    assert.equal(route.auth, 'required')
    // Simulate the WebServer boundary: a rejected request never reaches the route.
    let admission
    try { admission = ctx.connection.admit() } catch { /* unavailable verifier */ }
    if (admission?.rejection) res.writeHead(admission.rejection).end('denied by host')
    else await route.handler(req, res, admission?.peer)
    return res
  }
  return { path, ctx, agent, owner, lifetime, calls, send, observeSession, getTool: () => registered, getGuard: () => guard }
}

for (const [name, admit, code] of [
  ['missing verifier', undefined, 503], ['verifier failure', () => { throw Error() }, 503],
  ['missing result', () => undefined, 503], ['incomplete peer', () => ({ peer: {} }), 503],
  ['unavailable', () => ({ rejection: 503 }), 503], ['unauthenticated', () => ({ rejection: 401 }), 401],
  ['forbidden', () => ({ rejection: 403 }), 403],
  ['non-owner', () => ({ peer: { principal: { kind: 'other' }, signal: new AbortController().signal } }), 403],
  ['revoked owner', () => ({ peer: { principal: { kind: 'owner' }, signal: AbortSignal.abort() } }), 401],
]) {
  test(`reject before reading input: ${name}`, async t => {
    const f = await fixture(t)
    f.ctx.connection.admit = admit
    assert.equal((await f.send()).code, code)
    assert.deepEqual(f.calls, [])
  })
}

for (const [name, setup] of [
  ['host resolution error', f => { f.ctx.sessionController.resolveAgent = () => ({ error: 'unavailable' }) }],
  ['incorrect scope', f => { f.ctx.sessionController.resolveAgent = () => ({ agent: { ...f.agent, id: 'another-session' } }) }],
  ['missing restriction', f => { delete f.agent.ctx.tools.restrict }],
  ['failed restriction', f => { f.agent.ctx.tools.restrict = () => { throw Error() } }],
  ['no confirmation', f => { f.agent.ctx.tools.restrict = () => undefined }],
  ['extra local tool', f => { f.agent.ctx.tools.getAll = () => [f.getTool(), { name: 'other' }] }],
  ['shadowed definition', f => { f.agent.ctx.tools.getAll = () => [{ name: 'present_result' }] }],
  ['guard unavailable', f => { delete f.agent.ctx.tools.guard }],
]) {
  test(`no prompt dispatched: ${name}`, async t => {
    const f = await fixture(t)
    setup(f)
    const res = await f.send()
    assert.equal(res.code, 200)
    const { result } = JSON.parse(res.text)
    assert.equal(result.ok, false)
    assert.match(result.error.message, /not sent.*preset/i)
    assert.equal(f.calls.filter(([kind]) => kind === 'prompt').length, 0)
  })
}

test('the route uses the owner admitted by WebServer without authenticating a second time', async t => {
  const f = await fixture(t)
  let admissions = 0
  f.ctx.connection.admit = () => {
    if (++admissions !== 1) throw new Error('The raw request must not be authenticated again')
    return { peer: f.owner }
  }
  const res = await f.send('state', {})
  assert.equal(res.code, 200)
  assert.equal(JSON.parse(res.text).result.ok, true)
  assert.equal(admissions, 1)
})

test('admitted owner and confirmed tools dispatch exactly one presentation prompt', async t => {
  const f = await fixture(t)
  const res = await f.send()
  assert.equal(JSON.parse(res.text).result.ok, true)
  assert.deepEqual(f.calls, [['body'], ['restrict', { allow: ['present_result'] }], ['prompt', 's']])
  assert.equal(f.getGuard()({ definition: f.getTool() }), undefined)
  assert.equal(typeof f.getGuard()({ definition: { name: 'present_result' } }), 'string')
})

test('revoked admission or replaced agent between verification and send stops dispatch', async t => {
  for (const replace of [false, true]) {
    const f = await fixture(t)
    f.ctx.sessionController.rename = () => {
      if (replace) f.ctx.agents.get = () => ({ id: 's' })
      else f.lifetime.abort()
    }
    const res = await f.send()
    if (replace) assert.equal(JSON.parse(res.text).result.ok, false)
    else assert.equal(res.code, 401)
    assert.equal(f.calls.some(([name]) => name.includes('prompt')), false)
  }
})

test('a restricted page follow-up requests a new artifact on the verified agent', async t => {
  const f = await fixture(t)
  await writeSessionOrigin(f.path, 's', 'presentation')
  const { resultId } = await f.getTool().execute({ title: 'Comparison', html: '<p>Demo</p>' }, { agent: f.agent })
  const delivered = []
  f.agent.followup = message => delivered.push(message.content[0].text)
  const response = await f.send('followup', { workspaceId: 'w', sessionId: 's', text: 'Explain the gap', context: { resultId } })
  assert.equal(JSON.parse(response.text).result.value.accepted, true)
  assert.equal(delivered.length, 1)
  assert.match(delivered[0], /new Quire page by calling present_result/)
  assert.match(delivered[0], /Comparison/)
  const payload = { workspaceId: 'w', sessionId: 's', text: 'Show a breakdown', context: { resultId } }
  const stale = await f.send('sendPageFollowup', { ...payload, expectedOrigin: 'unknown', confirmCurrentPermissions: true })
  assert.equal(JSON.parse(stale.text).result.ok, false)
  const inline = await f.send('sendPageFollowup', { ...payload, expectedOrigin: 'presentation' })
  assert.equal(JSON.parse(inline.text).result.value.accepted, true)
  assert.equal(delivered.length, 2)
  assert.equal(f.calls.some(([kind]) => kind === 'controller-prompt'), false)
})

test('presentation follow-up on a resumed agent must obtain fresh restrictions', async t => {
  const f = await fixture(t)
  await writeSessionOrigin(f.path, 's', 'presentation')
  delete f.agent.ctx.tools.guard
  const reply = await f.send('followup', { workspaceId: 'w', sessionId: 's', text: 'More' })
  assert.equal(JSON.parse(reply.text).result.ok, false)
  assert.match(JSON.parse(reply.text).result.error.message, /verify presentation-only/)
  assert.equal(f.calls.some(([name]) => name.includes('prompt')), false)
})

test('unknown provenance is not treated as native; a confirmed native origin preserves host policy', async t => {
  const f = await fixture(t)
  const payload = { workspaceId: 'w', sessionId: 's', text: 'More' }
  assert.deepEqual(JSON.parse((await f.send('followup', payload)).text).result.value,
    { delivery: 'native-draft', sessionId: 's', text: 'More' })
  assert.equal(f.calls.some(([name]) => name.includes('prompt')), false)
  f.observeSession(f.agent.session)
  await f.getTool().execute({ title: 'Example', html: '<p>Demo</p>' }, { agent: f.agent })
  assert.equal(await readSessionOrigin(f.path, 's'), 'native')
  assert.equal(JSON.parse((await f.send('followup', payload)).text).result.ok, true)
  assert.deepEqual(f.calls, [['body'], ['body'], ['controller-prompt', 's']])
})

test('metadata recovery never promotes a known presentation session to native', async t => {
  const f = await fixture(t)
  f.observeSession(f.agent.session)
  assert.equal(JSON.parse((await f.send()).text).result.ok, true)
  const dir = join(f.path, '.quire', 'session-origins')
  const [name] = await readdir(dir)
  const marker = join(dir, name)
  await rm(marker)
  await f.getTool().execute({ title: 'Another', html: '<p>Demo</p>' }, { agent: f.agent })
  assert.equal(await readSessionOrigin(f.path, 's'), 'presentation')
  // Simulate conflicting restored provenance: the retained request still binds.
  await rm(marker)
  await writeSessionOrigin(f.path, 's', 'native')
  const reply = await f.send('followup', { workspaceId: 'w', sessionId: 's', text: 'More' })
  assert.match(JSON.parse(reply.text).result.error.message, /conflicting/i)
  assert.equal(f.calls.some(([kind]) => kind === 'controller-prompt'), false)
})
