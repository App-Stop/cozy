// Branch helpers. `status` always comes from the server (worked out in the
// bakery's time zone); `hours` is only used to say when a closed branch opens.

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// Day (1 = Monday) and "HH:MM" now, in the bakery's time zone.
const nowInZone = (timeZone) => {
  try {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-GB', {
        timeZone,
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
        .formatToParts(new Date())
        .map((part) => [part.type, part.value]),
    )
    return { day: DAY_NAMES.indexOf(parts.weekday) + 1, time: `${parts.hour}:${parts.minute}` }
  } catch {
    const date = new Date()
    return { day: ((date.getDay() + 6) % 7) + 1, time: date.toTimeString().slice(0, 5) }
  }
}

// "today 09:00", "Tue 09:00", or null when the week has no open day.
export const nextOpening = (hours = [], timeZone) => {
  if (!hours.length) return null
  const { day, time } = nowInZone(timeZone)

  for (let offset = 0; offset < 8; offset += 1) {
    const target = ((day - 1 + offset) % 7) + 1
    const entry = hours.find((item) => item.day === target)
    if (!entry || entry.isClosed || !entry.opensAt) continue
    if (offset === 0 && entry.opensAt <= time) continue
    const label = offset === 0 ? 'today' : offset === 1 ? 'tomorrow' : DAY_NAMES[target - 1]
    return `${label} ${entry.opensAt}`
  }
  return null
}

export const todaysHours = (hours = [], timeZone) => {
  const { day } = nowInZone(timeZone)
  const entry = hours.find((item) => item.day === day)
  if (!entry) return null
  return entry.isClosed ? 'Closed today' : `${entry.opensAt} – ${entry.closesAt}`
}

export const branchStatusText = (branch, timeZone) => {
  if (!branch) return ''
  if (branch.status === 'open') return 'Open now'
  if (branch.status === 'paused') return 'Not taking orders right now'
  const opens = nextOpening(branch.hours, timeZone)
  return opens ? `Closed · opens ${opens}` : 'Closed'
}

export const branchAddress = (branch) =>
  branch ? [branch.addressLine1, branch.addressLine2, branch.area, branch.city].filter(Boolean).join(', ') : ''

export const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
