import Page from '../components/Page'
import { targets } from '../lib/data'
import { targetRows } from '../lib/targets'

export default function Targets() {
  return (
    <Page title="Daily Macro Targets">
      <ul className="rows panel">
        {targetRows(targets).map((r) => <li key={r.key}><span>{r.label}</span><strong className="qty">{r.value}</strong></li>)}
      </ul>
      {targets.assumptions?.length > 0 && (
        <>
          <h3>Assumptions</h3>
          <ul>{targets.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
        </>
      )}
    </Page>
  )
}
