function getRandomRange(min: number, max: number, multipleOf?: number): number {
  const random = Math.random() * (max - min) + min

  if (!multipleOf) return random

  return Math.round(random / multipleOf) * multipleOf
}

export { getRandomRange }
