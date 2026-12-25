import Markdown from './Markdown'
import { layOutNote } from '../lib/instructions'

export default function Steps({ how }) {
  const List = how.ordered ? 'ol' : 'ul'
  return (
    <>
      {how.steps.length > 0 && (
        <List className="steps">{how.steps.map((s, n) => <li key={n}><Markdown>{s}</Markdown></li>)}</List>
      )}
      {how.note && <div className="note"><Markdown>{layOutNote(how.note)}</Markdown></div>}
    </>
  )
}
