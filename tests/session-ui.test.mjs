import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

// Exercise the shipped slot registrations against small owner-supplied slot
// props. The transcript, approval transport and editor remain DSH's, not mocks
// of those implementations masquerading as a live DSH integration test.
function setup() {
  const entries = new Map(), nav = [], pending = new Map()
  const components = []
  const h = (type, props, ...children) => ({ type, props, children })
  // WorkContent uses one hook of each kind to track the event observation.
  let observed = '', deps = [], clean
  const react = { Fragment: Symbol(), createElement: h, useSyncExternalStore: (_, snapshot) => snapshot(),
    useState: () => [observed, value => { observed = value }], useEffect: (fn, next) => {
      if (next.length !== deps.length || next.some((d, i) => d !== deps[i])) { clean?.(); deps = next; clean = fn() }
    },
  }
  const loader = { load({ factory }) { factory(() => react).apply({
    effect() {}, locale: { bind: () => k => k }, layout: { selectPanel: id => nav.push(id) },
    slots: { inject: (_, callback) => callback(), register: (definition, component) => entries.set(definition.name, { definition, component }) },
    uiSession: { pendingInteractions: { subscribe() {}, getSnapshot: () => pending } },
  }) } }
  vm.runInNewContext(readFileSync(new URL('../client.js', import.meta.url), 'utf8'), { window: { __ModuleLoader__: loader } })
  function render(overrides = {}) {
    const session = { sessionId: 'B', openState: 'open', running: true }, summary = { blank: false, updatedAt: 5 }
    const props = { sessionId: 'B', useSession: fn => fn(session), useConversation: fn => fn({ activeTargets: new Set() }),
      useSessions: fn => fn({ byId: { B: summary } }), useSessionRetainInfo: () => ({ retainedBy: { quire: 1 } }),
      renderFactorySlot: (...args) => { components.push(args); return h('native') }, ...overrides }
    return entries.get('quire.work').component(props)
  }
  return { entries, render, nav, pending, components }
}

test('conversation is a strict SessionProvider child and uses the embedded native Chat and composer', () => {
  const { entries, render, components } = setup()
  assert.equal(entries.get('main').definition.children['quire.work'].scope, 'session')
  render(); assert.equal(components.length, 1)
  const [name, params, local] = components[0]
  assert.equal(name, 'conversation.content'); assert.equal(params.variant, 'embedded'); assert.equal(params.phase, 'active')
  const chat = local.slots.views({ renderSlot: (name, owner) => [name, owner.view] })
  assert.deepEqual(chat, ['conversation.session', 'chat'])
})

test('an ordinary reply or approval while reading only offers user-controlled navigation', () => {
  const { render, components, pending } = setup(); let opened = 0, notify, change
  const events = { subscribe(fn) { notify = fn; return () => { notify = null } }, getSnapshot: () => ({ change }) }
  const props = { page: 'old', events, onConversation: () => opened++ }
  assert.equal(render(props), null)
  const entries = [{ event: { type: 'assistant/message' } }]
  for (change of [{ kind: 'prepend', entries }, { kind: 'replace', entries }, { kind: 'settle-assistant' }, { kind: 'append', entries: [{ event: { type: 'user/message' } }] }]) {
    notify(); assert.equal(render(props), null)
  }
  for (const reason of ['settled', 'append', 'approval']) {
    if (reason === 'approval') pending.set('B', { key: '42' })
    else { change = reason === 'settled' ? { kind: 'settle-assistant', entry: entries[0] } : { kind: 'append', entries }; notify() }
    const tree = render(props)
    assert.equal(tree.children[0].type, 'button'); assert.equal(opened, 0); assert.equal(components.length, 0)
    tree.children[0].props.onClick(); assert.equal(opened, 1); opened = 0
    render({ ...props, page: 'another page' }); render(props)
  }
})

test('native draft handoff only on explicit click, collapses selection and never submits', () => {
  let inserted = null, done = null
  const actions = { captureInsertion: () => ({ start: 1, end: 4, draftRev: 8 }), insertText: (text, span) => { inserted = { text, ...span }; return true }, submit() { assert.fail('unrequested submission') } }
  const tree = setup().render({ page: 'old', transfer: 'question + old result reference', inputActions: actions, onTransferred: value => { done = value } })
  assert.equal(inserted, null); tree.children[1].props.onClick()
  assert.deepEqual(inserted, { text: '\nquestion + old result reference', start: 4, end: 4, draftRev: 8 }); assert.equal(done, true)
})

test('mobile pending input adds an accessible activity indicator, not another navigation row', () => {
  const { render, pending } = setup()
  const props = { mobile: true, page: 'old', onConversation() { assert.fail('no unsolicited navigation') } }
  const initial = render(props).children[0]
  assert.equal(initial.props.role, 'status'); assert.equal(initial.props.id, 'quire-chat-activity'); assert.equal(initial.children[0], '')
  assert.ok(!initial.props.className.includes('quire-mobile-activity'))
  pending.set('B', { key: '42' })
  const tree = render(props)
  assert.equal(tree.props.className, 'quire-sr-only'); assert.equal(tree.children[0].props.role, 'status')
  assert.ok(tree.children[0].props.className.includes('quire-mobile-activity'))
  assert.equal(tree.children[0].type, 'span'); assert.equal(tree.children[0].props.id, 'quire-chat-activity')
  assert.equal(tree.children[0].children[0], 'needsInput')
})

test('do not mount a duplicate editable root while same session is held in native sidebar chat', () => {
  const { render, components } = setup()
  assert.equal(render({ useSessionRetainInfo: () => ({ retainedBy: { sidebarChat: 1 } }) }).children[0].children[0], 'editorInSidebar')
  assert.equal(components.length, 0)
})

test('header entry continues only a known workspace member, and only on click', () => {
  const { entries, nav } = setup(); const header = entries.get('conversation.session.header.actions').component
  const props = { sessionId: 'B', useSessions: fn => fn({ byId: { B: {} } }), useWorkspaces: fn => fn({ archivedSessionIds: [], items: [{ workspaceId: 'w', sessionIds: ['B'] }] }) }
  const button = header(props); assert.deepEqual(nav, []); button.props.onClick(); assert.deepEqual(nav, ['quire'])
  assert.equal(header({ ...props, useWorkspaces: fn => fn({ archivedSessionIds: ['B'], items: [] }) }), null)
})
