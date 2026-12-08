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
    const { useCallback, useEffect, useRef, useState } = React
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
        noResults: '还没有结果',
        noResultsHint: '工作可在对话中继续；发布的交互页面会出现在这里。',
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
        sent: '已发送至当前会话。',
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
        work: '工作会话', conversation: '对话', resume: '在页集中继续',
        workPlaceholder: '开始一项工作，或从下方继续已有会话……', startWork: '开始新工作',
        workPermissions: '在所选工作区新建 DSH 会话，沿用其工具和审批设置。',
        ready: '成果可查看', newActivity: '会话有新动态', needsInput: '需要你回应',
        openConversation: '查看对话', shortChat: '对话', pageDetails: '页面信息和更多操作', viewPage: '查看页面', workingIn: '工作区',
        nativeUnavailable: '暂时无法载入会话。请重试，或在 DSH 中打开。',
        editorInSidebar: '此会话已在侧栏中打开。请在那里继续，或先关闭侧栏会话。',
        previous: '上一页', next: '下一页', idle: '空闲', tryAgain: '重试',
        chooseWork: '选择会话或成果，或发起一项新工作。',
        suggestion: '建议追问', sendQuestion: '发送这条追问', confirmSend: '确认发送', prepareQuestion: '改在对话中检查', editQuestion: '编辑建议',
        oneSendNotice: '无法确认旧页原有的限制。确认发送后，仅这条追问沿用当前会话的工具和审批设置。', openNewPage: '查看新页面',
        composeQuestion: '写追问', resumeDraft: '继续写草稿', hideEditor: '收起输入框', cancelEdit: '取消编辑',
        questionSent: '建议追问已发送。', retryQuestion: '重试此追问', failedQuestion: '未确认送达的追问', discard: '放弃这次重试', uncertain: '派发状态待核实',
        reviewDraft: '去对话中确认发送', readonlyPage: '此页可阅读；原会话目前不可继续。',
        reviewHint: '尚未发送。发送后沿用该会话的工具和审批设置。',
        nativePermissions: '在 DSH 中打开（沿用原生权限）', consent: '继续此 DSH 会话（沿用原生权限）',
        unknownOrigin: '无法确认此会话原有的执行限制。继续前请确认使用当前 DSH 会话权限。',
        restrictedOrigin: '此会话的权限不适合嵌入原生编辑器。已有页面仍可阅读。',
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
        noResults: 'No results yet',
        noResultsHint: 'Work can continue in the conversation. Published pages will appear here.',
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
        sent: 'Sent to this conversation.',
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
        work: 'Work sessions', conversation: 'Conversation', resume: 'Continue in Quire',
        workPlaceholder: 'Start new work, or continue an existing session below…', startWork: 'Start new work',
        workPermissions: 'Starts a DSH session in this workspace with its normal tools and approvals.',
        ready: 'Result available', newActivity: 'New session activity', needsInput: 'Your response is needed',
        openConversation: 'View conversation', shortChat: 'Chat', pageDetails: 'Details and more actions', viewPage: 'View page', workingIn: 'Workspace',
        nativeUnavailable: 'The conversation is unavailable. Retry or open it in DSH.',
        editorInSidebar: 'This session is open in a sidebar. Continue there, or close that session tab first.',
        previous: 'Previous', next: 'Next', idle: 'Idle', tryAgain: 'Retry',
        chooseWork: 'Select a session or a result, or start new work.',
        suggestion: 'Suggested question', sendQuestion: 'Send this question', confirmSend: 'Confirm send', prepareQuestion: 'Review in conversation instead', editQuestion: 'Edit suggestion',
        oneSendNotice: 'The original limits of this page are unknown. Confirm send to use the current session’s tools and approvals for this question only.', openNewPage: 'View new page',
        composeQuestion: 'Write a question', resumeDraft: 'Continue draft', hideEditor: 'Collapse editor', cancelEdit: 'Cancel edit',
        questionSent: 'Suggested question sent.', retryQuestion: 'Retry this question', failedQuestion: 'Delivery not confirmed', discard: 'Discard this retry', uncertain: 'Delivery unconfirmed',
        reviewDraft: 'Review in conversation before sending', readonlyPage: 'This page is readable; its session is not available to continue.',
        reviewHint: 'Not sent. Sending uses that conversation’s tools and approvals.',
        nativePermissions: 'Open in DSH (native permissions)', consent: 'Continue using this DSH session’s permissions',
        unknownOrigin: 'The original execution limits could not be confirmed. Confirm before using the current DSH session permissions.',
        restrictedOrigin: 'The native editor is not available for this session’s permissions. Published pages remain readable.',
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
.quire-question{margin:0;white-space:pre-wrap;overflow:auto;overflow-wrap:anywhere;max-height:5.5em;font:inherit}
.quire-question-actions{display:flex;align-items:center;flex-wrap:wrap;gap:4px}
.quire-context{display:flex;align-items:center;gap:8px;background:var(--dsw-alias-bg-layer-1,#eef3e9);border:1px solid var(--dsw-alias-border-l2,#d7e0d0);border-radius:7px;padding:5px 8px;font-size:12px;color:var(--dsw-alias-label-secondary,#4c5b4a);min-width:0}
.quire-context span{flex:1;min-width:0;overflow-wrap:anywhere}
.quire-context button{border:0;background:transparent;color:inherit;font-size:16px;line-height:1;padding:2px 4px;cursor:pointer}
.quire-actions{display:flex;align-items:center;justify-content:space-between;gap:10px}
.quire-status{color:var(--dsw-alias-label-secondary,#667085);font-size:12px;min-width:0;overflow-wrap:anywhere}
.quire-error{color:var(--dsw-alias-state-error-primary,#b42318);font-size:12px;overflow-wrap:anywhere}
.quire-work-body{flex:1;min-height:0;min-width:0;position:relative;display:flex;flex-direction:column;overflow:hidden}
.quire-work-body>div{min-height:0;max-width:100%}
.quire-work-native{flex:1;position:relative;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.quire-work-native>*{flex:1;min-height:0;min-width:0}
.quire-notices{display:flex;flex-wrap:wrap;gap:4px;align-items:center;padding:4px 10px;border-bottom:1px solid var(--dsw-alias-border-l2,#e6e8eb)}
.quire-notices:empty{display:none}
.quire-notices button,.quire-pager button{font-size:12px;padding:4px 8px;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.quire-pager{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px}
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
  .quire-detail-head{flex:none;position:relative;z-index:1;gap:2px;padding:2px 4px}
  .quire-detail-title{flex:1;min-width:0}
  .quire-detail-title h2{font-size:14px}
  .quire-detail-head .quire-btn,.quire-details>summary{display:inline-flex;align-items:center;justify-content:center;flex:none;min-width:44px;min-height:44px;padding:0 8px;border:0;background:transparent;color:inherit;font:inherit;font-weight:600;cursor:pointer}
  .quire-details>summary{font-size:20px;list-style:none;border-radius:8px}
  .quire-details>summary::-webkit-details-marker{display:none}
  .quire-details>summary:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#2f5d46);outline-offset:-2px}
  .quire-detail-menu{position:absolute;inset-inline-end:4px;top:100%;width:min(19rem,calc(100% - 8px));max-height:48vh;overflow:auto;padding:10px;border:1px solid var(--dsw-alias-border-l2,#d7dbe0);border-radius:8px;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#1f2328);overflow-wrap:anywhere}
  .quire-detail-menu p{margin:0 0 8px}
  .quire-detail-menu .quire-btn{width:100%;white-space:normal;text-align:start;justify-content:start;border-top:1px solid var(--dsw-alias-border-l2,#d7dbe0)}
  .quire-chat-link,.quire-details>summary{position:relative}
  .quire-detail:has(.quire-mobile-activity) .quire-chat-link::after,.quire-details>summary.has-news::after{content:'';position:absolute;top:5px;inset-inline-end:4px;width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-brand-primary,#2f5d46)}
  .quire-sr-only{position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .quire-frame-wrap{min-height:0}
  .quire-frame{overscroll-behavior:contain}
  .quire-followup{padding:8px 10px calc(10px + env(safe-area-inset-bottom));gap:6px}
  .quire-followup .quire-textarea{min-height:48px}
  .quire-followup{max-height:50%;min-height:0;overflow:auto}
  .quire-followup .quire-question-actions .quire-btn{min-height:44px;white-space:normal;font-size:14px}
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

      // Session-bound components below receive their hooks from DSH's renderer,
      // not from the current main Session. Only a user gesture chooses the binding.
      const chatSlots = { views: ({ renderSlot }) => renderSlot('conversation.session', { view: 'chat' }) }
      let entryIntent = null
      function FromSession({ sessionId, useWorkspaces, useSessions }) {
        const workspace = useWorkspaces(s => !s.archivedSessionIds.includes(sessionId) && s.items.find(w => w.sessionIds.includes(sessionId)))
        const child = useSessions(s => Boolean(s.byId[sessionId]?.parentId))
        if (!workspace || child) return null
        return h('button', { type: 'button', title: t('resume'), onClick: () => {
          entryIntent = { workspaceId: workspace.workspaceId, sessionId }
          ctx.layout.selectPanel(PANEL_ID)
        } }, t('resume'))
      }

      function WorkContent({ sessionId, useSession, useSessions, useConversation, useSessionRetainInfo,
        inputActions, renderFactorySlot, page, events, transfer, onTransferred, onConversation, onNative, mobile }) {
        const session = useSession(s => s)
        const active = useConversation(s => s.activeTargets.size > 0)
        const summary = useSessions(s => s.byId[sessionId])
        const retention = useSessionRetainInfo(sessionId)
        const pending = React.useSyncExternalStore(ctx.uiSession.pendingInteractions.subscribe,
          () => ctx.uiSession.pendingInteractions.getSnapshot().get(sessionId)?.key || '')
        const [activityFor, setActivityFor] = useState('')
        useEffect(() => {
          setActivityFor('')
          if (!page || !events) return
          return events.subscribe(() => {
            const { change } = events.getSnapshot()
            // A replay or history prepend is not news. Stream settlement without
            // an entry abandons the preview and likewise has no reply to show.
            if ((change.kind === 'settle-assistant' && change.entry) || (change.kind === 'append' &&
                change.entries.some(({ event }) => event.type === 'assistant/message' || event.type === 'turn/end'))) setActivityFor(page)
          })
        }, [page, events])
        const activity = Boolean(page && activityFor === page)
        if (page) {
          if (!mobile && !pending && !activity && !transfer) return null
          return h('div', { className: mobile && !transfer ? 'quire-sr-only' : 'quire-notices', 'aria-live': mobile ? undefined : 'polite' },
            mobile ? h('span', { className: `quire-sr-only${pending || activity ? ' quire-mobile-activity' : ''}`, id: 'quire-chat-activity', role: 'status' },
              pending || activity ? t(pending ? 'needsInput' : 'newActivity') : '')
              : pending || activity ? h('button', { type: 'button', className: 'quire-btn', onClick: onConversation },
                `${t(pending ? 'needsInput' : 'newActivity')} · ${t('openConversation')}`) : null,
            transfer ? h('button', { type: 'button', className: 'quire-btn', onClick: () => {
              const span = inputActions.captureInsertion()
              // Collapse a retained native editor selection: never replace a user's text/chips.
              onTransferred(inputActions.insertText('\n' + transfer, { ...span, start: span.end }))
            } }, t('reviewDraft')) : null,
            transfer ? h('span', { className: 'quire-card-meta' }, t('reviewHint')) : null)
        }
        if (session.removed || session.openState === 'error' || retention?.retainedBy?.sidebarChat) {
          return h('div', { className: 'quire-empty' },
            h('p', null, t(retention?.retainedBy?.sidebarChat ? 'editorInSidebar' : 'nativeUnavailable')),
            h('button', { type: 'button', className: 'quire-btn', onClick: onNative }, t('openSession')))
        }
        const started = active || (!session.blank && !session.awaitingFirstTurn) || session.running
        const hero = !started && !session.promptAttempted && (session.openState === 'open' || summary?.blank === true)
        const phase = !started && !hero && session.openState === 'loading' ? 'settling' : hero ? 'hero' : 'active'
        return h('div', { className: 'quire-work-native' }, renderFactorySlot('conversation.content', {
          variant: 'embedded', phase, hero,
          // Picking a different workspace in the native blank-session Hero is an
          // explicit DSH navigation. DSH handles draft transfer via adopt.
          onWorkspaceSelected: (id, adopt) => ctx.uiWorkspace.openWorkspace(id, adopt),
        }, { slots: chatSlots }))
      }

      function SessionArea({ sessionId, SessionProvider, renderSlot, ...owner }) {
        const [reference, setReference] = useState(null)
        const [failure, setFailure] = useState('')
        useEffect(() => {
          let ref, active = true
          try {
            ref = ctx.sessions.retain(sessionId, { source: 'quire', facets: { conversation: true } })
            setReference(ref)
            ref.ready.catch(() => { if (active) setFailure(t('nativeUnavailable')) })
          } catch { setFailure(t('nativeUnavailable')) }
          return () => { active = false; ref?.release() }
        }, [sessionId])
        if (failure) return h('div', { role: 'alert' }, failure)
        if (!reference || reference.sessionId !== sessionId) return owner.page ? null : h('div', { role: 'status' }, t('loading'))
        return h(SessionProvider, { session: reference }, renderSlot('quire.work', { ...owner, events: reference.binding.eventSource }))
      }

      function Panel({ SessionProvider, renderSlot } = {}) {
        const [state, setState] = useState(null)
        const [error, setError] = useState('')
        const [refreshError, setRefreshError] = useState('')
        const [status, setStatus] = useState('')
        const [incoming] = useState(() => entryIntent)
        const [workspaceId, setWorkspaceId] = useState(() => incoming?.workspaceId || readStoredWorkspace())
        const [workId, setWorkId] = useState(incoming?.sessionId || '')
        const [nativeConsent, setNativeConsent] = useState(null)
        const [offset, setOffset] = useState(0)
        const navigation = useRef(0)
        const intents = useRef(new Map())
        const requestsByWorkspace = useRef(new Map())
        useEffect(() => { if (entryIntent === incoming) entryIntent = null }, [incoming])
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
        const editComposer = patch => updateComposer(key, old => ({ ...old,
          ...(!old.transferFor || 'editingSuggestion' in patch ? { transfer: '', transferFor: null } : {}),
          ...patch, sent: false, questionSent: false, revision: old.revision + 1,
        }))
        const suggestionIds = useRef(new Map())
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
        const [detailOpen, setDetailOpen] = useState(Boolean(incoming))
        const rootRef = useRef(null)
        const iframeRef = useRef(null)
        const draftRef = useRef(null)
        const focusEditor = useRef(null)

        const chooseWorkspace = useCallback(next => {
          if (next === activeWorkspace.current) return
          activeWorkspace.current = next
          navigation.current++
          activeResult.current = null
          opening.current++
          setWorkspaceId(next)
          setWorkId('')
          setNativeConsent(null)
          setRequest(requestsByWorkspace.current.get(next) || '')
          setOffset(0)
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
              const next = await rpc('state', { ...(workspaceId ? { workspaceId } : {}), ...(workId ? { sessionId: workId } : {}), offset, limit: 30 })
              if (!alive) return
              setState(next)
              setRefreshError('')
              const workspaces = Array.isArray(next?.workspaces) ? next.workspaces : []
              if (!activeWorkspace.current) {
                const newest = workspaces.reduce((current, item) => item.latestResultAt > (current?.latestResultAt || 0) ? item : current, null)
                chooseWorkspace(newest?.id || workspaces[0]?.id || '')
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
        }, [workspaceId, workId, offset])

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
          navigation.current++
          activeResult.current = resultKey(record)
          setWorkId(record.sessionId)
          setSelected(record)
          setDetailOpen(true)
          setDocumentText('')
          setLoadError('')
          setStatus('')
          try {
            const value = await rpc('result', { workspaceId: record.workspaceId, resultId: record.id })
              if (opening.current === generation) {
                if (value?.readOnly) setSelected(current => ({ ...current, readOnly: true }))
                setDocumentText(typeof value?.document === 'string' ? value.document : '')
              }
          } catch (failure) {
            if (opening.current === generation) setLoadError(failure instanceof Error ? failure.message : String(failure))
          }
        }, [])

        const showConversation = (sessionId) => {
          navigation.current++
          opening.current++
          activeResult.current = null
          setSelected(null)
          setDocumentText('')
          setLoadError('')
          setStatus('')
          setWorkId(sessionId)
          setDetailOpen(true)
        }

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
              if (!key || !documentText || selected.readOnly) return
              const question = typeof data.question === 'string' ? data.question.slice(0, 18000).trim() : ''
              if (!question) return
              const id = (suggestionIds.current.get(key) || 0) + 1
              suggestionIds.current.set(key, id)
              const patch = { id, question }
              if (data.data !== undefined) {
                const fromData = data.data && typeof data.data === 'object'
                  && typeof data.data.label === 'string' ? data.data.label.slice(0, 200) : ''
                const label = fromData || (typeof data.label === 'string' ? data.label.slice(0, 200) : '') || t('selected')
                patch.context = { selection: { label, data: limitedData(data.data) } }
              }
              // The frame is untrusted: a message is not proof of a user gesture.
              // Do not replace typed text, apply new context or steal focus.
              updateComposer(key, old => ({ ...old, questionSent: false, suggestion: { context: old.context, ...patch },
                ...(old.transferFor && old.transferFor !== old.editingSuggestion ? { transfer: '', transferFor: null } : {}),
              }))
            } else if (data.kind === 'action') {
              const id = typeof data.id === 'string' ? data.id.slice(0, 64) : ''
              editComposer({ context: { action: { id, payload: limitedData(data.payload) } } })
            }
          }
          window.addEventListener('message', onMessage)
          return () => window.removeEventListener('message', onMessage)
        }, [key, documentText, selected?.readOnly])

        const workspaces = state?.workspaces || []
        const results = (state?.results || []).filter(item => item.workspaceId === workspaceId)
        const workspace = workspaces.find(w => w.id === workspaceId)
        const resultsElsewhere = workspaces.find(w => w.id !== workspaceId && w.resultCount)?.title
        const sessions = (state?.sessions || []).filter(s => s.workspaceId === workspaceId)
        const work = selected?.readOnly ? undefined : sessions.find(s => s.sessionId === workId)
        const consentKey = JSON.stringify([workspaceId, workId])
        // Only the selected row in a scoped state response has an authoritative
        // origin. A list-only row (or an older host missing the field) is not
        // an explicitly classified unknown session and cannot grant any action.
        const origin = work?.origin || 'unloaded'
        const classified = ['native', 'presentation', 'unknown', 'blocked'].includes(origin)
        const canReference = classified && origin !== 'blocked' && !selected?.readOnly
        const consentRequired = origin === 'unknown' && nativeConsent !== consentKey
        const sessionCanEmbed = Boolean(work && (origin === 'native' || origin === 'unknown' && !consentRequired))
        const receipts = (state?.requests || []).filter(r => r.workspaceId === workspaceId)
        const workPages = results.filter(r => r.sessionId === workId)
        const latestPage = state?.latestSessionResult?.sessionId === workId && state.latestSessionResult.workspaceId === workspaceId
          ? state.latestSessionResult : workPages[0]
        const count = workspace?.resultCount ?? results.length
        const more = offset + 30 < Math.max(count, workspace?.pendingCount || 0)

        const createRequest = async () => {
          const text = request.trim()
          if (!workspace || workspace.indexError || !text || busy) return
          setBusy(true)
          setError('')
          const before = navigation.current
          try {
            let intent = intents.current.get(workspaceId)
            if (!intent || intent.text !== text) {
              // crypto.randomUUID is not exposed on plain HTTP LAN installs.
              const bytes = crypto.getRandomValues(new Uint8Array(16))
              bytes[6] = (bytes[6] & 15) | 64
              bytes[8] = (bytes[8] & 63) | 128
              const hex = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('')
              const requestId = `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`
              intent = { workspaceId, text, requestId }
              intents.current.set(workspaceId, intent)
            }
            const value = await rpc('startWork', intent)
            intents.current.delete(workspaceId)
            requestsByWorkspace.current.delete(workspaceId)
            if (activeWorkspace.current === workspaceId) setRequest('')
            if (before === navigation.current) {
              showConversation(value.sessionId)
              setStatus(value.warning || '')
            }
          } catch (failure) {
            if (before === navigation.current) setError(failure instanceof Error ? failure.message : String(failure))
          } finally {
            setBusy(false)
          }
        }

        const sendFollowup = async (suggestion = null, intent = 'send') => {
          const text = (suggestion ? suggestion.question : draft).trim()
          if (!canReference || !selected || activeResult.current !== key || !documentText || !text || composer.transfer || sends.current.has(key)) return
          const prepareOnly = intent === 'draft'
          if (origin === 'unknown' && !prepareOnly && intent !== 'confirm-send') return
          if (suggestion && composer.failedSuggestion && suggestion !== composer.failedSuggestion) return
          if (suggestion && suggestion !== composer.failedSuggestion && suggestion !== composer.editingSuggestion && suggestion.id !== suggestionIds.current.get(key)) return
          sends.current.add(key)
          const revision = composer.revision
          updateComposer(key, old => ({ ...old, sending: true, transfer: '', transferFor: null, error: '', sent: false, questionSent: false }))
          try {
            // Never downgrade to a legacy RPC. The Host must recheck the exact
            // origin shown to the user and can refuse a stale confirmation.
            const reply = await rpc(prepareOnly ? 'prepareFollowup' : 'sendPageFollowup', {
              workspaceId: selected.workspaceId,
              sessionId: selected.sessionId,
              text,
              context: { resultId: selected.id, ...((suggestion ? suggestion.context : context) || {}) },
              ...(prepareOnly ? {} : { expectedOrigin: origin, ...(origin === 'unknown' ? { confirmCurrentPermissions: true } : {}) }),
            })
            if (prepareOnly) {
              if (reply?.delivery !== 'native-draft' || reply.sessionId !== selected.sessionId || typeof reply.text !== 'string') throw new Error(t('nativeUnavailable'))
              updateComposer(key, old => ({ ...old, sending: false, transferFor: suggestion,
                transfer: (suggestion ? old.suggestion === suggestion || old.editingSuggestion === suggestion || old.failedSuggestion === suggestion : old.revision === revision) ? reply.text : '',
              }))
              return
            }
            if (reply?.accepted !== true) throw new Error(t('uncertain'))
            updateComposer(key, old => suggestion ? { ...old, sending: false,
              questionSent: old.suggestion === suggestion || old.editingSuggestion === suggestion,
              failedSuggestion: null,
              suggestion: old.suggestion?.id === suggestion.id ? null : old.suggestion,
              editingSuggestion: old.editingSuggestion === suggestion ? null : old.editingSuggestion,
            } : { ...old, sending: false, sent: old.revision === revision,
              ...(old.revision === revision ? { draft: '', context: null } : {}),
            })
          } catch (failure) {
            updateComposer(key, old => ({ ...old, sending: false, error: failure instanceof Error ? failure.message : String(failure),
              ...(suggestion ? { failedSuggestion: suggestion } : {}),
            }))
          } finally {
            sends.current.delete(key)
          }
        }

        const openSession = async () => {
          if (!workId) return
          const uiWorkspace = ctx.get('uiWorkspace')
          if (uiWorkspace && typeof uiWorkspace.openSession === 'function') {
            try { await uiWorkspace.openSession(workId) } catch (failure) { setError(String(failure.message || failure)) }
          } else {
            setStatus(`${t('session')}: ${workId}`)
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

        const editing = composer.editingSuggestion
        const suggestion = editing || composer.suggestion
        const editorOpen = !mobile || composer.expanded || !!editing
        const editorText = editing ? editing.question : draft
        const labelFor = ctx => ctx?.selection?.label || (ctx?.action?.id ? `action: ${ctx.action.id}` : '')
        const contextLabel = labelFor(editing ? editing.context : context)
        const feedback = composer.error || (composer.questionSent ? t('questionSent') : composer.sent ? t('sent') : '')
        const canSend = canReference && !!documentText && !composer.sending && !composer.transfer
        const retry = composer.failedSuggestion && composer.failedSuggestion !== suggestion ? composer.failedSuggestion : null
        const clickIntent = origin === 'unknown' ? 'confirm-send' : 'send'
        const suggestAction = t(origin === 'unknown' ? 'confirmSend' : 'sendQuestion')
        const consentHint = origin === 'unknown' ? 'quire-page-send-notice' : undefined
        const toggleEditor = () => {
          if (!composer.expanded) focusEditor.current = key
          updateComposer(key, old => ({ ...old, expanded: !old.expanded }))
        }
        useEffect(() => {
          if (focusEditor.current && focusEditor.current === key && editorOpen) draftRef.current?.focus()
          focusEditor.current = null
        }, [key, editorOpen, editing?.id])
        const editorToggle = mobile && !editing ? h('button', { type: 'button', className: 'quire-btn', 'aria-expanded': !!composer.expanded,
          onClick: toggleEditor }, t(editorOpen ? 'hideEditor' : draft ? 'resumeDraft' : 'composeQuestion')) : null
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
                    }, workspaceId && !workspace ? h('option', { value: workspaceId, disabled: true }, t('workspaceMissing')) : null,
                    workspaces.map(workspace =>
                      h('option', { key: workspace.id, value: workspace.id },
                        workspace.resultCount > 0
                          ? `${workspace.title} (${workspace.resultCount})`
                          : workspace.title))),
                  ),
                h('textarea', {
                  className: 'quire-textarea',
                  value: request,
                  'aria-describedby': 'quire-start-permissions',
                  rows: mobile ? 2 : 3,
                  placeholder: t('workPlaceholder'),
                  disabled: busy || !workspace || !!workspace.indexError,
                  onChange: event => { requestsByWorkspace.current.set(workspaceId, event.target.value); setRequest(event.target.value) },
                  onFocus: keepVisible,
                  onKeyDown: event => {
                    if (event.key === 'Enter' && !event.nativeEvent?.isComposing && (event.ctrlKey || event.metaKey)) {
                      event.preventDefault()
                      void createRequest()
                    }
                  },
                }),
                h('small', { id: 'quire-start-permissions', className: 'quire-card-meta' }, t('workPermissions')),
                h('div', { className: 'quire-row', style: { justifyContent: 'flex-end' } },
                  intents.current.has(workspaceId) && !busy ? h('button', {
                    type: 'button', className: 'quire-btn', onClick: () => {
                      intents.current.delete(workspaceId); requestsByWorkspace.current.delete(workspaceId); setError(''); setRequest('')
                    },
                  }, t('discard')) : null,
                  h('button', {
                    type: 'button',
                    className: 'quire-btn primary',
                    disabled: busy || !workspace || !!workspace.indexError || !request.trim(),
                    onClick: () => void createRequest(),
                  }, busy ? t('running') : t('startWork')),
                ),
              ),
              h('div', { className: 'quire-list' },
                h('div', { className: 'quire-list-head' }, t('work')),
                state?.sessionListError ? h('p', { role: 'alert' }, state.sessionListError) : null,
                sessions.map(s => h('button', { type: 'button', key: `work-${s.sessionId}`,
                  className: `quire-card${s.sessionId === workId && !selected ? ' is-active' : ''}`,
                  onClick: () => showConversation(s.sessionId),
                }, h('span', { className: 'quire-card-title' }, s.title || s.sessionId),
                  h('span', { className: 'quire-card-meta' }, `${t(s.running ? 'running' : 'idle')} · ${formatTime(s.updatedAt)}`))),
                receipts.filter(r => !sessions.some(s => s.sessionId === r.sessionId) || ['unknown','prepared'].includes(r.delivery))
                  .map(r => h('div', { className: 'quire-pending', key: r.id }, r.text, ' · ',
                    r.delivery === 'accepted' ? t('session') : t('uncertain'), ' · ', r.sessionId)),
                h('div', { className: 'quire-list-head' }, h('span', null, t('results')), h('span', null, String(count))),
                workspace?.indexError ? h('p', { role: 'alert' }, String(workspace.indexError)) : null,
                results.length === 0 && !offset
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
                more || offset ? h('div', { className: 'quire-pager' },
                  h('button', { type: 'button', className: 'quire-btn', disabled: !offset, onClick: () => setOffset(Math.max(0, offset - 30)) }, t('previous')),
                  h('button', { type: 'button', className: 'quire-btn', disabled: !more, onClick: () => setOffset(offset + 30) }, t('next'))) : null,
              ),
            ) : null,
            showDetail ? h('section', { className: 'quire-detail' },
              workId
                ? h(React.Fragment, null,
                  h('div', { className: 'quire-detail-head' },
                    mobile
                      ? h('button', {
                        type: 'button',
                        className: 'quire-btn quire-back',
                        onClick: () => { navigation.current++; setDetailOpen(false) },
                        'aria-label': t('back'),
                      }, '←')
                      : null,
                    h('div', { className: 'quire-detail-title' },
                      h('h2', { title: selected?.title || work?.title || workId }, selected?.title || work?.title || t('conversation')),
                      !mobile && h('div', { className: 'quire-card-meta' },
                        [workspace?.title, work?.title || shortId(workId)].filter(Boolean).join(' · ')),
                    ),
                    mobile && selected && !selected.readOnly && work && h('button', { type: 'button', className: 'quire-btn quire-chat-link',
                      title: t('openConversation'), 'aria-describedby': 'quire-chat-activity',
                      onClick: () => showConversation(workId) }, t('shortChat')),
                    mobile ? h('details', { className: 'quire-details', key: key || workId,
                      onKeyDown: e => { if (e.key === 'Escape' && e.currentTarget.open) {
                        e.preventDefault(); e.stopPropagation(); e.currentTarget.open = false; e.currentTarget.querySelector('summary')?.focus()
                      } },
                      // A touch activation in Safari can blur without a new focus target.
                      // Do not close the disclosure before that button receives its click.
                      onBlur: e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false },
                    },
                      h('summary', { className: latestPage && latestPage.id !== selected?.id ? 'has-news' : undefined,
                        'aria-label': latestPage && latestPage.id !== selected?.id ? `${t('pageDetails')} · ${t('ready')}` : t('pageDetails'),
                        title: t('pageDetails'),
                      }, '⋯'),
                      h('div', { className: 'quire-detail-menu' },
                        selected && h('p', null, `${t('result')}: ${selected.title}`),
                        h('p', null, `${t('workspace')}: ${workspace?.title || workspaceId}`),
                        h('p', null, `${t('session')}: ${work?.title || workId}`),
                        latestPage && latestPage.id !== selected?.id && h('button', { type: 'button', className: 'quire-btn', onClick: () => void openResult(latestPage) }, `${t('ready')} · ${latestPage.title}`),
                        h('button', { type: 'button', className: 'quire-btn', disabled: !classified || !!selected?.readOnly, onClick: openSession }, t('nativePermissions')),
                      ),
                    ) : h('button', { type: 'button', className: 'quire-btn', disabled: !classified, onClick: openSession }, t(origin === 'native' ? 'openSession' : 'nativePermissions')),
                  ),
                  h('div', { className: 'quire-notices' },
                    !mobile && selected && work ? h('button', { type: 'button', className: 'quire-btn', onClick: () => showConversation(workId) }, t('openConversation')) : null,
                    (selected || !mobile) && latestPage && latestPage.id !== selected?.id ? h('button', { type: 'button', className: 'quire-btn',
                      onClick: () => void openResult(latestPage) }, `${t(selected ? 'openNewPage' : 'ready')} · ${latestPage.title}`) : null,
                    mobile && (refreshError || error || status) ? h('span', { role: 'status' }, error || refreshError || status) : null),
                  work && (selected && canReference || sessionCanEmbed) && SessionProvider && renderSlot ? h(SessionArea, { key: workId, SessionProvider, renderSlot, sessionId: workId,
                    page: key, mobile, transfer: ['unknown', 'native'].includes(origin) ? composer.transfer : '', onTransferred: success => {
                      if (!success) { updateComposer(key, old => ({ ...old, error: t('nativeUnavailable') })); return }
                      setNativeConsent(consentKey)
                      editComposer({ transfer: '', transferFor: null, error: '',
                        ...(composer.transferFor && composer.transferFor.id === composer.suggestion?.id ? { suggestion: null } : {}),
                         ...(composer.transferFor && composer.transferFor === editing ? { editingSuggestion: null } : {}),
                         ...(composer.transferFor && composer.transferFor === composer.failedSuggestion ? { failedSuggestion: null } : {}),
                      })
                      showConversation(workId)
                    }, onNative: openSession, onConversation: () => showConversation(workId) })
                    : work && !classified ? h('p', { role: 'status' }, t('loading'))
                    : work && !selected && !sessionCanEmbed ? h('div', { className: 'quire-empty' },
                      h('p', null, t(consentRequired ? 'unknownOrigin' : 'restrictedOrigin')),
                      consentRequired ? h('button', { type: 'button', className: 'quire-btn', onClick: () => setNativeConsent(consentKey) }, t('consent')) : null)
                    : h('p', { role: 'status', className: 'quire-card-meta' }, state?.sessionListError || t(selected ? 'readonlyPage' : state ? 'nativeUnavailable' : 'loading')),
                  selected ? h('div', { className: 'quire-frame-wrap' },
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
                  ) : null,
                  selected && !selected.readOnly ? h('div', { className: 'quire-followup' },
                     consentHint && (suggestion || editorOpen || retry) ? h('span', { id: consentHint, className: 'quire-card-meta' }, t('oneSendNotice')) : null,
                     retry ? h('div', { className: 'quire-question-actions' },
                      h('p', { className: 'quire-question', tabIndex: 0 }, `${t('failedQuestion')}: ${retry.question}`),
                       h('button', { type: 'button', className: 'quire-btn', disabled: !canSend, 'aria-describedby': consentHint,
                         onClick: () => void sendFollowup(retry, clickIntent) }, t(origin === 'unknown' ? 'confirmSend' : 'retryQuestion')),
                      h('button', { type: 'button', className: 'quire-btn', disabled: composer.sending,
                        onClick: () => editComposer({ failedSuggestion: null, error: '', transfer: '' }) }, t('dismiss')),
                    ) : null,
                    suggestion && !editing ? h(React.Fragment, null,
                      h('p', { className: 'quire-question', 'aria-label': t('suggestion'), tabIndex: 0 }, suggestion.question),
                      labelFor(suggestion.context) ? h('span', { className: 'quire-card-meta' }, `${t('selected')}: ${labelFor(suggestion.context)}`) : null,
                      h('div', { className: 'quire-question-actions' },
                         h('button', { type: 'button', className: 'quire-btn primary', disabled: !canSend || !!retry, 'aria-describedby': consentHint,
                           onClick: () => void sendFollowup(suggestion, clickIntent) }, suggestAction),
                        h('button', { type: 'button', className: 'quire-btn', disabled: !canReference || composer.sending,
                          onClick: () => {
                            if (suggestion.id !== suggestionIds.current.get(key)) return
                            focusEditor.current = key
                            editComposer({ editingSuggestion: suggestion })
                            } }, t('editQuestion')),
                          editorToggle,
                      ),
                    ) : null,
                      !suggestion ? editorToggle : null,
                    contextLabel && (editorOpen || !suggestion)
                      ? h('div', { className: 'quire-context' },
                        h('span', null, `${t('selected')}: ${contextLabel}`),
                        editing ? null : h('button', { type: 'button', onClick: () => editComposer({ context: null }), 'aria-label': t('clear') }, '×'),
                      )
                      : null,
                    editorOpen ? h('textarea', {
                      key: editing ? 'edit-question' : 'free-draft',
                      ref: draftRef,
                      className: 'quire-textarea',
                      value: editorText,
                      rows: 2, maxLength: 18000,
                      'aria-label': t(editing ? 'editQuestion' : 'followUp'),
                      placeholder: t('followUpPlaceholder'),
                      onChange: event => editComposer(editing ? { editingSuggestion: { ...editing, question: event.target.value } } : { draft: event.target.value }),
                      onFocus: keepVisible,
                       enterKeyHint: origin === 'unknown' ? 'enter' : 'send',
                      onKeyDown: event => {
                        const composing = event.nativeEvent?.isComposing === true || event.nativeEvent?.keyCode === 229 || event.keyCode === 229
                         if (origin !== 'unknown' && event.key === 'Enter' && !event.shiftKey && !composing && (mobile || event.ctrlKey || event.metaKey)) {
                          event.preventDefault()
                          void sendFollowup(editing)
                        }
                      },
                    }) : null,
                     (feedback || editorOpen) ? h('div', { className: 'quire-actions' },
                       h('span', { className: composer.error ? 'quire-error' : 'quire-status', role: composer.error ? 'alert' : 'status' },
                         feedback),
                       composer.error && ['unknown', 'native'].includes(origin) && (composer.failedSuggestion || draft.trim()) ? h('button', {
                         type: 'button', className: 'quire-btn', disabled: !canSend,
                         onClick: () => void sendFollowup(composer.failedSuggestion || null, 'draft'),
                       }, t('prepareQuestion')) : null,
                      editing ? h('button', { type: 'button', className: 'quire-btn', onClick: () => editComposer({ editingSuggestion: null }) }, t('cancelEdit')) : null,
                      editorOpen ? h('button', {
                        type: 'button',
                         className: 'quire-btn primary',
                         'aria-describedby': consentHint,
                         disabled: !canSend || !editorText.trim() || !!(editing && retry),
                         onClick: () => void sendFollowup(editing, clickIntent),
                       }, editing ? suggestAction : t(origin === 'unknown' ? 'confirmSend' : 'send')) : null,
                    ) : null,
                  ) : null,
                )
                : h('div', { className: 'quire-empty' },
                  h('h2', null, t('emptyTitle')),
                  h('p', null, t('chooseWork')),
                ),
            ) : null,
          ),
        )
      }

      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
        children: { 'quire.work': { kind: 'single', scope: 'session' } },
      }, Panel))
      ctx.slots.inject('quire.work', () => ctx.slots.register({ name: 'quire.work', locale: NS }, WorkContent))
      ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register({
        name: 'conversation.session.header.actions', id: 'quire.continue', locale: NS,
      }, FromSession))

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
      inject: ['slots', 'connection', 'locale', 'layout', 'sessions', 'uiSession', 'uiWorkspace', 'workspaces'],
      apply,
    }
  },
})
