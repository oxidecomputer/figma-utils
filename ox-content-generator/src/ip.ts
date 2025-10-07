import { setText } from './text'

// Generate a random IP address in the format xxx.xxx.xxx.xxx
const generateRandomIP = (): string => {
  const octet = () => Math.floor(Math.random() * 256)
  return `${octet()}.${octet()}.${octet()}.${octet()}`
}

const setIPs = (array: TextNode[]) => {
  for (const item of array) {
    setText(item as TextNode, generateRandomIP())
  }
}

export { setIPs }
