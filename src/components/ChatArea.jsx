import { useState, useRef, useEffect, useCallback } from 'react'
import { Send, Square, Trash2, Sparkles, PanelLeft, ArrowDown } from 'lucide-react'
import MarkdownRenderer from './MarkdownRenderer'
import ReferencePanel from './ReferencePanel'
function ChatArea({ messages, onSend, onStop, isStreaming, references = {}, onNewChat, onInputActivity, onToggleSidebar, onOpenLibrary, selectedCount, totalCount, mode, onModeChange }) {
  const [input, setInput] = useState('')
  const [awayFromBottom, setAwayFromBottom] = useState(false)
  const followRef = useRef(true)
  const inputRef = useRef('')
  const messagesEndRef = useRef(null)
  const textareaRef = useRef(null)
  const scrollContainerRef = useRef(null)

  // 平滑滚动至最新内容（流式输出时用 instant 避免卡顿）
  useEffect(() => {
    const container = scrollContainerRef.current
    if (!container) return
    if (followRef.current) {
      messagesEndRef.current?.scrollIntoView({
        behavior: isStreaming ? 'auto' : 'smooth',
        block: 'end',
      })
    }
  }, [messages, isStreaming])

  // Auto resize textarea
  useEffect(() => {
    const ta = textareaRef.current
    if (ta) {
      ta.style.height = 'auto'
      ta.style.height = Math.min(ta.scrollHeight, 200) + 'px'
    }
  }, [input])

  const handleSend = useCallback(() => {
    const text = inputRef.current.trim()
    if (!text || isStreaming || (mode === 'documents' && !selectedCount)) return
    followRef.current = true
    onSend(text)
    setInput('')
    inputRef.current = ''
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
  }, [onSend, isStreaming, selectedCount, mode])

  const handleKeyDown = useCallback((e) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }, [handleSend])

  const handleClearContext = useCallback(() => {
    if (onNewChat) onNewChat()
  }, [onNewChat])

  const hasMessages = messages.length > 0

  return (
    <main className="chat-area">
      {/* Header */}
      <div className="chat-header">
        <button className="chat-action-btn" onClick={onToggleSidebar} aria-label="展开或收起资料侧栏"><PanelLeft size={20} /></button>
        <span className="chat-title">
          {hasMessages ? '当前对话' : '智能文档助手'}
        </span>
        <span className="chat-model-badge">
          <Sparkles size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
          {mode === 'general' ? '通用问答 · 未联网' : '基于资料回答'}
        </span>
      </div>

      {/* Messages */}
      <div className="chat-messages" ref={scrollContainerRef} style={{ position: 'relative' }} onScroll={() => {
        const el = scrollContainerRef.current
        followRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 100
        setAwayFromBottom(!followRef.current)
      }}>
        {!hasMessages ? (
          <div className="empty-state">
            <div className="empty-title">DocuMind 智能文档助手</div>
            <div className="empty-subtitle">
              {totalCount ? `已有 ${totalCount} 份资料。选择文档后，开始提问或试试下面的任务。` : '把文档和网页变成可以对话的知识。先导入一份资料，开始探索。'}
            </div>
            <button className="primary-cta" onClick={onOpenLibrary}>{totalCount ? '管理与选择资料' : '上传文档 / 导入网页'}</button>
            {selectedCount > 0 && <div className="starter-prompts">{['总结所选资料的核心内容', '提取关键结论并列出依据', '整理资料中的待办事项'].map(prompt => <button key={prompt} onClick={() => { setInput(prompt); inputRef.current = prompt; textareaRef.current?.focus() }}>{prompt}</button>)}</div>}
          </div>
        ) : (
          <div className="message-container">
            {messages.map((msg, idx) => (
              <div
                key={msg.id || idx}
                className={`message-wrapper ${msg.role}`}
              >
                <div className={`message-bubble ${msg.role}`}>
                  {msg.role === 'ai' || msg.role === 'assistant' ? (
                    <div className="message-content">
                      {msg.content ? (
                        <MarkdownRenderer content={msg.content} />
                      ) : !msg.status ? (
                        <span className="typing-cursor" />
                      ) : null}
                      {msg.status && <div className="message-status" role="status">{msg.status === 'stopped' ? '已停止生成' : '回答中断，可重试'} <button disabled={isStreaming || (mode === 'documents' && !selectedCount)} onClick={() => onSend(msg.retryText)}>重新回答</button></div>}
                      {(msg.role === 'ai' || msg.role === 'assistant') && msg.content && (
                        <ReferencePanel sources={references[msg.id]} />
                      )}
                    </div>
                  ) : (
                    <div style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</div>
                  )}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="chat-input-area">
        {awayFromBottom && <button className="jump-latest" onClick={() => { followRef.current = true; messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); setAwayFromBottom(false) }}><ArrowDown size={14} />回到最新回答</button>}
        <div className="input-context">
          <select aria-label="回答模式" value={mode} disabled={isStreaming} onChange={e => onModeChange(e.target.value)}><option value="documents">资料问答</option><option value="general">通用问答（未联网）</option></select>
          {mode === 'documents' ? <button className="source-scope" onClick={onOpenLibrary}>{selectedCount ? `已选 ${selectedCount} 份资料 · 修改范围` : totalCount ? '尚未选择资料 · 点击选择' : '先导入资料，再开始提问'}</button> : <span className="source-scope">基于模型知识，不检索资料或实时网页</span>}
        </div>
        <div className="chat-input-wrapper">
          <textarea
            ref={textareaRef}
            aria-label="输入问题"
            placeholder={isStreaming ? 'AI 正在回答中，可继续输入补充问题...' : '输入您的问题... (Shift+Enter 换行)'}
            value={input}
            onFocus={() => onInputActivity?.(true)}
            onBlur={() => { if (!input.trim()) onInputActivity?.(false) }}
            onChange={(e) => {
              const nextValue = e.target.value
              setInput(nextValue)
              inputRef.current = nextValue
              onInputActivity?.(Boolean(nextValue.trim()))
            }}
            onKeyDown={handleKeyDown}
            rows={1}
          />
          <div className="chat-input-actions">
            <button
              className="chat-action-btn"
              onClick={handleClearContext}
              title="新建对话"
              aria-label="新建对话"
            >
              <Trash2 size={18} />
            </button>
            {isStreaming ? (
              <button
                className="chat-action-btn stop-btn"
                onClick={onStop}
                title="停止生成"
                aria-label="停止生成"
              >
                <Square size={16} />
              </button>
            ) : (
              <button
                className="chat-action-btn send-btn"
                onClick={handleSend}
                disabled={!input.trim() || (mode === 'documents' && !selectedCount)}
                title="发送"
                aria-label="发送问题"
              >
                <Send size={16} />
              </button>
            )}
          </div>
        </div>
        <div className="chat-input-hint">
          {isStreaming ? '点击 ■ 停止生成 · 也可继续输入补充问题' : 'Enter 发送 · Shift+Enter 换行'}
        </div>
      </div>
    </main>
  )
}

export default ChatArea
