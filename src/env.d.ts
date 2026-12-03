interface ImportMetaEnv {
  readonly VITE_API_URL: string
  readonly VITE_BASE_DOMAIN: string
  readonly VITE_SCHOOL_SLUG?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
