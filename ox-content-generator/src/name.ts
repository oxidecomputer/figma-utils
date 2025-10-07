import { setText } from './text'
import { randFullName } from '@ngneat/falso'

const setNames = (array: TextNode[]) => {
  for (const item of array) {
    setText(item as TextNode, randFullName())
  }
}

export { setNames }
