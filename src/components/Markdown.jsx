import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

const components = {
  table: ({ node, ...props }) => (
    <div className="table-wrap">
      <table {...props} />
    </div>
  ),
}

export default function Markdown({ children }) {
  if (!children) return null
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
      {children}
    </ReactMarkdown>
  )
}
