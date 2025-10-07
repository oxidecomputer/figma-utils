import { setText } from './text'
import { getRandomRange } from './util'

const setSizes = (array: FrameNode[]) => {
  for (const item of array) {
    let value: TextNode
    let unit: TextNode

    value = item.findChild((n) => n.type === 'TEXT' && n.name === '#value') as TextNode
    unit = item.findChild((n) => n.type === 'TEXT' && n.name === '#unit') as TextNode

    if (!value || !unit) {
      return
    }

    let match = item.name.match(/\((.*?)\)/)
    let formatting: string = match ? match[1] : '2,64'

    const { floor, pow } = Math

    if (formatting === 'cpu') {
      setText(value, getRandomRange(1, 16, 2).toString())
      setText(unit, 'vCPU')
    } else if (formatting === 'memory') {
      setText(value, getRandomRange(1, 32, 2).toString())
      setText(unit, 'GiB')
    } else {
      const bounds = match[1].toString().replace(/ /g, '').split(',')
      const min = parseInt(bounds[0])
      const max = parseInt(bounds[1])
      let number = getRandomRange(min, max)

      if (number < 1) {
        setText(value, (number * 1024).toFixed(0))
        setText(unit, 'MiB')
      } else {
        setText(value, number.toFixed(0))
        setText(unit, 'GiB')
      }
    }
  }
}

export { setSizes }
