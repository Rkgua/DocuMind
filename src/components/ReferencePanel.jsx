import { useState, useCallback } from 'react'
import { ChevronRight, FileText } from 'lucide-react'

function ReferencePanel({ sources = [] }) {
  const [isExpanded, setIsExpanded] = useState(false)

  const handleToggle = useCallback(() => {
    setIsExpanded(prev => !prev)
  }, [])

  if (!sources || sources.length === 0) return null

  return (
    <div className="reference-panel">
      <button className="reference-toggle" onClick={handleToggle} aria-expanded={isExpanded}>
        <ChevronRight size={14} className={isExpanded ? 'rotated' : ''} />
        参考来源 ({sources.length})
      </button>
      {isExpanded && (
        <div className="reference-sources">
          {sources.map((ref, idx) => (
            <div key={ref.title + ref.snippet?.slice(0, 20) || idx} className="reference-source">
              <div className="source-title">
                <FileText size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                {ref.title}{ref.page ? ` · ${ref.page}` : ''}
              </div>
              <div className="source-snippet">{ref.snippet || ''}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default ReferencePanel
