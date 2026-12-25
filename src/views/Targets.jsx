import Page from '../components/Page'
import { targets } from '../lib/data'
import { targetRows } from '../lib/targets'

export default function Targets() {
  return (
    <Page title="Macro targets">
      <ul className="rows panel">
        {targetRows(targets).map((r) => <li key={r.key}><span>{r.label}</span><strong className="qty">{r.value}</strong></li>)}
      </ul>
      <p><em>Per day unless noted. A "+" is a minimum; going over is fine.</em></p>
    </Page>
  )
}
