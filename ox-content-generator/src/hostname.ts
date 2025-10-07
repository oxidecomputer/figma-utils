import { setText } from './text'

// Array of mock hostnames for random selection
const mockHostnames = [
  'api.example.com',
  'web-server-01.local',
  'db-primary.internal',
  'cache-redis-02.prod',
  'worker-queue.staging',
  'auth-service.example.org',
  'cdn.assets.com',
  'mail.company.net',
  'files.storage.io',
  'monitoring.ops.local',
  'jenkins.ci.internal',
  'grafana.metrics.com',
  'elasticsearch.search.net',
  'rabbitmq.queue.local',
  'postgres.db.internal',
  'nginx.proxy.prod',
  'kubernetes.cluster.io',
  'docker.registry.com',
  'vault.secrets.local',
  'consul.service.net'
]

const generateRandomHostname = (): string => {
  return mockHostnames[Math.floor(Math.random() * mockHostnames.length)]
}

const setHostnames = (array: TextNode[]) => {
  for (const item of array) {
    setText(item as TextNode, generateRandomHostname())
  }
}

export { setHostnames }
