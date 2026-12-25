import Markdown from './Markdown'
import { eyeballGuide } from '../lib/plan'

// How to estimate food you didn't cook.
export default function EyeballGuide() {
  if (!eyeballGuide) return null
  return (
    <>
      <Markdown>{eyeballGuide.note}</Markdown>
      <ul className="rows stacked">
        {eyeballGuide.rows.map((r) => <li key={r.item}><span>{r.item}</span><span className="qty">{r.estimate}</span></li>)}
      </ul>
    </>
  )
}
