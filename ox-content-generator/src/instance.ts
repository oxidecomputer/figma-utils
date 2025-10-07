import { setText } from './text'

const instanceNames = [
  'prod-api',
  'prod-web',
  'prod-db',
  'prod-cache',
  'prod-worker',
  'prod-queue',
  'staging-api',
  'staging-web',
  'staging-db',
  'staging-redis',
  'staging-worker',
  'dev-api',
  'dev-web',
  'dev-db',
  'dev-elastic',
  'mon-metrics',
  'mon-logging',
  'mon-alerts',
  'backup-primary',
  'backup-secondary',
]

const usedNames = new Map<string, number>()

const generateInstanceName = () => {
  const base = instanceNames[Math.floor(Math.random() * instanceNames.length)]
  const count = usedNames.get(base) || 0
  usedNames.set(base, count + 1)
  return count === 0 ? base : `${base}-${count}`
}

const setInstances = (array: TextNode[]) => {
  usedNames.clear()
  for (const item of array) {
    setText(item, generateInstanceName())
  }
}

export { setInstances }
