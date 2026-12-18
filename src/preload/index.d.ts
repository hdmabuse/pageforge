import type { PageForgeApi } from '../shared/api'

declare global {
  interface Window {
    pageforge: PageForgeApi
  }
}

export {}
