// Date formatting
import dayjs_ from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
const dayjs = dayjs_
dayjs.extend(relativeTime)

import { setText } from './text'

const randomDateBetween = (from: string, to: string): dayjs_.Dayjs => {
  const fromMilli = dayjs(from).valueOf()
  const max = dayjs(to).valueOf() - fromMilli

  const dateOffset = Math.floor(Math.random() * max + 1)

  const newDate = dayjs(fromMilli + dateOffset)

  return dayjs(newDate)
}

function getCompactTime(date: dayjs_.Dayjs): string {
  const now = dayjs()
  const diff = now.diff(date, 'second')

  if (diff < 45) return `${diff}s`
  if (diff < 45 * 60) return `${Math.floor(diff / 60)}m`
  if (diff < 24 * 60 * 60) return `${Math.floor(diff / 3600)}h`
  if (diff < 7 * 24 * 60 * 60) return `${Math.floor(diff / 86400)}d`
  if (diff < 30 * 24 * 60 * 60) return `${Math.floor(diff / (86400 * 7))}w`
  if (diff < 365 * 24 * 60 * 60) return `${Math.floor(diff / (86400 * 30))}mo`
  return `${Math.floor(diff / (86400 * 365))}y`
}

const setDates = (array: TextNode[]) => {
  for (const item of array) {
    const match = item.name.match(/\((.*?)\)/)
    let formatting: string = match ? match[1] : 'D MMM YYYY'

    const date = randomDateBetween('2019-01-01', Date())
    let content: string

    if (formatting === 'fromNow') {
      content = dayjs(date).fromNow()
    } else if (formatting === 'compact') {
      content = getCompactTime(date)
    } else {
      content = date.format(formatting)
    }

    setText(item, content)
  }
}

export { setDates }
