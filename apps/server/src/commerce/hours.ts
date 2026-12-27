const ist = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
export function open(flag: boolean, hours: string, now: Date) {
  if (
    flag !== true ||
    !Number.isFinite(now.getTime()) ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d-(?:[01]\d|2[0-3]):[0-5]\d$/.test(hours)
  )
    return false
  const start = hours.slice(0, 5),
    end = hours.slice(6),
    t = ist.format(now)
  return start < end ? t >= start && t < end : start > end && (t >= start || t < end)
}
