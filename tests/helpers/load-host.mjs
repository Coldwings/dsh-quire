import { register } from 'node:module'

// DSH normally supplies the peer. Only its registration envelope is stubbed;
// the registered routes and tool bodies are the real Quire implementations.
register('./peer-loader.mjs', import.meta.url)
export const { apply } = await import('../../index.js')
