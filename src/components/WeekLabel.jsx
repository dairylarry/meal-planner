import { formatDay } from '../lib/dates'
import { week, when } from '../lib/plan'

const PREFIX = { upcoming: 'Next plan: ', past: 'Last plan: ' }

// The dates the plan covers, as a subtitle. Says so when it isn't the current week.
export default function WeekLabel() {
  return <p className="week-label">{PREFIX[when]}{formatDay(week.start)} – {formatDay(week.end)}</p>
}
