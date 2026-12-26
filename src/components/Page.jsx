import { useNavigate } from 'react-router-dom'

// shortcut: { label, to }, a link to a related page in the top right corner
// toggle: a control under the shortcut, level with the title
export default function Page({ title, shortcut, toggle, children }) {
  const navigate = useNavigate()
  return (
    <main className="page">
      <nav className="page-nav">
        <button className="back" onClick={() => navigate('/')}>← Home</button>
        {shortcut && <button className="back" onClick={() => navigate(shortcut.to)}>{shortcut.label} →</button>}
      </nav>
      {title && (toggle ? <div className="title-row"><h1>{title}</h1>{toggle}</div> : <h1>{title}</h1>)}
      {children}
    </main>
  )
}

export const NoWeek = () => <p className="no-week">No meals generated for this week.</p>
