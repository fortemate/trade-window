import { defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'trade-window',
    compatibilityDate: '2026-12-29',
    domains: ['trade.fortemate.com'],
    workersDev: false,
    previewUrls: false,
    observability: {
      enabled: true,
      headSamplingRate: 0.1,
      traces: { enabled: true, headSamplingRate: 0.01 },
    },
  },
})
