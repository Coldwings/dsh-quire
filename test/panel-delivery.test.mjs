import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { webcrypto } from 'node:crypto'
import vm from 'node:vm'

// Render the shipped module, not a copy of its callbacks. Drive events through
// the rendered props. RPC completion order and the 2s poll are deterministic.
// This hook runner tests panel state transitions, not browser layout or React.
const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const records = [['w1', 'a'], ['w1', 'b'], ['w2', 'a']].map(([workspaceId, id]) => ({
  workspaceId, id, title: `${workspaceId}/${id}`, sessionId: `${workspaceId}-${id}`,
}))
function stateFor({ workspaceId, offset, limit }) {
  const workspaces = ['w1', 'w2'].map(id => ({ id, title: id, resultCount: records.filter(r => r.workspaceId === id).length }))
  const results = records.filter(r => r.workspaceId === workspaceId).slice(offset, offset + limit)
  const sessions = records.filter(r => r.workspaceId === workspaceId).map(({ sessionId, workspaceId }) => ({ sessionId, workspaceId, origin: 'native' }))
  return { workspaces, results, sessions, requests: [] }
}

async function mount({ page = stateFor, deferState = () => false, width = 1280 } = {}) {
  let Panel, tree, cursor, dirty = true
  const slots = [], effects = [], pending = [], timers = new Set(), listeners = new Map()
  let stateCalls = 0
  const memo = (fn, deps) => {
    const i = cursor++
    if (!slots[i] || deps.some((d, j) => !Object.is(d, slots[i].deps[j]))) slots[i] = { value: fn(), deps }
    return slots[i].value
  }
  const react = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat(Infinity) }),
    Fragment: Symbol(), useMemo: memo, useCallback: (fn, deps) => memo(() => fn, deps),
    useRef: value => memo(() => ({ current: value }), []),
    useEffect(fn, deps) {
      const i = cursor++
      if (slots[i] && !deps.some((d, j) => !Object.is(d, slots[i].deps[j]))) return
      const prior = slots[i]
      effects.push(() => { prior?.cleanup?.(); slots[i] = { cleanup: fn(), deps } })
    },
    useState(initial) {
      const i = cursor++
      if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial
      return [slots[i], next => {
        const value = typeof next === 'function' ? next(slots[i]) : next
        if (!Object.is(slots[i], value)) { slots[i] = value; dirty = true }
      }]
    },
  }
  const ctx = {
    effect() {}, locale: { bind: () => key => key },
    slots: { inject: (_, callback) => callback(), register: ({ name }, component) => { if (name === 'main') Panel = component } },
    connection: { rpc: { call: (_, method, payload) => new Promise((resolve, reject) => {
      if (method === 'state') {
        stateCalls++
        if (!deferState(payload)) { resolve({ ok: true, value: page(payload) }); return }
      }
      pending.push({ method, payload, ok: value => resolve({ ok: true, value }), fail: () => reject(new Error('delivery failed')) })
    }) } },
  }
  const window = {
    __ModuleLoader__: { load: ({ factory }) => factory(() => react).apply(ctx) },
    matchMedia: () => ({ matches: width <= 760, addEventListener() {}, removeEventListener() {} }),
    addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name),
  }
  vm.runInNewContext(source, { window, Error, crypto: webcrypto, localStorage: { getItem: () => 'w1', setItem() {} },
    setTimeout: (fn, ms) => { const t = { fn, ms }; timers.add(t); return t }, clearTimeout: t => timers.delete(t),
  })
  function render() {
    while (dirty) { dirty = false; cursor = 0; tree = Panel(); effects.splice(0).forEach(fn => fn()) }
  }
  async function flush() { await new Promise(resolve => setImmediate(resolve)); render() }
  function elements(node = tree) {
    return node && typeof node === 'object' ? [node, ...node.children.flatMap(elements)] : []
  }
  function pick(type, match = () => true) {
    render()
    const found = elements().find(n => n.type === type && match(n))
    assert.ok(found, `missing ${type}`)
    return found
  }
  function take(method) {
    const i = pending.findIndex(call => call.method === method)
    assert.notEqual(i, -1, `missing ${method} RPC`)
    return pending.splice(i, 1)[0]
  }
  render(); await flush()
  assert.equal(pending.length, 0, 'opening the panel must not implicitly fetch a result')
  return {
    flush, pick, take,
    open(id) { pick('button', n => n.props.key === id).props.onClick(); render(); return take('result') },
    async workspace(id) { pick('select').props.onChange({ target: { value: id } }); render(); await flush() },
    draft() { return pick('textarea', n => n.props.placeholder === 'followUpPlaceholder').props },
    send() { const button = pick('button', n => n.children.includes('send')); assert.equal(button.props.disabled, false); button.props.onClick(); render(); return take('followup') },
    select(label) { this.message({ kind: 'select', label }) },
    message(payload) {
      const frame = pick('iframe').props.ref; frame.current ||= { contentWindow: {} }
      listeners.get('message')({ source: frame.current.contentWindow, data: { source: 'quire', ...payload } }); render()
      for (const t of [...timers].filter(t => !t.ms)) { timers.delete(t); t.fn() }
    },
    has(text) { render(); return elements().some(node => node.children.includes(text)) },
    async poll() { const before = stateCalls; const t = [...timers].find(t => t.ms === 2000); assert.ok(t); timers.delete(t); await t.fn(); await flush(); assert.equal(stateCalls, before + 1) },
  }
}

for (const width of [320, 390]) test(`phone header at ${width}: compact navigation, secondary actions behind disclosure`, async () => {
  const longTitle = 'Long result title '.repeat(12), longSession = 'Long session description '.repeat(8)
  const p = await mount({ width, page(payload) {
    const state = stateFor(payload)
    return { ...state, results: state.results.map(r => ({ ...r, title: longTitle })), sessions: state.sessions.map(s => ({ ...s, title: longSession })) }
  } })
  p.open('a').ok({ document: 'demo page' }); await p.flush()
  const header = p.pick('div', n => n.props.className === 'quire-detail-head')
  const [back, heading, chat, more] = header.children.filter(Boolean)
  assert.equal(back.props['aria-label'], 'back'); assert.deepEqual(heading.children.filter(Boolean).map(n => n.type), ['h2'])
  assert.equal(heading.children[0].children[0], longTitle)
  assert.deepEqual(chat.children, ['shortChat']); assert.equal(chat.props['aria-label'], undefined, 'voice-control label matches visible text')
  assert.equal(chat.props['aria-describedby'], 'quire-chat-activity'); assert.equal(more.type, 'details'); assert.ok(!more.props.open)
  assert.equal(more.children[0].type, 'summary'); assert.equal(more.children[0].props['aria-label'], 'pageDetails')
  const inside = more.children[1].children.filter(Boolean)
  assert.ok(inside.some(n => n.children.includes(`session: ${longSession}`))); assert.ok(inside.some(n => n.children.includes('nativePermissions')))
  const disclosure = { open: true, contains: () => false }
  more.props.onBlur({ currentTarget: disclosure, relatedTarget: null }); assert.equal(disclosure.open, true)
  more.props.onBlur({ currentTarget: disclosure, relatedTarget: {} }); assert.equal(disclosure.open, false)
  assert.equal(p.pick('iframe').props.srcDoc, 'demo page')
  chat.props.onClick(); await p.flush(); assert.equal(p.pick('h2', n => n.props.title === longSession).children[0], longSession)
})

for (const lateFirst of [true, false]) for (const staleFails of [true, false]) {
  test(`two result reads: first resolves last=${lateFirst}, first rejects=${staleFails}`, async () => {
    const p = await mount(), first = p.open('a'), second = p.open('b')
    const finishA = () => staleFails ? first.fail() : first.ok({ document: 'page A' })
    const finishB = () => second.ok({ document: 'page B' })
    for (const finish of lateFirst ? [finishB, finishA] : [finishA, finishB]) { finish(); await p.flush() }
    assert.equal(p.pick('iframe').props.srcDoc, 'page B'); assert.equal(p.has('delivery failed'), false)
    p.select('south'); p.draft().onChange({ target: { value: 'Compare?' } })
    const call = p.send(); assert.equal(call.payload.workspaceId, 'w1'); assert.equal(call.payload.sessionId, 'w1-b')
    assert.equal(call.payload.context.resultId, 'b'); assert.equal(call.payload.context.selection.label, 'south')
  })
}

test('switching workspace invalidates an old read even with identical result IDs', async () => {
  const p = await mount(), first = p.open('a'); await p.workspace('w2'); const second = p.open('a')
  assert.equal(second.payload.workspaceId, 'w2'); second.ok({ document: 'w2/a' }); await p.flush()
  first.ok({ document: 'w1/a' }); await p.flush()
  assert.equal(p.pick('iframe').props.srcDoc, 'w2/a')
})

test('failed follow-up and its draft survive successful polling until a retry is acknowledged', async () => {
  const p = await mount(); p.open('a').ok({ document: 'A' }); await p.flush()
  p.draft().onChange({ target: { value: 'why?' } }); const call = p.send()
  assert.equal(p.has('sent'), false); call.fail(); await p.flush(); await p.poll()
  assert.equal(p.has('sent'), false); assert.equal(p.has('delivery failed'), true); assert.equal(p.draft().value, 'why?')
  p.draft().onChange({ target: { value: 'updated retry' } })
  assert.equal(p.has('delivery failed'), true)
  p.send().ok({ accepted: true }); await p.flush()
  assert.equal(p.has('sent'), true); assert.equal(p.has('delivery failed'), false); assert.equal(p.draft().value, '')
  p.draft().onChange({ target: { value: 'another question' } }); assert.equal(p.has('sent'), false)
})

for (const fails of [true, false]) test(`late follow-up result stays with its origin (reject=${fails})`, async () => {
  const p = await mount(); p.open('a').ok({ document: 'w1/a' }); await p.flush()
  p.select('old selection'); p.draft().onChange({ target: { value: 'one' } }); const call = p.send()
  p.draft().onChange({ target: { value: 'edited while sending' } })
  await p.workspace('w2'); p.open('a').ok({ document: 'w2/a' }); await p.flush()
  assert.equal(p.draft().value, ''); p.select('new selection'); p.draft().onChange({ target: { value: 'two' } })
  fails ? call.fail() : call.ok({ accepted: true }); await p.flush()
  assert.equal(p.draft().value, 'two'); assert.equal(p.has('delivery failed'), false); assert.equal(p.has('sent'), false)
  const sentB = p.send(); assert.equal(sentB.payload.context.selection.label, 'new selection'); assert.equal(sentB.payload.sessionId, 'w2-a')
  await p.workspace('w1'); p.open('a').ok({ document: 'w1/a' }); await p.flush()
  assert.equal(p.draft().value, 'edited while sending'); assert.equal(p.has('delivery failed'), fails)
  const retry = p.send(); assert.equal(retry.payload.sessionId, 'w1-a'); assert.equal(retry.payload.context.selection.label, 'old selection')
})

test('startWork retries the same intention with its UUID until explicitly discarded', async () => {
  const p = await mount()
  const type = value => p.pick('textarea', n => n.props.placeholder === 'workPlaceholder').props.onChange({ target: { value } })
  const run = () => { p.pick('button', n => n.children.includes('startWork')).props.onClick(); return p.take('startWork') }
  type('work'); const first = run(); first.fail(); await p.flush()
  assert.match(first.payload.requestId, /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/)
  await p.poll(); assert.equal(p.has('delivery failed'), true)
  const retry = run(); assert.equal(retry.payload.requestId, first.payload.requestId); retry.fail(); await p.flush()
  p.pick('button', n => n.children.includes('discard')).props.onClick(); await p.flush()
  assert.throws(() => p.take('startWork'), /missing startWork RPC/)
  type('work'); const fresh = run(); assert.notEqual(fresh.payload.requestId, first.payload.requestId)
  fresh.ok({ sessionId: 'new', delivery: 'accepted' }); await p.flush(); assert.equal(p.has('discard'), false)
})

test('moving between workspaces preserves both the unsent work text and its retry identity', async () => {
  const p = await mount()
  const input = () => p.pick('textarea', n => n.props.placeholder === 'workPlaceholder').props
  const run = () => { p.pick('button', n => n.children.includes('startWork')).props.onClick(); return p.take('startWork') }
  input().onChange({ target: { value: 'audit A' } }); const a = run(); a.fail(); await p.flush()
  await p.workspace('w2'); assert.equal(input().value, ''); input().onChange({ target: { value: 'audit B' } })
  await p.workspace('w1'); assert.equal(input().value, 'audit A'); const retry = run()
  assert.equal(retry.payload.workspaceId, 'w1'); assert.equal(retry.payload.requestId, a.payload.requestId)
  retry.fail(); await p.flush(); await p.workspace('w2'); assert.equal(input().value, 'audit B')
  const b = run(); assert.equal(b.payload.workspaceId, 'w2'); assert.notEqual(b.payload.requestId, a.payload.requestId)
})

test('an iframe suggestion cannot steal focus, change a draft or send until the reader acts', async () => {
  const p = await mount(); p.open('a').ok({ document: 'A' }); await p.flush()
  let focusCalls = 0
  p.draft().ref.current = { focus() { focusCalls++ } }
  p.select('original'); p.draft().onChange({ target: { value: 'My question' } })
  p.message({ kind: 'ask', question: 'A suggested question', data: { label: 'suggested selection' } })
  assert.equal(p.draft().value, 'My question'); assert.equal(focusCalls, 0); assert.equal(p.has('selected: original'), true)
  assert.throws(() => p.take('followup'), /missing followup RPC/)
  p.pick('button', n => n.children.some(s => typeof s === 'string' && s.includes('A suggested question'))).props.onClick()
  assert.equal(p.draft().value, 'My question\nA suggested question'); assert.equal(p.has('selected: suggested selection'), true)
  assert.throws(() => p.take('followup'), /missing followup RPC/)
  assert.equal(p.send().payload.text, 'My question\nA suggested question')
})

test('workspace counts are independent of rows and a late page cannot replace a newer workspace selection', async () => {
  const summary = [{ id: 'w1', title: 'Busy', resultCount: 300, pendingCount: 100 }, { id: 'w2', title: 'Quiet', resultCount: 1, pendingCount: 1 }]
  const initial = { ...stateFor({ workspaceId: 'w1', offset: 0, limit: 1 }), workspaces: summary }
  const p = await mount({ page: () => initial, deferState: q => q.workspaceId === 'w2' || q.offset > 0 })
  assert.equal(p.has('Busy (300)'), true); assert.equal(p.has('Quiet (1)'), true); assert.equal(p.has('300'), true)
  p.pick('button', n => n.children.includes('next')).props.onClick(); await p.flush()
  const stale = p.take('state'); assert.equal(stale.payload.offset, 30); assert.equal(stale.payload.limit, 30); assert.equal(stale.payload.workspaceId, 'w1')
  await p.workspace('w2'); const scoped = p.take('state'); assert.equal(scoped.payload.workspaceId, 'w2'); assert.equal(scoped.payload.offset, 0)
  scoped.ok({ ...initial, results: [records[2]], requests: [{ workspaceId: 'w2', sessionId: 'pending-b', id: 'pending-b', text: 'Quiet task' }] }); await p.flush()
  stale.ok(initial); await p.flush()
  assert.equal(p.has('w2/a'), true); assert.equal(p.has('Quiet task'), true); assert.equal(p.has('1'), true); assert.equal(p.has('next'), false)
})
