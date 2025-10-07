import { setText } from './text'
import { getRandomRange } from './util'

const setNumbers = (array: TextNode[]) => {
  for (const item of array) {
    const match = item.name.match(/\((.*?)\)/)
    let number = 0
    let decimals = 0

    if (match) {
      const bounds = match[1].toString().replace(/ /g, '').split(',')

      const min = parseFloat(bounds[0])
      const max = parseFloat(bounds[1])

      if (bounds[2]) {
        decimals = parseFloat(bounds[2])
      }

      number = getRandomRange(min, max)
    } else {
      number = getRandomRange(0, 100)
    }

    setText(item, number.toFixed(decimals))
  }
}

export { setNumbers }
