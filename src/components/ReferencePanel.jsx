import { ChevronDown, FileText } from 'lucide-react'

function pageLabel(page) {
  if (!page || page === 'None') return ''
  return /^\d+$/.test(page) ? `第 ${page} 页` : page
}

export default function ReferencePanel({ sources = [] }) {
  if (!sources?.length) return null
  return (
    <section className="sources" aria-label="参考来源">
      {sources.map((source, index) => (
        <details key={source.chunk_id || index} open={index === 0}>
          <summary>
            <FileText size={16} />
            <span className="truncate" title={source.title}>{source.title}</span>
            <span>{pageLabel(source.page)}</span>
            <ChevronDown size={16} />
          </summary>
          <div className="snippet">{source.snippet}</div>
        </details>
      ))}
    </section>
  )
}
