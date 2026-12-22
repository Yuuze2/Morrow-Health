import type { NextConfig } from 'next'

const config: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  devIndicators: false,
  logging: { incomingRequests: false },
}
export default config
