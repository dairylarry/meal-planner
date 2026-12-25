import { useNavigate } from 'react-router-dom'

const LINKS = [
  ['/meals', 'Meals'],
  ['/shopping', 'Shopping list'],
  ['/targets', 'Macro targets'],
  ['/huel', 'Huel'],
  ['/master-list', 'Master shopping list'],
]

export default function Home() {
  const navigate = useNavigate()
  return (
    <main className="home">
      <h1>Meal Planner</h1>
      <nav className="home-nav">
        {LINKS.map(([to, label]) => <button key={to} onClick={() => navigate(to)}>{label}</button>)}
      </nav>
    </main>
  )
}
