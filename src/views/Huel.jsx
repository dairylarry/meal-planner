import Macros from '../components/Macros'
import Markdown from '../components/Markdown'
import Page from '../components/Page'
import { huel } from '../lib/data'
import { titleCase } from '../lib/format'
import { huelMenu } from '../lib/huel'

export default function Huel() {
  const menu = huelMenu(huel)
  const card = (o) => (
    <div key={o.id} className="card card--static">
      <span className="title">{titleCase(o.addOn ? `+ ${o.addOn}` : o.name)}</span>
      <Macros macros={o.macros} proteinFirst />
      {o.spec && <Markdown>{o.spec}</Markdown>}
    </div>
  )
  return (
    <Page title="Huel">
      {menu.filter((o) => !o.addOn).map(card)}
      <h2>With an Add-On</h2>
      <p>Totals for the whole meal: Huel, frozen fruit and the add-on.</p>
      {menu.filter((o) => o.addOn).map(card)}
    </Page>
  )
}
