import { targets, catalog, weeks } from './lib/data'
import './styles/App.css'
import './styles/Home.css'
import './styles/Page.css'

// Hello world: proves the static site can load and parse the repo's YAML.
// Views (day, recipe, shopping list) get built on top of lib/data.js.
export default function App() {
  return (
    <div className="page">
      <h1>Meal Planner</h1>

      <h2>Targets</h2>
      <p>
        {targets.calories} kcal · protein {targets.protein_g.min}–{targets.protein_g.max} g · fat
        floor {targets.fat_g.floor} g · fiber {targets.fiber_g.min}–{targets.fiber_g.max} g
      </p>

      <h2>Weeks</h2>
      {weeks.length === 0 ? (
        <p>No weeks yet. Run /gen-meals.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Week of</th>
                <th>Status</th>
                <th>Days</th>
                <th>Meals</th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((w) => (
                <tr key={w.week.id}>
                  <td>{w.week.id}</td>
                  <td>{w.week.status}</td>
                  <td>{w.days.length}</td>
                  <td>{w.days.reduce((n, d) => n + d.meals.length, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p>
        <em>{Object.keys(catalog).length} items in the grocery catalog.</em>
      </p>
    </div>
  )
}
