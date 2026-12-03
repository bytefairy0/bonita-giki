/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL for API calls. Defaults to "/api" (same origin via the Vite proxy). */
  readonly VITE_API_BASE_URL?: string
  /** Django dev server the Vite proxy forwards to. Defaults to http://127.0.0.1:8000. */
  readonly VITE_DEV_BACKEND_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
