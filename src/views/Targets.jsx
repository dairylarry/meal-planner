import { MacroTargets } from '../components/Macros'
import Page from '../components/Page'
import { targets } from '../lib/data'

export default function Targets() {
  return (
    <Page title="Daily Macro Targets">
      <MacroTargets />
      {targets.assumptions?.length > 0 && (
        <>
          <h3>Assumptions</h3>
          <ul>{targets.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
        </>
      )}
    </Page>
  )
}
