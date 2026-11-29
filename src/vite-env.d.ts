/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of finance-tracker-api, e.g. https://api.example.com. */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
