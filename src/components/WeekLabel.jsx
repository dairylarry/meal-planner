import { formatDay } from '../lib/dates'
import { week, when } from '../lib/plan'
import { NoWeek } from './Page'

const PREFIX = { upcoming: 'Next plan: ', past: 'Last plan: ' }

// The dates the plan covers, as a subtitle. A note comes first when it isn't the current week.
export default function WeekLabel() {
  return (
    <>
      {when !== 'current' && <NoWeek />}
      <p className="week-label">{PREFIX[when]}{formatDay(week.start)} – {formatDay(week.end)}</p>
    </>
  )
}
