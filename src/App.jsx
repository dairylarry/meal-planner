import { useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import EatingOut from './views/EatingOut'
import Historical from './views/Historical'
import Home from './views/Home'
import MasterList from './views/MasterList'
import Meals from './views/Meals'
import Shopping from './views/Shopping'
import Swaps from './views/Swaps'
import Targets from './views/Targets'
import './styles/App.css'
import './styles/Home.css'
import './styles/Page.css'
import './styles/Meals.css'

function ScrollToTop() {
  const { pathname } = useLocation()
  // Braces matter: newer browsers return a promise from scrollTo, and React
  // would call whatever an effect returns as its cleanup.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export default function App() {
  return (
    <HashRouter>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/meals/:date?" element={<Meals />} />
        <Route path="/shopping" element={<Shopping />} />
        <Route path="/historical" element={<Historical />} />
        <Route path="/targets" element={<Targets />} />
        <Route path="/swaps" element={<Swaps />} />
        <Route path="/eating-out" element={<EatingOut />} />
        <Route path="/master-list" element={<MasterList />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  )
}
