/**
 * Quire — browser half.
 *
 * A global main panel plus a left-sidebar entry. The panel talks to the Host
 * half over the authenticated `/quire` loopback channel; result pages render in
 * an opaque-origin iframe and report selection, questions, and action requests
 * through the `host.*` bridge.
 */
window.__ModuleLoader__.load({
  id: 'dsh-quire',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React
    const NS = 'quire'
    const PANEL_ID = 'quire'
    const RPC = '/quire'
    const resultKey = record => record && JSON.stringify([record.workspaceId, record.id])
    const emptyComposer = { draft: '', context: null, revision: 0, sending: false, sent: false, error: '' }

    const DICT = {
      zh: {
        panel: '页集',
        newRequest: '新建请求',
        requestPlaceholder: '要一份报告、一个看板、一次对比，或任何值得做成可交互页面的东西……',
        run: '运行',
        running: '进行中',
        workspace: '工作区',
        allWorkspaces: '全部工作区',
        noWorkspaces: '还没有工作区。请先在 DSH 中添加一个工作区。',
        results: '结果',
        showMore: '显示更多',
        discardAttempt: '放弃此次重试，另起请求',
        unconfirmed: '状态未确认，请查看原会话',
        notDispatched: '尚未派发',
        noResults: '还没有结果',
        noResultsHint: '发起一个请求。执行者会用 present_result 工具发布一张可交互页面。',
        resultsElsewhere: '其他工作区有结果：{workspace}，可在上方切换。',
        openSession: '打开会话',
        followUp: '继续追问',
        followUpPlaceholder: '针对这页提问，或描述你想要的修改……',
        send: '发送',
        selected: '已选',
        clear: '清除',
        back: '返回',
        loading: '加载中……',
        requestStarted: '请求已开始，结果会出现在这里。',
        sent: '已发送，等待下一个结果……',
        error: '出了问题',
        session: '会话',
        result: '结果',
        emptyTitle: '结果不只是用来读的',
        emptyBody: '页集给会话一个地方，发布你真的能操作的报告或界面。从上面的请求开始。',
        workspaceMissing: '这个工作区已不在注册列表中。',
        pageMissing: '这个结果已不可用。',
        noResult: '会话已结束，但没有发布结果',
        refresh: '刷新',
        dismiss: '移除',
      },
      en: {
        panel: 'Quire',
        newRequest: 'New request',
        requestPlaceholder: 'Ask for a report, a dashboard, a comparison, or anything that deserves an interactive page…',
        run: 'Run',
        running: 'Running',
        workspace: 'Workspace',
        allWorkspaces: 'All workspaces',
        noWorkspaces: 'No workspaces yet. Add a workspace in DSH first.',
        results: 'Results',
        showMore: 'Show more',
        discardAttempt: 'Discard retry and start a new request',
        unconfirmed: 'Status unconfirmed; inspect the session',
        notDispatched: 'Not dispatched',
        noResults: 'No results yet',
        noResultsHint: 'Start a request. The agent will publish an interactive page with the present_result tool.',
        resultsElsewhere: 'Results are available in {workspace}; switch workspaces above.',
        openSession: 'Open session',
        followUp: 'Follow up',
        followUpPlaceholder: 'Ask a question about this page, or describe the change you want…',
        send: 'Send',
        selected: 'Selected',
        clear: 'Clear',
        back: 'Back',
        loading: 'Loading…',
        requestStarted: 'Request started. The result will appear here.',
        sent: 'Sent. Waiting for the next result…',
        error: 'Something went wrong',
        session: 'Session',
        result: 'Result',
        emptyTitle: 'Results that can be used, not just read',
        emptyBody: 'Quire gives a session a place to publish a report or an interface you can actually operate. Start with a request above.',
        workspaceMissing: 'The workspace is no longer registered.',
        pageMissing: 'This result is no longer available.',
        noResult: 'The session ended without publishing a result',
        refresh: 'Refresh',
        dismiss: 'Dismiss',
      },
    }

    const CSS = `
.quire-root{height:100%;min-height:0;display:flex;flex-direction:column;box-sizing:border-box;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#1f2328);font:inherit;overflow:hidden}
.quire-root *{box-sizing:border-box}
.quire-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;padding:calc(16px + var(--dsh-frame-top-clearance,0px)) clamp(18px,3vw,32px) 14px;border-bottom:1px solid var(--dsw-alias-border-l2,#e6e8eb);background:var(--dsw-alias-bg-base,#fff)}
.quire-brand{font:600 20px/1.2 var(--dsw-font-family,inherit);letter-spacing:-.01em}
.quire-sub{color:var(--dsw-alias-label-secondary,#667085);font-size:12px;margin-top:4px}
.quire-head-right{display:flex;align-items:center;gap:10px;color:var(--dsw-alias-label-secondary,#667085);font-size:12px;min-width:0}
.quire-body{flex:1;min-height:0;display:grid;grid-template-columns:minmax(250px,330px) minmax(0,1fr)}
.quire-left{min-height:0;display:flex;flex-direction:column;border-right:1px solid var(--dsw-alias-border-l2,#e6e8eb);background:var(--dsw-alias-bg-layer-1,#f7f8f9)}
.quire-compose{padding:14px 14px 12px;border-bottom:1px solid var(--dsw-alias-border-l2,#e6e8eb);display:flex;flex-direction:column;gap:8px}
.quire-label{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,#667085)}
.quire-row{display:flex;gap:8px;min-width:0}
.quire-select,.quire-textarea{width:100%;min-width:0;border:1px solid var(--dsw-alias-border-l2,#d7dbe0);border-radius:8px;background:var(--dsw-alias-bg-base,#fff);color:inherit;padding:8px 10px;font:inherit;font-size:13px}
.quire-textarea{resize:vertical;min-height:68px;line-height:1.5}
.quire-select:focus-visible,.quire-textarea:focus-visible,.quire-btn:focus-visible,.quire-card:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#2f5d46);outline-offset:2px}
.quire-btn{border:1px solid var(--dsw-alias-border-l2,#d7dbe0);border-radius:8px;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#1f2328);padding:8px 12px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}
.quire-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,#eef0f2)}
.quire-btn:disabled{opacity:.5;cursor:default}
.quire-btn.primary{background:var(--dsw-alias-button-primary-fill,#2f5d46);border-color:transparent;color:#fff}
.quire-btn.primary:hover:not(:disabled){filter:brightness(1.08)}
.quire-btn.link{border:0;background:transparent;padding:4px 6px;color:var(--dsw-alias-brand-primary,#2f5d46);font-weight:500}
.quire-back{display:none}
.quire-list-head{display:flex;align-items:center;justify-content:space-between;padding:12px 14px 6px;color:var(--dsw-alias-label-secondary,#667085);font-size:12px}
.quire-list{flex:1;min-height:0;overflow:auto;padding:0 10px 14px}
.quire-card{display:block;width:100%;text-align:left;border:1px solid var(--dsw-alias-border-l2,#e1e4e8);border-radius:9px;background:var(--dsw-alias-bg-base,#fff);color:inherit;padding:10px 11px;margin:6px 0;cursor:pointer;font:inherit}
.quire-card:hover{border-color:var(--dsw-alias-border-l3,#b8c0c8)}
.quire-card.is-active{border-color:var(--dsw-alias-brand-primary,#2f5d46);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary,#2f5d46) inset}
.quire-card-title{display:block;font-size:13px;font-weight:600;line-height:1.45;overflow-wrap:anywhere}
.quire-card-meta{display:block;color:var(--dsw-alias-label-secondary,#667085);font-size:11px;margin-top:5px;overflow-wrap:anywhere}
.quire-pending{display:flex;align-items:flex-start;gap:8px;border:1px dashed var(--dsw-alias-border-l2,#cfd5dc);border-radius:9px;padding:9px 10px;margin:6px 0;background:var(--dsw-alias-bg-layer-1,#f7f8f9)}
.quire-pending .quire-card-title{flex:1;font-weight:500}
.quire-pending .quire-btn{padding:0 6px;border:0;background:transparent;color:var(--dsw-alias-label-secondary,#667085);font-size:16px;line-height:1}
.quire-empty{padding:28px;display:flex;flex-direction:column;gap:8px;justify-content:center;height:100%;max-width:560px;margin:0 auto}
.quire-empty h2{font-size:20px;font-weight:600;margin:0}
.quire-empty p{color:var(--dsw-alias-label-secondary,#667085);font-size:13px;line-height:1.65;margin:0}
.quire-detail{min-width:0;min-height:0;display:flex;flex-direction:column;background:var(--dsw-alias-bg-base,#fff)}
.quire-detail-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;border-bottom:1px solid var(--dsw-alias-border-l2,#e6e8eb)}
.quire-detail-title{min-width:0}
.quire-detail-title h2{font-size:15px;font-weight:600;line-height:1.35;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.quire-frame-wrap{flex:1;min-height:0;background:#fff;position:relative}
.quire-frame{display:block;width:100%;height:100%;border:0;background:#fff}
.quire-frame-state{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-secondary,#667085);font-size:13px;padding:20px;text-align:center;background:var(--dsw-alias-bg-base,#fff)}
.quire-followup{border-top:1px solid var(--dsw-alias-border-l2,#e6e8eb);padding:10px 16px 14px;display:flex;flex-direction:column;gap:8px;background:var(--dsw-alias-bg-base,#fff)}
.quire-context{display:flex;align-items:center;gap:8px;background:var(--dsw-alias-bg-layer-1,#eef3e9);border:1px solid var(--dsw-alias-border-l2,#d7e0d0);border-radius:7px;padding:5px 8px;font-size:12px;color:var(--dsw-alias-label-secondary,#4c5b4a);min-width:0}
.quire-context span{flex:1;min-width:0;overflow-wrap:anywhere}
.quire-context button{border:0;background:transparent;color:inherit;font-size:16px;line-height:1;padding:2px 4px;cursor:pointer}
.quire-actions{display:flex;align-items:center;justify-content:space-between;gap:10px}
.quire-status{color:var(--dsw-alias-label-secondary,#667085);font-size:12px;min-width:0;overflow-wrap:anywhere}
.quire-error{color:var(--dsw-alias-state-error-primary,#b42318);font-size:12px;overflow-wrap:anywhere}
@media (max-width:760px){
  .quire-root{height:100%;max-height:100%;font-size:14px}
  .quire-head{padding:calc(8px + var(--dsh-frame-top-clearance,0px)) 12px 8px;gap:8px}
  .quire-sub{display:none}
  .quire-brand{font-size:17px}
  .quire-head-right{font-size:11px;max-width:48%}
  .quire-root.is-detail .quire-head{display:none}
  .quire-body{display:flex;flex-direction:column;min-height:0}
  .quire-left,.quire-detail{flex:1;min-height:0}
  .quire-left{border-right:0}
  .quire-compose{padding:10px 10px 8px;gap:6px;flex:none}
  .quire-label{display:none}
  .quire-select,.quire-textarea{font-size:16px;line-height:1.4}
  .quire-textarea{min-height:52px;padding:9px 10px;resize:none}
  .quire-select{min-height:40px}
  .quire-btn{font-size:15px;padding:9px 12px}
  .quire-back{display:inline-flex;align-items:center;justify-content:center;flex:none;padding:5px 9px;font-size:18px;line-height:1;border-color:transparent;background:transparent}
  .quire-list-head{padding:8px 10px 4px}
  .quire-list{padding:0 8px 10px;overscroll-behavior:contain}
  .quire-card{padding:10px;margin:5px 0;min-height:44px}
  .quire-card-title{font-size:14px}
  .quire-empty{padding:18px 14px;max-width:none}
  .quire-empty h2{font-size:18px}
  .quire-detail-head{padding:8px 10px;gap:8px}
  .quire-detail-title h2{font-size:14px}
  .quire-detail-head .quire-btn{font-size:12px;padding:7px 9px;flex:none}
  .quire-frame-wrap{min-height:0}
  .quire-frame{overscroll-behavior:contain}
  .quire-followup{padding:8px 10px calc(10px + env(safe-area-inset-bottom));gap:6px}
  .quire-followup .quire-textarea{min-height:48px}
  .quire-actions{gap:8px}
  .quire-status,.quire-error{font-size:11px}
  .quire-context{font-size:12px}
  .quire-pending{padding:9px 10px}
}
`

    function Icon({ size }) {
      const edge = Number.isFinite(size) && size > 0 ? size : 18
      return h('svg', {
        width: edge, height: edge, viewBox: '0 0 36 36',
        'aria-hidden': true, focusable: 'false', style: { display: 'block' },
      },
        h('path', { d: 'M11 5h9.5L26 10.5V30a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z', fill: '#2F5D46' }),
        h('path', { d: 'M20.5 5v5.5H26', fill: '#A9C7A0' }),
        h('path', { d: 'M13 15h10M13 20h10M13 25h6', stroke: '#F3F0DF', strokeWidth: 2, strokeLinecap: 'round' }),
        h('circle', { cx: 27, cy: 27, r: 4, fill: '#C07A4E' }),
        h('circle', { cx: 27, cy: 27, r: 1.4, fill: '#FFF6E8' }),
      )
    }

    function formatTime(value) {
      const time = Number(value)
      if (!Number.isFinite(time) || time <= 0) return ''
      try {
        return new Date(time).toLocaleString(undefined, {
          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
        })
      } catch {
        return ''
      }
    }

    function shortId(value) {
      const text = String(value || '')
      return text.length > 12 ? `${text.slice(0, 8)}…` : text
    }

    function limitedData(value) {
      if (value === undefined) return undefined
      try {
        const text = JSON.stringify(value)
        if (text.length > 8000) return { truncated: true }
        return JSON.parse(text)
      } catch {
        return undefined
      }
    }

    function readStoredWorkspace() {
      try {
        return localStorage.getItem('quire:workspace') || ''
      } catch {
        return ''
      }
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, DICT), 'quire: dictionaries')
      const t = ctx.locale.bind(NS)

      async function rpc(endpoint, payload) {
        const result = await ctx.connection.rpc.call(RPC, endpoint, payload || {})
        if (!result || result.ok !== true) {
          throw new Error(result?.error?.message || 'Quire request failed')
        }
        return result.value
      }

      function Panel() {
        const [state, setState] = useState(null)
        const [error, setError] = useState('')
        const [refreshError, setRefreshError] = useState('')
        const [status, setStatus] = useState('')
        const [workspaceId, setWorkspaceId] = useState(readStoredWorkspace)
        const [listLimit, setListLimit] = useState(50)
        const requestIntents = useRef(new Map())
        const [request, setRequest] = useState('')
        const [busy, setBusy] = useState(false)
        const [selected, setSelected] = useState(null)
        const [documentText, setDocumentText] = useState('')
        const [loadError, setLoadError] = useState('')
        const [composers, setComposers] = useState(() => new Map())
        const key = resultKey(selected)
        const composer = composers.get(key) || emptyComposer
        const { draft, context } = composer
        const updateComposer = useCallback((target, update) => {
          if (!target) return
          setComposers(previous => new Map(previous).set(target, update(previous.get(target) || emptyComposer)))
        }, [])
        // A delivery receipt belongs to the submitted revision, not a new edit.
        // Keep failures readable until the user's next send attempt.
        const editComposer = patch => updateComposer(key, old => ({ ...old, ...patch, sent: false, revision: old.revision + 1 }))
        const sends = useRef(new Set())
        const opening = useRef(0)
        const activeResult = useRef(null)
        const activeWorkspace = useRef(workspaceId)
        const [mobile, setMobile] = useState(() => {
          try {
            return window.matchMedia('(max-width: 760px)').matches
          } catch {
            return false
          }
        })
        const [detailOpen, setDetailOpen] = useState(false)
        const rootRef = useRef(null)
        const iframeRef = useRef(null)
        const draftRef = useRef(null)

        const chooseWorkspace = useCallback(next => {
          if (next === activeWorkspace.current) return
          activeWorkspace.current = next
          activeResult.current = null
          opening.current++
          setWorkspaceId(next)
          setListLimit(50)
          setDetailOpen(false)
          setSelected(null)
          setDocumentText('')
          setLoadError('')
          setError('')
          setStatus('')
        }, [])

        useEffect(() => {
          let query
          try {
            query = window.matchMedia('(max-width: 760px)')
          } catch {
            return undefined
          }
          const update = () => setMobile(query.matches)
          update()
          if (typeof query.addEventListener === 'function') {
            query.addEventListener('change', update)
            return () => query.removeEventListener('change', update)
          }
          query.addListener(update)
          return () => query.removeListener(update)
        }, [])

        useEffect(() => {
          if (!mobile) return undefined
          const viewport = window.visualViewport
          const root = rootRef.current
          if (!viewport || !root) return undefined
          const update = () => {
            const top = root.getBoundingClientRect().top
            root.style.height = `${Math.max(240, viewport.height - top)}px`
          }
          update()
          viewport.addEventListener('resize', update)
          viewport.addEventListener('scroll', update)
          return () => {
            viewport.removeEventListener('resize', update)
            viewport.removeEventListener('scroll', update)
            root.style.height = ''
          }
        }, [mobile])

        useEffect(() => {
          let alive = true
          let timer = 0
          const tick = async () => {
            try {
              const next = await rpc('state', { workspaceId, limit: listLimit })
              if (!alive) return
              setState(next)
              setRefreshError('')
              const workspaces = Array.isArray(next?.workspaces) ? next.workspaces : []
              if (!workspaces.some(item => item.id === activeWorkspace.current)) {
                const newest = [...workspaces].sort((a, b) => (b.latestResultAt || 0) - (a.latestResultAt || 0))[0]
                chooseWorkspace(newest?.id || '')
              }
            } catch (failure) {
              if (alive) setRefreshError(failure instanceof Error ? failure.message : String(failure))
            }
            if (alive) timer = setTimeout(tick, 2000)
          }
          void tick()
          return () => {
            alive = false
            clearTimeout(timer)
          }
        }, [workspaceId, listLimit])

        useEffect(() => {
          try {
            if (workspaceId) localStorage.setItem('quire:workspace', workspaceId)
          } catch {
            // Local state is a convenience only.
          }
        }, [workspaceId])

        const openResult = useCallback(async (record) => {
          if (record.workspaceId !== activeWorkspace.current) return
          const generation = ++opening.current
          activeResult.current = resultKey(record)
          setSelected(record)
          setDetailOpen(true)
          setDocumentText('')
          setLoadError('')
          setStatus('')
          try {
            const value = await rpc('result', { workspaceId: record.workspaceId, resultId: record.id })
            if (opening.current === generation) setDocumentText(typeof value?.document === 'string' ? value.document : '')
          } catch (failure) {
            if (opening.current === generation) setLoadError(failure instanceof Error ? failure.message : String(failure))
          }
        }, [])

        useEffect(() => {
          if (!state || selected || mobile) return
          const first = (state.results || []).filter(item => item.workspaceId === workspaceId)[0]
          if (first) void openResult(first)
        }, [state, workspaceId, selected, openResult, mobile])

        useEffect(() => {
          const onMessage = (event) => {
            const frame = iframeRef.current
            if (activeResult.current !== key || !frame || event.source !== frame.contentWindow) return
            const data = event.data
            if (!data || data.source !== 'quire') return
            if (data.kind === 'select') {
              const label = typeof data.label === 'string' ? data.label.slice(0, 200) : ''
              editComposer({ context: { selection: { label, data: limitedData(data.data) } } })
            } else if (data.kind === 'ask') {
              const question = typeof data.question === 'string' ? data.question.slice(0, 18000) : ''
              const patch = { draft: question }
              if (data.data !== undefined) {
                const fromData = data.data && typeof data.data === 'object'
                  && typeof data.data.label === 'string' ? data.data.label.slice(0, 200) : ''
                const label = fromData || (typeof data.label === 'string' ? data.label.slice(0, 200) : '') || t('selected')
                patch.context = { selection: { label, data: limitedData(data.data) } }
              }
              editComposer(patch)
              const generation = opening.current
              setTimeout(() => { if (opening.current === generation) draftRef.current?.focus() }, 0)
            } else if (data.kind === 'action') {
              const id = typeof data.id === 'string' ? data.id.slice(0, 64) : ''
              editComposer({ context: { action: { id, payload: limitedData(data.payload) } } })
            }
          }
          window.addEventListener('message', onMessage)
          return () => window.removeEventListener('message', onMessage)
        }, [key])

        const workspaces = state?.workspaces || []
        const results = (state?.results || []).filter(item => item.workspaceId === workspaceId)
        const currentWorkspace = workspaces.find(item => item.id === workspaceId)
        const resultsElsewhere = workspaces.find(item => item.id !== workspaceId && item.resultCount)?.title
        const sessionStates = state?.sessions || []
        const pendingForWorkspace = (state?.requests || [])
          .filter(item => item.workspaceId === workspaceId
            && !results.some(result => result.sessionId === item.sessionId))
          .map(item => {
            const session = sessionStates.find(entry => entry.sessionId === item.sessionId)
            return {
              ...item,
              running: !!session?.running,
              finished: session ? (!session.running && !session.blank) : false,
            }
          })

        const createRequest = async () => {
          const text = request.trim()
          if (!workspaceId || !text || busy) return
          setBusy(true)
          setError('')
          try {
            // Retry the same user intent after a timeout, not a second task.
            // Keep the text only in memory, scoped to this composer.
            let intent = requestIntents.current.get(workspaceId)
            if (!intent || intent.text !== text) {
              const bytes = crypto.getRandomValues(new Uint8Array(16))
              bytes[6] = (bytes[6] & 15) | 64
              bytes[8] = (bytes[8] & 63) | 128
              const hex = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('')
              const requestId = `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`
              intent = { workspaceId, text, requestId }
              requestIntents.current.set(workspaceId, intent)
            }
            const value = await rpc('create', intent)
            requestIntents.current.delete(workspaceId)
            setRequest('')
            setStatus(value.warning || t('requestStarted'))
          } catch (failure) {
            setError(failure instanceof Error ? failure.message : String(failure))
          } finally {
            setBusy(false)
          }
        }

        const sendFollowup = async () => {
          const text = draft.trim()
          if (!selected || activeResult.current !== key || !documentText || !text || sends.current.has(key)) return
          sends.current.add(key)
          const revision = composer.revision
          updateComposer(key, old => ({ ...old, sending: true, error: '', sent: false }))
          try {
            await rpc('followup', {
              sessionId: selected.sessionId,
              text,
              context: { resultId: selected.id, ...(context || {}) },
            })
            updateComposer(key, old => ({ ...old, sending: false, sent: old.revision === revision,
              ...(old.revision === revision ? { draft: '', context: null } : {}),
            }))
          } catch (failure) {
            updateComposer(key, old => ({ ...old, sending: false, error: failure instanceof Error ? failure.message : String(failure) }))
          } finally {
            sends.current.delete(key)
          }
        }

        const openSession = () => {
          if (!selected) return
          const uiWorkspace = ctx.get('uiWorkspace')
          if (uiWorkspace && typeof uiWorkspace.openSession === 'function') {
            uiWorkspace.openSession(selected.sessionId)
          } else {
            setStatus(`${t('session')}: ${selected.sessionId}`)
          }
        }

        const onFrameLoad = () => {
          const frame = iframeRef.current
          if (!frame || !frame.contentWindow) return
          let background = '#fff'
          let foreground = '#1f2328'
          try {
            const style = getComputedStyle(document.body)
            background = style.getPropertyValue('--dsw-alias-bg-base').trim() || background
            foreground = style.getPropertyValue('--dsw-alias-label-primary').trim() || foreground
          } catch {
            // Keep the defaults.
          }
          try {
            frame.contentWindow.postMessage({
              type: 'quire-theme',
              tokens: { '--quire-bg': background, '--quire-fg': foreground },
            }, '*')
          } catch {
            // The frame may have been replaced.
          }
        }

        const contextLabel = context?.selection?.label || (context?.action?.id ? `action: ${context.action.id}` : '')
        const keepVisible = (event) => {
          const target = event.currentTarget
          setTimeout(() => {
            try {
              target.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
            } catch {
              // Older browsers may not support scrolling options.
            }
          }, 250)
        }
        const showList = !mobile || !detailOpen
        const showDetail = !mobile || detailOpen
        const rootClass = `quire-root${mobile ? ' is-mobile' : ''}${mobile && detailOpen ? ' is-detail' : ''}`

        return h('div', { className: rootClass, ref: rootRef },
          h('style', null, CSS),
          h('header', { className: 'quire-head' },
            h('div', null,
              h('div', { className: 'quire-brand' }, t('panel')),
              h('div', { className: 'quire-sub' }, t('emptyTitle')),
            ),
            h('div', { className: 'quire-head-right' },
              error || refreshError
                ? h('span', { className: 'quire-error', role: 'alert' }, error || refreshError)
                : h('span', null, status),
            ),
          ),
          h('div', { className: 'quire-body' },
            showList ? h('aside', { className: 'quire-left' },
              h('section', { className: 'quire-compose' },
                h('div', { className: 'quire-label' }, t('newRequest')),
                workspaces.length === 0
                  ? h('div', { className: 'quire-card-meta' }, t('noWorkspaces'))
                  : h('div', { className: 'quire-row' },
                    h('select', {
                      className: 'quire-select',
                      value: workspaceId,
                      'aria-label': t('workspace'),
                      onChange: event => chooseWorkspace(event.target.value),
                    }, workspaces.map(workspace =>
                      h('option', { key: workspace.id, value: workspace.id },
                        workspace.resultCount > 0
                          ? `${workspace.title} (${workspace.resultCount})`
                          : workspace.title))),
                  ),
                h('textarea', {
                  className: 'quire-textarea',
                  value: request,
                  rows: mobile ? 2 : 3,
                  placeholder: t('requestPlaceholder'),
                  disabled: workspaces.length === 0,
                  onChange: event => setRequest(event.target.value),
                  onFocus: keepVisible,
                  onKeyDown: event => {
                    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                      event.preventDefault()
                      void createRequest()
                    }
                  },
                }),
                h('div', { className: 'quire-row', style: { justifyContent: 'flex-end' } },
                  !busy && requestIntents.current.has(workspaceId) ? h('button', {
                    type: 'button', className: 'quire-btn', onClick: () => {
                      requestIntents.current.delete(workspaceId)
                      setRequest('')
                      setError('')
                    },
                  }, t('discardAttempt')) : null,
                  h('button', {
                    type: 'button',
                    className: 'quire-btn primary',
                    disabled: busy || !workspaceId || !request.trim(),
                    onClick: () => void createRequest(),
                  }, busy ? t('running') : t('run')),
                ),
              ),
              h('div', { className: 'quire-list-head' },
                h('span', null, t('results')),
                h('span', null, currentWorkspace?.indexError ? '—' : String((currentWorkspace?.resultCount || 0) + (currentWorkspace?.pendingCount || 0))),
              ),
              h('div', { className: 'quire-list' },
                pendingForWorkspace.map(item =>
                  h('div', { className: 'quire-pending', key: `pending-${item.id}` },
                    h('span', { className: 'quire-card-title' }, item.text),
                    h('span', { className: 'quire-card-meta' }, item.delivery === 'prepared' ? t('notDispatched')
                      : item.delivery === 'unknown' || (!item.running && !item.finished) ? `${t('unconfirmed')}: ${item.sessionId}`
                      : item.running ? t('running') : t('noResult')),
                  ),
                ),
                currentWorkspace?.indexError ? h('div', { className: 'quire-error', role: 'alert' }, currentWorkspace.indexError) :
                results.length === 0 && pendingForWorkspace.length === 0
                  ? h('div', { className: 'quire-empty' },
                    h('h2', null, t('noResults')),
                    h('p', null, resultsElsewhere
                      ? t('resultsElsewhere').replace('{workspace}', resultsElsewhere)
                      : t('noResultsHint')),
                  )
                  : results.map(item =>
                    h('button', {
                      type: 'button',
                      key: item.id,
                      className: `quire-card${selected?.id === item.id ? ' is-active' : ''}`,
                      onClick: () => void openResult(item),
                    },
                      h('span', { className: 'quire-card-title' }, item.title),
                      h('span', { className: 'quire-card-meta' },
                        [item.workspaceTitle, formatTime(item.createdAt)].filter(Boolean).join(' · ')),
                    ),
                  ),
                (currentWorkspace?.resultCount > results.length || currentWorkspace?.pendingCount > pendingForWorkspace.length) && listLimit < 300
                  ? h('button', { type: 'button', className: 'quire-btn', onClick: () => setListLimit(n => Math.min(n + 50, 300)) }, t('showMore'))
                  : null,
              ),
            ) : null,
            showDetail ? h('section', { className: 'quire-detail' },
              selected
                ? h(React.Fragment, null,
                  h('div', { className: 'quire-detail-head' },
                    mobile
                      ? h('button', {
                        type: 'button',
                        className: 'quire-btn quire-back',
                        onClick: () => setDetailOpen(false),
                        'aria-label': t('back'),
                      }, '←')
                      : null,
                    h('div', { className: 'quire-detail-title' },
                      h('h2', { title: selected.title }, selected.title),
                      h('div', { className: 'quire-card-meta' },
                        [selected.workspaceTitle, `${t('session')} ${shortId(selected.sessionId)}`].filter(Boolean).join(' · ')),
                    ),
                    h('button', { type: 'button', className: 'quire-btn', onClick: openSession }, t('openSession')),
                  ),
                  h('div', { className: 'quire-frame-wrap' },
                    documentText
                      ? h('iframe', {
                        key, ref: iframeRef,
                        className: 'quire-frame',
                        title: selected.title,
                        sandbox: 'allow-scripts',
                        referrerPolicy: 'no-referrer',
                        srcDoc: documentText,
                        onLoad: onFrameLoad,
                      })
                      : h('div', { className: 'quire-frame-state', role: loadError ? 'alert' : 'status' }, loadError || t('loading')),
                  ),
                  h('div', { className: 'quire-followup' },
                    contextLabel
                      ? h('div', { className: 'quire-context' },
                        h('span', null, `${t('selected')}: ${contextLabel}`),
                        h('button', { type: 'button', onClick: () => editComposer({ context: null }), 'aria-label': t('clear') }, '×'),
                      )
                      : null,
                    h('textarea', {
                      ref: draftRef,
                      className: 'quire-textarea',
                      value: draft,
                      rows: 2,
                      placeholder: t('followUpPlaceholder'),
                      onChange: event => editComposer({ draft: event.target.value }),
                      onFocus: keepVisible,
                      enterKeyHint: 'send',
                      onKeyDown: event => {
                        const composing = event.nativeEvent?.isComposing === true
                        if (event.key === 'Enter' && !event.shiftKey && !composing && (mobile || event.ctrlKey || event.metaKey)) {
                          event.preventDefault()
                          void sendFollowup()
                        }
                      },
                    }),
                    h('div', { className: 'quire-actions' },
                      h('span', { className: composer.error ? 'quire-error' : 'quire-status', role: composer.error ? 'alert' : 'status' },
                        composer.error || (composer.sent ? t('sent') : '')),
                      h('button', {
                        type: 'button',
                        className: 'quire-btn primary',
                        disabled: !documentText || composer.sending || !draft.trim(),
                        onClick: () => void sendFollowup(),
                      }, t('send')),
                    ),
                  ),
                )
                : h('div', { className: 'quire-empty' },
                  h('h2', null, t('emptyTitle')),
                  h('p', null, t('emptyBody')),
                ),
            ) : null,
          ),
        )
      }

      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
      }, Panel))

      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 50,
        label: () => t('panel'),
        locale: NS,
      }, Icon))

      ctx.effect(() => () => {
        const layout = ctx.get('layout')
        if (layout && layout.panelInfo?.getSnapshot?.().activePanelId === PANEL_ID) {
          layout.selectPanel(null)
        }
      }, 'quire: panel cleanup')
    }

    return {
      inject: ['slots', 'connection', 'locale', 'layout'],
      apply,
    }
  },
})
