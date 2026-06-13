export interface MobileNotifyStatus {
  running: boolean
  lastTickAt: number
  lastEvent?: string
  lastPushAt?: number
  lastError?: string
}

const status: MobileNotifyStatus = {
  running: false,
  lastTickAt: 0,
}

const listeners = new Set<(value: MobileNotifyStatus) => void>()

export function getMobileNotifyStatus(): MobileNotifyStatus {
  return { ...status }
}

export function updateMobileNotifyStatus(patch: Partial<MobileNotifyStatus>): void {
  Object.assign(status, patch)
  const snapshot = getMobileNotifyStatus()
  listeners.forEach((listener) => listener(snapshot))
}

export function subscribeMobileNotifyStatus(
  listener: (value: MobileNotifyStatus) => void,
): () => void {
  listeners.add(listener)
  listener(getMobileNotifyStatus())
  return () => listeners.delete(listener)
}
