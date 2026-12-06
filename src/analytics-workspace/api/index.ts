import type { AnalyticsApi } from './types'
import { createHttpAdapter } from './http'
import { createMockAdapter } from './mock'

export const useMock = process.env.NEXT_PUBLIC_AQ_USE_MOCK !== 'false'
export const apiBaseUrl = (process.env.NEXT_PUBLIC_AQ_API_BASE_URL ?? '').replace(/\/$/, '')

export const api: AnalyticsApi = useMock ? createMockAdapter() : createHttpAdapter(apiBaseUrl)

export * from './types'
