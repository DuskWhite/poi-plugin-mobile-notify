export const AUTH_METHOD_NONE = 'none'
export const AUTH_METHOD_BASIC = 'basic'
export const AUTH_METHOD_TOKEN = 'token'

export type NtfyAuthMethod =
  | typeof AUTH_METHOD_NONE
  | typeof AUTH_METHOD_BASIC
  | typeof AUTH_METHOD_TOKEN

export interface NtfyAuthOptions {
  method?: string
  username?: string
  password?: string
  token?: string
}

function base64Utf8(value: string): string {
  if (typeof btoa === 'function' && typeof TextEncoder === 'function') {
    const bytes = new TextEncoder().encode(value)
    let binary = ''
    bytes.forEach((byte) => { binary += String.fromCharCode(byte) })
    return btoa(binary)
  }
  return Buffer.from(value, 'utf8').toString('base64')
}

export function buildNtfyAuthorizationHeader(options: NtfyAuthOptions): string | null {
  const method = options.method || AUTH_METHOD_NONE
  if (method === AUTH_METHOD_BASIC) {
    const username = String(options.username || '').trim()
    const password = String(options.password || '')
    if (!username || !password) return null
    return `Basic ${base64Utf8(`${username}:${password}`)}`
  }
  if (method === AUTH_METHOD_TOKEN) {
    const token = String(options.token || '').trim()
    if (!token) return null
    return `Bearer ${token}`
  }
  return null
}
