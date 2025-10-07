const setStates = (nodes: InstanceNode[]) => {
  nodes.forEach((node) => {
    const match = node.name.match(/#state\s*\((.*?)\)/)
    if (!match) return

    const states = match[1].split(',').map((s) => s.trim())
    let variants: string[] = []

    states.forEach((state) => {
      const probabilityMatch = state.match(/(.*?)\[([0-9.]+)\]/)
      if (probabilityMatch) {
        const [, name, probability] = probabilityMatch
        const count = Math.round(parseFloat(probability) * 10)
        variants = variants.concat(Array(count).fill(name.trim()))
      } else {
        variants.push(state)
      }
    })

    const randomState = variants[Math.floor(Math.random() * variants.length)]

    let variantSet = node.mainComponent.parent

    const foundComponent = variantSet.findChild((n) => n.name.includes(randomState))
    if (foundComponent?.type === 'COMPONENT') {
      try {
        node.swapComponent(foundComponent)
      } catch (e) {
        console.error(`Failed to set state: ${randomState}`)
      }
    }
  })
}

export { setStates }
