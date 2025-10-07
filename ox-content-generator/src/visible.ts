const setVisibles = (array: SceneNode[]) => {
  for (const item of array) {
    item.visible = Math.random() < 0.25 ? false : true
  }
}

export { setVisibles }
