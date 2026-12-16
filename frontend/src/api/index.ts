import { client, ownerClient } from './client'
import { mock } from './mock'

export * from './types'
export { resetMockData } from './mock'

// Mock is the default; set VITE_USE_MOCK=false to hit the real backend.
export const isMock = import.meta.env.VITE_USE_MOCK !== 'false'
export const api = isMock ? mock : client
export const ownerApi = isMock ? mock.owner : ownerClient
