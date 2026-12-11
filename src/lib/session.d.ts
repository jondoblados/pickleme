export const SIGN_OUT_SCOPES: { device: 'local'; all: 'global' }
export function signOutScope(everywhere: boolean): 'local' | 'global'
export const SESSION_ENDED_FLAG: string
export const SESSION_ENDED_MESSAGE: string
export const NO_ACCESS_MESSAGE: string
export function isLostSessionError(raw: string | null | undefined): boolean
