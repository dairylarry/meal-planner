import Macros from '../components/Macros'
import Markdown from '../components/Markdown'
import Page from '../components/Page'
import { standing } from '../lib/data'
import { titleCase } from '../lib/format'

export default function EatingOut() {
  return (
    <Page title="Eating Out">
      {Object.entries(standing.office_backups ?? {}).map(([id, o]) => (
        <div key={id} className="card card--static">
          <span className="title">
            {titleCase(o.label)}
            {(o.tags ?? []).map((t) => <span key={t} className="tag-chip tag-chip--badge badge">{t}</span>)}
          </span>
          {o.macros && <Macros macros={o.macros} proteinFirst />}
          {o.spec_md && <Markdown>{o.spec_md}</Markdown>}
          {o.notes_md && <div className="note"><Markdown>{o.notes_md}</Markdown></div>}
        </div>
      ))}
    </Page>
  )
}
