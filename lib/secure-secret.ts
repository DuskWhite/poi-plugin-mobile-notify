const SECRET_PREFIX = 'secure:v1:'

interface SafeStorageLike {
  isEncryptionAvailable: () => boolean
  encryptString: (value: string) => Buffer
  decryptString: (value: Buffer) => string
}

declare global {
  interface Window {
    require?: (name: string) => any
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  bytes.forEach((byte) => { binary += String.fromCharCode(byte) })
  return btoa(binary)
}

function base64ToBuffer(value: string): Buffer {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return Buffer.from(bytes)
}

export function getElectronSafeStorage(): SafeStorageLike | null {
  try {
    const electron = typeof window !== 'undefined' && window.require
      ? window.require('electron')
      : null
    return electron?.safeStorage || electron?.remote?.safeStorage || null
  } catch (_error) {
    return null
  }
}

export function canUseSecureSecretStorage(
  safeStorage: SafeStorageLike | null = getElectronSafeStorage(),
): boolean {
  try {
    return Boolean(safeStorage?.isEncryptionAvailable())
  } catch (_error) {
    return false
  }
}

export function protectSecret(
  secret: string,
  safeStorage: SafeStorageLike | null = getElectronSafeStorage(),
): string {
  if (!secret) return ''
  if (!canUseSecureSecretStorage(safeStorage)) return ''
  return `${SECRET_PREFIX}${bytesToBase64(safeStorage!.encryptString(secret))}`
}

export function revealSecret(
  storedSecret: string,
  safeStorage: SafeStorageLike | null = getElectronSafeStorage(),
): string {
  if (!storedSecret.startsWith(SECRET_PREFIX)) return ''
  if (!canUseSecureSecretStorage(safeStorage)) return ''
  try {
    return safeStorage!.decryptString(base64ToBuffer(storedSecret.slice(SECRET_PREFIX.length)))
  } catch (_error) {
    return ''
  }
}
