import { client } from './client'
import { mock } from './mock'

export * from './types'

// Mock is the default; set VITE_USE_MOCK=false to hit the real backend.
export const api = import.meta.env.VITE_USE_MOCK === 'false' ? client : mock
