import { useState, useRef, useEffect, useLayoutEffect } from 'react'
import {
  AlignLeft, ArrowDown, ArrowUp, Files, Link2, ListChecks, Moon, PanelLeft,
  Plus, ScanText, Square, SquarePen, Sun, Upload,
} from 'lucide-react'
import MarkdownRenderer from './MarkdownRenderer'
import ReferencePanel from './ReferencePanel'
import RobotAvatar from './RobotAvatar'
import './ChatCompanion.css'

const starters = [
  { icon: AlignLeft, label: '总结要点', prompt: '总结所选资料的核心内容' },
  { icon: ScanText, label: '提取依据', prompt: '提取关键结论并列出依据' },
  { icon: ListChecks, label: '整理待办', prompt: '整理资料中的待办事项' },
]

function Answer({ message, sources, status, canRetry, onRetry, mode }) {
  return (
    <article className="answer">
      <div className="byline">
        <RobotAvatar status={status} /> DocuMind
        {status === 'thinking' && (
          <span className="thinking" role="status">{mode === 'documents' ? '正在查找资料…' : '正在思考…'}</span>
        )}
      </div>
      {message.content && (
        <div className="markdown"><MarkdownRenderer content={message.content} /></div>
      )}
      {message.status && (
        <div className="message-status" role="status">
          {message.status === 'stopped' ? '已停止生成' : '回答中断'}
          <button disabled={!canRetry} onClick={() => onRetry(message.retryText)}>重新回答</button>
        </div>
      )}
      <ReferencePanel sources={sources} />
    </article>
  )
}

export default function ChatArea({
  messages, onSend, onStop, isStreaming, references, onNewChat, onInputActivity,
  onToggleSidebar, onOpenLibrary, selectedCount, totalCount, mode, onModeChange,
  robotStatus, onGreet, onImport, sidebarOpen, inert, light, onToggleTheme,
}) {
  const [input, setInput] = useState('')
  const [away, setAway] = useState(false)
  const textarea = useRef(null)
  const thread = useRef(null)
  const general = mode === 'general'
  const chatting = messages.length > 0
  const firstVisit = !chatting && !general && !totalCount
  const canSend = !isStreaming && (general || selectedCount > 0)
  const startId = messages[0]?.id

  useLayoutEffect(() => {
    const el = textarea.current
    if (el) {
      el.style.height = 'auto'
      el.style.height = el.scrollHeight + 'px'
    }
  }, [input, firstVisit, chatting])

  // 切换会话时定位到末尾。用户向上阅读时暂停跟随流式输出。
  useEffect(() => {
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight
  }, [startId, chatting])

  useEffect(() => {
    if (!away && thread.current) thread.current.scrollTop = thread.current.scrollHeight
  }, [messages, references, away])

  function send(text, retry = false) {
    if (!text.trim() || !canSend) return
    setAway(false)
    onSend(text.trim())
    if (!retry) setInput('')
  }

  function handleKeyDown(event) {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      send(input)
    }
  }

  let title = '想从资料里了解什么？'
  let subtitle = `已选 ${selectedCount} 份资料，回答会附上原文出处。`
  if (general) {
    title = '今天想聊点什么？'
    subtitle = '通用问答不读取资料，也不联网。'
  } else if (firstVisit) {
    title = '先导入一份资料'
    subtitle = '上传文档或粘贴网页链接，提问时可以查看原文。'
  } else if (!selectedCount) {
    title = '选择要提问的资料'
    subtitle = '在资料库中勾选一份或多份文档。'
  }

  return (
    <main className="chat-area" inert={inert} data-sidebar-open={sidebarOpen}>
      <header className="chat-header">
        {!sidebarOpen && (
          <button className="icon" onClick={onToggleSidebar} aria-label="展开资料侧栏"><PanelLeft /></button>
        )}
        <h1 className="truncate">{messages[0]?.content || '新对话'}</h1>
        <button className="icon" onClick={onToggleTheme} aria-label={light ? '切换深色模式' : '切换浅色模式'}>
          {light ? <Moon /> : <Sun />}
        </button>
        <button className="icon" onClick={onNewChat} title="新建对话" aria-label="新建对话"><SquarePen /></button>
      </header>

      {chatting && (
        <div className="thread" ref={thread} onScroll={({ currentTarget: el }) => {
          setAway(el.scrollHeight - el.scrollTop - el.clientHeight > 100)
        }}>
          <div className="column messages">
            {messages.map((msg, i) => msg.role === 'user' ? (
              <div key={msg.id || i} className="question">{msg.content}</div>
            ) : (
              <Answer key={msg.id || i} message={msg} sources={references[msg.id]}
                status={i === messages.length - 1 ? robotStatus : undefined}
                mode={mode} canRetry={canSend} onRetry={text => send(text, true)} />
            ))}
          </div>
        </div>
      )}

      <div className={chatting ? 'dock' : 'welcome'}>
        <div className="column">
          {!chatting && (
            <div className="intro">
              <button className="orbit" aria-label="和 DocuMind 打招呼" title="和我打个招呼" onClick={onGreet}>
                <RobotAvatar status={robotStatus} size={168} />
              </button>
              <h2>{title}</h2>
              <p>{subtitle}</p>
            </div>
          )}
          {firstVisit ? (
            <div className="first-actions">
              <button className="primary" onClick={() => onImport('file')}><Upload />上传文档</button>
              <button className="secondary" onClick={() => onImport('web')}><Link2 />导入网页</button>
              <p>支持 PDF、Word、PPT、Markdown 和 TXT</p>
              <button className="text-btn" onClick={() => onModeChange('general')}>切换到通用问答</button>
            </div>
          ) : (
            <>
              {chatting && away && (
                <button className="jump secondary" onClick={() => setAway(false)}><ArrowDown />回到最新回答</button>
              )}
              <div className="composer">
                <textarea ref={textarea} rows={1} value={input} aria-label="输入问题"
                  placeholder={isStreaming ? '可以继续输入补充问题…' : chatting ? '继续追问…' : general ? '输入问题…' : '针对所选资料提问…'}
                  onFocus={() => onInputActivity(true)}
                  onBlur={() => onInputActivity(false)}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={handleKeyDown} />
                <div className="tools">
                  <button className="icon add" onClick={() => onImport('file')} title="导入资料" aria-label="导入资料"><Plus /></button>
                  <select aria-label="回答模式" value={mode} disabled={isStreaming} onChange={e => onModeChange(e.target.value)}>
                    <option value="documents">资料问答</option>
                    <option value="general">通用问答</option>
                  </select>
                  {general ? <span className="offline">未联网</span> :
                    <button className="scope" onClick={totalCount ? onOpenLibrary : () => onImport('file')}>
                      <Files />{selectedCount ? `${selectedCount} 份资料` : totalCount ? '选择资料' : '导入资料'}
                    </button>}
                  {isStreaming ? (
                    <button className="icon send" aria-label="停止生成" onClick={onStop}><Square size={15} fill="currentColor" /></button>
                  ) : (
                    <button className="icon send" title="Enter 发送 · Shift+Enter 换行" aria-label="发送问题"
                      disabled={!canSend || !input.trim()} onClick={() => send(input)}><ArrowUp /></button>
                  )}
                </div>
              </div>
              {!chatting && !general && selectedCount > 0 && (
                <div className="starters">
                  {starters.map(({ icon: Icon, label, prompt }) => (
                    <button key={label} onClick={() => { setInput(prompt); textarea.current.focus() }}>
                      <Icon />{label}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
        {chatting && (
          <button className="chat-companion" aria-label="和 DocuMind 打招呼" title="和我打个招呼"
            disabled={isStreaming} onClick={onGreet}>
            <RobotAvatar status={robotStatus} size={256} />
          </button>
        )}
      </div>
    </main>
  )
}
