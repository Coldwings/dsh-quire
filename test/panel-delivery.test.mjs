import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

// Render the shipped module, not a copy of its callbacks. Drive events through
// the rendered props. RPC completion order and the 2s poll are deterministic.
// This hook runner tests panel state transitions, not browser layout or React.
const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const records = [['w1', 'a'], ['w1', 'b'], ['w2', 'a']].map(([workspaceId, id]) => ({
  workspaceId, id, title: `${workspaceId}/${id}`, sessionId: `${workspaceId}-${id}`,
}))
const state = { workspaces: ['w1', 'w2'].map(id => ({ id, title: id })), results: records, sessions: [], requests: [] }

async function mount() {
  let Panel, tree, cursor, dirty = true
  const slots = [], effects = [], pending = [], timers = [], listeners = new Map()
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
      pending.push({ method, payload, ok: value => resolve({ ok: true, value }), fail: () => reject(new Error('delivery failed')) })
    }) } },
  }
  const window = {
    __ModuleLoader__: { load: ({ factory }) => factory(() => react).apply(ctx) },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name),
  }
  vm.runInNewContext(source, { window, Error, localStorage: { getItem: () => 'w1', setItem() {} },
    setTimeout: (fn, ms) => timers.push({ fn, ms }), clearTimeout() {},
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
  render(); take('state').ok(state); await flush()
  return {
    flush, pick, take,
    open(id) { pick('button', n => n.props.key === id).props.onClick(); render(); return take('result') },
    workspace(id) { pick('select').props.onChange({ target: { value: id } }); render(); return take('result') },
    draft() { return pick('textarea', n => n.props.placeholder === 'followUpPlaceholder').props },
    send() { const button = pick('button', n => n.children.includes('send')); assert.equal(button.props.disabled, false); button.props.onClick(); render(); return take('followup') },
    select(label) {
      const frame = pick('iframe').props.ref; frame.current = { contentWindow: {} }
      listeners.get('message')({ source: frame.current.contentWindow, data: { source: 'quire', kind: 'select', label } }); render()
    },
    has(text) { render(); return elements().some(node => node.children.includes(text)) },
    async poll() { const i = timers.findIndex(t => t.ms === 2000); assert.notEqual(i, -1); timers.splice(i, 1)[0].fn(); take('state').ok(state); await flush() },
  }
}

for (const lateFirst of [true, false]) for (const staleFails of [true, false]) {
  test(`two result reads: first resolves last=${lateFirst}, first rejects=${staleFails}`, async () => {
    const p = await mount(), first = p.take('result'), second = p.open('b')
    const finishA = () => staleFails ? first.fail() : first.ok({ document: 'page A' })
    const finishB = () => second.ok({ document: 'page B' })
    for (const finish of lateFirst ? [finishB, finishA] : [finishA, finishB]) { finish(); await p.flush() }
    assert.equal(p.pick('iframe').props.srcDoc, 'page B'); assert.equal(p.has('delivery failed'), false)
    p.select('south'); p.draft().onChange({ target: { value: 'Compare?' } })
    const call = p.send(); assert.equal(call.payload.sessionId, 'w1-b')
    assert.equal(call.payload.context.resultId, 'b'); assert.equal(call.payload.context.selection.label, 'south')
  })
}

test('switching workspace invalidates an old read even with identical result IDs', async () => {
  const p = await mount(), first = p.take('result'), second = p.workspace('w2')
  second.ok({ document: 'w2/a' }); first.ok({ document: 'w1/a' }); await p.flush()
  assert.equal(p.pick('iframe').props.srcDoc, 'w2/a')
})

test('failed follow-up and its draft survive successful polling until a retry is acknowledged', async () => {
  const p = await mount(); p.take('result').ok({ document: 'A' }); await p.flush()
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
  const p = await mount(); p.take('result').ok({ document: 'w1/a' }); await p.flush()
  p.select('old selection'); p.draft().onChange({ target: { value: 'one' } }); const call = p.send()
  p.draft().onChange({ target: { value: 'edited while sending' } })
  p.workspace('w2').ok({ document: 'w2/a' }); await p.flush()
  assert.equal(p.draft().value, ''); p.select('new selection'); p.draft().onChange({ target: { value: 'two' } })
  fails ? call.fail() : call.ok({ accepted: true }); await p.flush()
  assert.equal(p.draft().value, 'two'); assert.equal(p.has('delivery failed'), false); assert.equal(p.has('sent'), false)
  const sentB = p.send(); assert.equal(sentB.payload.context.selection.label, 'new selection'); assert.equal(sentB.payload.sessionId, 'w2-a')
  p.workspace('w1').ok({ document: 'w1/a' }); await p.flush()
  assert.equal(p.draft().value, 'edited while sending'); assert.equal(p.has('delivery failed'), fails)
  const retry = p.send(); assert.equal(retry.payload.sessionId, 'w1-a'); assert.equal(retry.payload.context.selection.label, 'old selection')
})
