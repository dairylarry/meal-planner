import { useNavigate } from 'react-router-dom'

export default function Page({ title, children }) {
  const navigate = useNavigate()
  return (
    <main className="page">
      <button className="back" onClick={() => navigate('/')}>← Home</button>
      {title && <h1>{title}</h1>}
      {children}
    </main>
  )
}

export const NoWeek = () => <p>No meal plan yet.</p>
