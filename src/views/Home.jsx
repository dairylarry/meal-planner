import { useNavigate } from 'react-router-dom'
import { VERSION } from '../constants/version'

const LINKS = [
  ['/meals', 'Meals'],
  ['/shopping', 'Shopping List'],
  ['/historical', 'Historical'],
  ['/targets', 'Daily Macro Targets'],
  ['/swaps', 'Swaps'],
  ['/eating-out', 'Eating Out'],
  ['/master-list', 'Master Shopping List'],
]

export default function Home() {
  const navigate = useNavigate()
  return (
    <main className="home">
      <h1>Meal Planner</h1>
      <p className="app-version">v {VERSION}</p>
      <nav className="home-nav">
        {LINKS.map(([to, label]) => <button key={to} onClick={() => navigate(to)}>{label}</button>)}
      </nav>
    </main>
  )
}
