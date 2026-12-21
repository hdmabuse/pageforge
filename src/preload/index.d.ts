import type { MimeoApi } from '../shared/api'

declare global {
  interface Window {
    mimeo: MimeoApi
  }
}

export {}
