// Dates
import { setDates } from './dateTime'
import { setSizes } from './size'
import { setUUIDs } from './uuid'
import { setNumbers } from './number'
import { setResources } from './resource'
import { setNames } from './name'
import { setVisibles } from './visible'
import { setInstances } from './instance'
import { setStates } from './state'
import { setIPs } from './ip'
import { setHostnames } from './hostname'

// Close the plugin if there aren't enough objects
if (figma.currentPage.selection.length < 1) {
  figma.closePlugin()
}

let dates: TextNode[] = []
let uuids: TextNode[] = []
let sizes: FrameNode[] = []
let numbers: TextNode[] = []
let resources: TextNode[] = []
let names: TextNode[] = []
let visibles: SceneNode[] = []
let instances: TextNode[] = []
let states: InstanceNode[] = []
let ips: TextNode[] = []
let hostnames: TextNode[] = []

const traverseTree = () => {
  const recursive = (n: BaseNode) => {
    if (n.name.includes('#date') && n.type === 'TEXT') {
      dates.push(n as TextNode)
    }

    if (n.name.includes('#size') && n.type === 'FRAME') {
      sizes.push(n)
    }

    if (n.name.includes('#uuid') && n.type === 'TEXT') {
      uuids.push(n as TextNode)
    }

    if (n.name.includes('#number') && n.type === 'TEXT') {
      numbers.push(n as TextNode)
    }

    if (n.name.includes('#resource') && n.type === 'TEXT') {
      resources.push(n as TextNode)
    }

    if (n.name.includes('#name') && n.type === 'TEXT') {
      names.push(n as TextNode)
    }

    if (n.name.includes('#instance') && n.type === 'TEXT') {
      instances.push(n as TextNode)
    }

    if (n.name.includes('#visible')) {
      visibles.push(n as SceneNode)
    }

    if (n.name.includes('#state') && n.type === 'INSTANCE') {
      states.push(n as InstanceNode)
    }

    if (n.name.includes('#ip') && n.type === 'TEXT') {
      ips.push(n as TextNode)
    }

    if (n.name.includes('#hostname') && n.type === 'TEXT') {
      hostnames.push(n as TextNode)
    }

    if (!('children' in n)) {
      return
    }

    for (let i = 0; i < n.children.length; i++) {
      recursive(n.children[i])
    }
  }

  for (const node of figma.currentPage.selection) {
    recursive(node)
  }
}

const loadFonts = async () => {
  await figma.loadFontAsync({ family: "Suisse Int'l", style: 'Light' })
  await figma.loadFontAsync({ family: "Suisse Int'l", style: 'Regular' })
  await figma.loadFontAsync({ family: "Suisse Int'l", style: 'Book' })
  await figma.loadFontAsync({
    family: 'GT America Mono',
    style: 'Regular OCC',
  })
}

const setContent = () => {
  setDates(dates)
  setSizes(sizes)
  setUUIDs(uuids)
  setNumbers(numbers)
  setResources(resources)
  setNames(names)
  setVisibles(visibles)
  setInstances(instances)
  setStates(states)
  setIPs(ips)
  setHostnames(hostnames)

  figma.closePlugin()
}

traverseTree()
loadFonts().then(() => setContent())
