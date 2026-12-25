import EyeballGuide from '../components/EyeballGuide'
import Macros from '../components/Macros'
import Markdown from '../components/Markdown'
import Page from '../components/Page'
import { standing } from '../lib/data'
import { titleCase } from '../lib/format'

const AREAS = { office: 'Near the Office', chinatown: 'Chinatown' }
const { rules = [], places = {} } = standing.eating_out ?? {}
const all = Object.entries(places).map(([id, p]) => ({ id, ...p }))
// Areas in the order the places first mention them.
const areas = [...new Set(all.map((p) => p.area))]

function Place({ place }) {
  return (
    <details className="card">
      <summary>
        <span className="title">
          {titleCase(place.label)}
          {place.source && <span className="tag-chip tag-chip--badge badge">{place.source}</span>}
        </span>
        {place.macros ? <Macros macros={place.macros} proteinFirst /> : <small>Portions vary, no macros</small>}
      </summary>
      <div className="card-body">
        {place.spec_md && <Markdown>{place.spec_md}</Markdown>}
        {place.notes_md && <div className="note"><Markdown>{place.notes_md}</Markdown></div>}
      </div>
    </details>
  )
}

export default function EatingOut() {
  return (
    <Page title="Eating Out">
      {rules.length > 0 && <ul>{rules.map((r) => <li key={r}>{r}</li>)}</ul>}
      {areas.map((area) => (
        <section key={area ?? 'other'}>
          <h2>{AREAS[area] ?? titleCase(area ?? 'other')}</h2>
          {all.filter((p) => p.area === area).map((p) => <Place key={p.id} place={p} />)}
        </section>
      ))}
      <h2>Judging a Plate</h2>
      <EyeballGuide />
    </Page>
  )
}
