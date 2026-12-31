/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ENABLE_DEBUG_HOOKS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
