import { setText } from './text'
import uuid from 'uuid-random'

const setUUIDs = (array: TextNode[]) => {
  for (const item of array) {
    setText(item as TextNode, uuid())
  }
}

export { setUUIDs }
