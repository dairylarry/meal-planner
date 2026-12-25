import { useNavigate } from 'react-router-dom'

// shortcut: { label, to }, a link to a related page in the top right corner
export default function Page({ title, shortcut, children }) {
  const navigate = useNavigate()
  return (
    <main className="page">
      <nav className="page-nav">
        <button className="back" onClick={() => navigate('/')}>← Home</button>
        {shortcut && <button className="back" onClick={() => navigate(shortcut.to)}>{shortcut.label} →</button>}
      </nav>
      {title && <h1>{title}</h1>}
      {children}
    </main>
  )
}

export const NoWeek = () => <p>No meal plan yet.</p>
