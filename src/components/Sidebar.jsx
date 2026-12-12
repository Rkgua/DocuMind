import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Eye, FileText, Link2, LoaderCircle, MessageSquare, PanelLeftClose, Plus,
  SquarePen, Trash2, Upload, X,
} from 'lucide-react'
import RobotAvatar from './RobotAvatar'

function Dialog({ title, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog ref={ref} aria-label={title} onCancel={onClose}
      onClick={e => { if (e.target === ref.current) onClose() }}>
      <div className="modal-content">
        <header>
          <h2>{title}</h2>
          <button className="icon" aria-label="关闭" onClick={onClose}><X /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

function DocumentPreview({ doc, onClose }) {
  const [chunks, setChunks] = useState(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    fetch(`/api/documents/${doc.id}/chunks`, { signal: controller.signal })
      .then(res => {
        if (!res.ok) throw new Error()
        return res.json()
      })
      .then(data => setChunks(data.chunks || []))
      .catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [doc.id])

  return (
    <Dialog title={doc.title || doc.name} onClose={onClose}>
      <div className="preview">
        {failed ? <p role="alert">预览加载失败，请重新打开。</p> :
          !chunks ? <p role="status">正在加载原文…</p> :
            !chunks.length ? <p>暂无可预览内容</p> :
              chunks.map((chunk, i) => (
                <article key={chunk.id}>
                  <small title={chunk.id}>片段 {i + 1} / {chunks.length}</small>
                  <p>{chunk.content}</p>
                </article>
              ))}
      </div>
    </Dialog>
  )
}

function ImportDialog({ tab, onTab, busy, error, onSubmit }) {
  const [dragging, setDragging] = useState(false)
  const [url, setUrl] = useState('')
  const picker = useRef(null)

  function upload(files) {
    if (!files.length || busy) return
    const form = new FormData()
    for (const file of files) form.append('files', file)
    onSubmit('upload', { body: form }, files.length)
  }

  return (
    <Dialog title="导入资料" onClose={() => onTab(null)}>
      <div className="import-body">
        <div className="tabs">
          <button aria-pressed={tab === 'file'} disabled={!!busy} onClick={() => onTab('file')}><Upload />上传文档</button>
          <button aria-pressed={tab === 'web'} disabled={!!busy} onClick={() => onTab('web')}><Link2 />导入网页</button>
        </div>
        {busy ? <p className="processing" role="status"><LoaderCircle />{busy}</p> :
          tab === 'file' ? (
            <>
              <input type="file" multiple hidden ref={picker} accept=".pdf,.doc,.docx,.ppt,.pptx,.md,.txt"
                onChange={e => { upload(e.target.files); e.target.value = '' }} />
              <button className={`drop-zone ${dragging ? 'dragging' : ''}`}
                onClick={() => picker.current.click()}
                onDragOver={e => { e.preventDefault(); setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={e => { e.preventDefault(); setDragging(false); upload(e.dataTransfer.files) }}>
                <Upload size={26} />
                <strong>选择文档或拖放到这里</strong>
                <span>支持 PDF、Word、PPT、Markdown 和 TXT，可多选</span>
              </button>
            </>
          ) : (
            <form onSubmit={e => {
              e.preventDefault()
              onSubmit('scrape', { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: url.trim() }) })
            }}>
              <input type="url" aria-label="网页链接" autoFocus placeholder="粘贴网页链接" required
                value={url} onChange={e => setUrl(e.target.value)} />
              <button className="primary" disabled={!url.trim()}>导入</button>
            </form>
          )}
        {error && <p role="alert">{error}</p>}
      </div>
    </Dialog>
  )
}

export default function Sidebar({
  visible, mobile, onClose, historyVersion, sessionId, selectedDocs, onDocsChange,
  onTotalDocsChange, onNewChat, onLoadHistory, libraryRef, importTab, onImport,
}) {
  const [documents, setDocuments] = useState([])
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState('')
  const [importError, setImportError] = useState('')
  const [notice, setNotice] = useState('')
  const knownIds = useRef(new Set())
  const closeButton = useRef(null)

  const loadDocuments = useCallback(async () => {
    try {
      const res = await fetch('/api/documents')
      if (!res.ok) throw new Error()
      const { documents: docs = [] } = await res.json()
      setDocuments(docs)
      const ids = docs.map(doc => doc.id)
      const previous = knownIds.current
      onDocsChange(selected => ids.filter(id => selected.includes(id) || !previous.has(id)))
      knownIds.current = new Set(ids)
      onTotalDocsChange(ids)
    } catch {
      setError('资料列表加载失败')
    } finally {
      setLoading(false)
    }
  }, [onDocsChange, onTotalDocsChange])

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch('/api/conversations')
      if (!res.ok) throw new Error()
      const data = await res.json()
      setHistory(data.conversations || [])
    } catch {
      setError('最近对话加载失败')
    }
  }, [])

  useEffect(() => { Promise.resolve().then(loadDocuments) }, [loadDocuments])
  useEffect(() => { Promise.resolve().then(loadHistory) }, [historyVersion, loadHistory])
  useEffect(() => {
    if (visible && mobile) closeButton.current?.focus()
  }, [visible, mobile])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 3500)
    return () => clearTimeout(timer)
  }, [notice])

  function changeTab(tab) {
    setImportError('')
    onImport(tab)
  }

  async function importData(endpoint, options, count) {
    if (busy) return
    const files = endpoint === 'upload'
    setImportError('')
    setBusy(files ? `正在解析 ${count} 份文档…` : '正在提取网页内容…')
    try {
      const res = await fetch(`/api/documents/${endpoint}`, { method: 'POST', ...options })
      const data = await res.json()
      if (!res.ok) {
        setImportError(typeof data.detail === 'string' ? data.detail : '导入失败，请检查资料格式。')
        return
      }
      if (files && !data.files?.length) {
        setImportError('文档中没有可解析的内容。')
        return
      }
      setBusy('正在更新资料列表…')
      await loadDocuments()
      setNotice(files ? `已导入 ${data.files.length} / ${count} 份文档` : '已导入网页')
      onImport(null)
      if (mobile) onClose()
    } catch {
      setImportError('导入失败，请检查服务连接后重试。')
    } finally {
      setBusy('')
    }
  }

  async function openHistory(id) {
    try {
      const res = await fetch(`/api/conversations/${id}`)
      if (!res.ok) throw new Error()
      const data = await res.json()
      onLoadHistory(data.messages, id)
      if (mobile) onClose()
    } catch {
      setError('无法打开对话')
    }
  }

  async function remove(kind, item) {
    if (!window.confirm(`确定删除「${item.title || item.name}」吗？`)) return
    try {
      const res = await fetch(`/api/${kind}/${item.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error()
      if (kind === 'documents') {
        setDocuments(prev => prev.filter(doc => doc.id !== item.id))
        onDocsChange(prev => prev.filter(id => id !== item.id))
        onTotalDocsChange(prev => prev.filter(id => id !== item.id))
      } else {
        setHistory(prev => prev.filter(h => h.id !== item.id))
        if (sessionId === item.id) onNewChat()
      }
    } catch {
      setError('删除失败，请重试')
    }
  }

  return (
    <>
      <aside hidden={!visible} className="sidebar" aria-label="资料与最近对话"
        onKeyDown={e => { if (e.key === 'Escape') onClose() }}>
        <div className="brand">
          <RobotAvatar size={44} />DocuMind
          <button ref={closeButton} className="icon" onClick={onClose} aria-label="收起资料侧栏"><PanelLeftClose /></button>
        </div>
        <button className="secondary new-chat" onClick={() => { onNewChat(); if (mobile) onClose() }}>
          <SquarePen />新建对话
        </button>
        <div className="sidebar-scroll">
          {error && (
            <div className="error" role="alert">
              {error}
              <button onClick={() => { setError(''); loadDocuments(); loadHistory() }}>刷新</button>
            </div>
          )}
          <section className="library" ref={libraryRef} tabIndex={-1} aria-label="我的资料">
            <h2>我的资料
              <button className="icon" title="添加资料" aria-label="添加资料" onClick={() => changeTab('file')}><Plus /></button>
            </h2>
            {loading ? <p>正在加载…</p> : !documents.length ? <p>还没有资料</p> :
              documents.map(doc => (
                <div key={doc.id} className="side-row">
                  <label title={[doc.title || doc.name, doc.pages].filter(Boolean).join(' · ')}>
                    <input type="checkbox" checked={selectedDocs.includes(doc.id)}
                      onChange={e => {
                        const checked = e.target.checked
                        onDocsChange(prev => checked ? [...prev, doc.id] : prev.filter(id => id !== doc.id))
                      }} />
                    <FileText /><span className="truncate">{doc.title || doc.name}</span>
                  </label>
                  <div className="row-actions">
                    <button className="icon" onClick={() => setPreview(doc)} title="预览文档" aria-label={`预览 ${doc.name}`}><Eye /></button>
                    <button className="icon delete" onClick={() => remove('documents', doc)} title="删除文档" aria-label={`删除 ${doc.name}`}><Trash2 /></button>
                  </div>
                </div>
              ))}
          </section>
          <section>
            <h2>最近对话</h2>
            {!history.length && <p>还没有对话</p>}
            {history.map(h => (
              <div key={h.id} className={`side-row ${sessionId === h.id ? 'active' : ''}`}>
                <button className="history-item" onClick={() => openHistory(h.id)}
                  title={[h.title, h.created_at || h.date].filter(Boolean).join(' · ')}>
                  <MessageSquare /><span className="truncate">{h.title || '新对话'}</span>
                </button>
                <div className="row-actions">
                  <button className="icon delete" onClick={() => remove('conversations', h)} title="删除对话" aria-label={`删除 ${h.title}`}><Trash2 /></button>
                </div>
              </div>
            ))}
          </section>
        </div>
      </aside>
      {preview && <DocumentPreview doc={preview} onClose={() => setPreview(null)} />}
      {importTab && <ImportDialog tab={importTab} onTab={changeTab} onSubmit={importData} busy={busy} error={importError} />}
      {!importTab && (busy || notice || importError) && (
        <div className="notice" role="status">
          {busy || importError || notice}
          {importError && <button className="icon" onClick={() => setImportError('')} aria-label="关闭"><X /></button>}
        </div>
      )}
    </>
  )
}
