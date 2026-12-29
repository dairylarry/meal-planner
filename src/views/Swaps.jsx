import { useState } from 'react'
import Macros from '../components/Macros'
import Markdown from '../components/Markdown'
import Page from '../components/Page'
import { huel, swaps } from '../lib/data'
import { titleCase } from '../lib/format'
import { huelAddOns, huelMenu, shakeMenus } from '../lib/huel'

function Card({ title, amount, macros, spec, notes }) {
  return (
    <div className="card card--static">
      <span className="title">{titleCase(title)}</span>
      {amount && <span className="amount">{amount}</span>}
      <Macros macros={macros} proteinFirst />
      {spec && <Markdown>{spec}</Markdown>}
      {notes && <div className="note"><Markdown>{notes}</Markdown></div>}
    </div>
  )
}

const drinkCard = (o) => <Card key={o.id} title={o.addOn ? `+ ${o.addOn}` : o.name} macros={o.macros} spec={o.spec} notes={o.notes} />

function Huel({ menu }) {
  const [fruit, setFruit] = useState(true)
  const [fairlife, setFairlife] = useState(false)
  const shake = ['Huel', fruit && 'frozen fruit', fairlife && 'Fairlife'].filter(Boolean).join(', ')
  return (
    <>
      {menu.filter((o) => !o.addOn).map(drinkCard)}
      <h2>With an Add-On</h2>
      <div className="switches">
        <button className="switch" role="switch" aria-checked={fruit} onClick={() => setFruit(!fruit)}>Frozen fruit (1 cup)</button>
        <button className="switch" role="switch" aria-checked={fairlife} onClick={() => setFairlife(!fairlife)}>Fairlife instead of water (14 oz)</button>
      </div>
      <p>Totals for the whole meal: {shake} and the add-on.</p>
      {huelAddOns(huel, { fruit, fairlife }).map(drinkCard)}
    </>
  )
}

// Each powder on its own, then with each add-on.
function Shakes({ shakes }) {
  return (
    <>
      <p>With an add-on, totals are for the whole drink.</p>
      {shakes.map((s) => (
        <section key={s.id}>
          <h2>{titleCase(s.name)}</h2>
          {s.menu.map(drinkCard)}
        </section>
      ))}
    </>
  )
}

// "3/8 cup dry, about 1 cup cooked · 75 g dry · 230 g cooked"
const amountOf = (o) => [
  o.measure,
  o.dry_g && `${o.dry_g} g dry`,
  o.raw_g && `${o.raw_g} g raw`,
  o.cooked_g && `${o.cooked_g} g cooked`,
].filter(Boolean).join(' · ')

function Carbs({ base, options }) {
  const card = (o) => <Card key={o.item} title={o.item} amount={amountOf(o)} macros={o.macros} notes={o.notes_md} />
  return (
    <>
      <h2>Standard Portion</h2>
      {card(base)}
      <h2>Swap For</h2>
      <p>Each amount has about the same kcal as the rice.</p>
      {options.map(card)}
    </>
  )
}

export default function Swaps() {
  const tabs = [
    ['Huel', <Huel menu={huelMenu(huel)} />],
    ['Protein Shakes', <Shakes shakes={shakeMenus(huel)} />],
    ['Carbs', <Carbs {...swaps.carbs} />],
  ]
  const [tab, setTab] = useState(0)
  return (
    <Page title="Swaps">
      <div className="tabs">
        {tabs.map(([name], n) => <button key={name} aria-pressed={n === tab} onClick={() => setTab(n)}>{name}</button>)}
      </div>
      <div className="tab-body">{tabs[tab][1]}</div>
    </Page>
  )
}
