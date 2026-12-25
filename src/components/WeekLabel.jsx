import { formatDay } from '../lib/dates'
import { week, when } from '../lib/plan'

// Says so when the week on screen isn't the one containing today.
export default function WeekLabel() {
  if (when === 'current') return null
  return (
    <p className="week-label">
      {when === 'upcoming' ? 'Next plan' : 'Last plan'}: {formatDay(week.start)} – {formatDay(week.end)}
    </p>
  )
}
