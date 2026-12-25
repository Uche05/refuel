import { SESSION_DURATION_MINUTES } from '../api/mockData'

export function downloadFuelWindowsIcs(trainingTime: string): void {
  const [hh, mm] = trainingTime.split(':').map(Number)
  const today = new Date()
  const training = new Date(today)
  training.setHours(Number.isFinite(hh) ? hh : 18, Number.isFinite(mm) ? mm : 0, 0, 0)
  if (training < today) {
    training.setDate(training.getDate() + 1)
  }

  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')

  const events: Array<[number, string]> = [
    [-120, 'Pre-workout fuel'],
    [SESSION_DURATION_MINUTES + 30, 'Post-workout fuel'],
  ]

  const content = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Refuel for Hevy//Fuel Plan//EN',
    ...events.flatMap(([offsetMinutes, label], index) => {
      const eventStart = new Date(training.getTime() + offsetMinutes * 60_000)
      const eventEnd = new Date(eventStart.getTime() + 15 * 60_000)
      return [
        'BEGIN:VEVENT',
        `UID:${training.getTime()}-${index}@refuel-for-hevy`,
        `DTSTAMP:${stamp(today)}`,
        `DTSTART:${stamp(eventStart)}`,
        `DTEND:${stamp(eventEnd)}`,
        `SUMMARY:${label}`,
        'END:VEVENT',
      ]
    }),
    'END:VCALENDAR',
  ].join('\r\n')

  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'refuel-fuel-windows.ics'
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
