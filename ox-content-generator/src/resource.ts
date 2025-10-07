import { setText } from './text'

const randomString = (len: number) => {
  var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

  let string = ''
  for (let i = 0; i < len; i++) {
    const randomChar = chars[Math.floor(Math.random() * chars.length)]
    string += randomChar
  }

  return string
}

const setResources = (array: TextNode[]) => {
  for (const item of array) {
    const match = item.name.match(/\((.*?)\)/)

    const resourceName = match ? match[1] : 'resource'
    setText(item as TextNode, `${resourceName}-${randomString(4)}`)
  }
}

export { setResources }
