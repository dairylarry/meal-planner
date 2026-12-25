import Markdown from './Markdown'

export default function Steps({ how }) {
  const List = how.ordered ? 'ol' : 'ul'
  return (
    <>
      {how.time && <p className="time">{how.time}</p>}
      {how.steps.length > 0 && (
        <List className="steps">{how.steps.map((s, n) => <li key={n}><Markdown>{s}</Markdown></li>)}</List>
      )}
      {how.note && <div className="note"><Markdown>{how.note}</Markdown></div>}
    </>
  )
}
