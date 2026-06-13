export const CONFIG_ROOT = 'plugin.MobileNotify'

export const CONFIG_ENABLED = `${CONFIG_ROOT}.enabled`
export const CONFIG_CONSTRUCTION = `${CONFIG_ROOT}.construction`
export const CONFIG_EXPEDITION = `${CONFIG_ROOT}.expedition`
export const CONFIG_REPAIR = `${CONFIG_ROOT}.repair`
export const CONFIG_MORALE = `${CONFIG_ROOT}.morale`
export const CONFIG_BATTLE_END = `${CONFIG_ROOT}.battleEnd`
export const CONFIG_OTHERS = `${CONFIG_ROOT}.others`
export const CONFIG_REFRESH_ROOT = `${CONFIG_ROOT}.refresh`
export const CONFIG_REFRESH_PRACTICE = `${CONFIG_REFRESH_ROOT}.practice`
export const CONFIG_REFRESH_QUEST = `${CONFIG_REFRESH_ROOT}.quest`
export const CONFIG_REFRESH_QUARTERLY_QUEST = `${CONFIG_REFRESH_ROOT}.quarterlyQuest`
export const CONFIG_REFRESH_SENKA = `${CONFIG_REFRESH_ROOT}.senka`
export const CONFIG_REFRESH_EO = `${CONFIG_REFRESH_ROOT}.eo`
export const CONFIG_REFRESH_PREEMPT_ROOT = `${CONFIG_REFRESH_ROOT}.preempt`
export const CONFIG_REFRESH_PREEMPT_PRACTICE = `${CONFIG_REFRESH_PREEMPT_ROOT}.practice`
export const CONFIG_REFRESH_PREEMPT_QUEST = `${CONFIG_REFRESH_PREEMPT_ROOT}.quest`
export const CONFIG_REFRESH_PREEMPT_QUARTERLY_QUEST = `${CONFIG_REFRESH_PREEMPT_ROOT}.quarterlyQuest`
export const CONFIG_REFRESH_PREEMPT_SENKA = `${CONFIG_REFRESH_PREEMPT_ROOT}.senka`
export const CONFIG_REFRESH_PREEMPT_EO = `${CONFIG_REFRESH_PREEMPT_ROOT}.eo`
export const CONFIG_NTFY_SERVER = `${CONFIG_ROOT}.ntfyServer`
export const CONFIG_TOPIC = `${CONFIG_ROOT}.topic`
export const CONFIG_NTFY_AUTH_METHOD = `${CONFIG_ROOT}.ntfyAuthMethod`
export const CONFIG_NTFY_USERNAME = `${CONFIG_ROOT}.ntfyUsername`
export const CONFIG_NTFY_PASSWORD = `${CONFIG_ROOT}.ntfyPassword`
export const CONFIG_NTFY_TOKEN = `${CONFIG_ROOT}.ntfyToken`

export const DEFAULT_NTFY_SERVER = 'https://ntfy.sh'
export const CHECK_INTERVAL = 1000
export const NOTIFY_WINDOW_MS = 1500

export const POI_NOTIFY_TYPES = [
  'construction',
  'expedition',
  'repair',
  'morale',
  'battleEnd',
  'others',
] as const

export type PoiNotifyType = typeof POI_NOTIFY_TYPES[number]

export const MOBILE_NOTIFY_CONFIG_BY_TYPE: Record<PoiNotifyType, string> = {
  construction: CONFIG_CONSTRUCTION,
  expedition: CONFIG_EXPEDITION,
  repair: CONFIG_REPAIR,
  morale: CONFIG_MORALE,
  battleEnd: CONFIG_BATTLE_END,
  others: CONFIG_OTHERS,
}

export const REFRESH_TIMER_TYPES = [
  'practice',
  'quest',
  'quarterlyQuest',
  'senka',
  'eo',
] as const

export type RefreshTimerType = typeof REFRESH_TIMER_TYPES[number]

export const MOBILE_REFRESH_CONFIG_BY_TYPE: Record<RefreshTimerType, string> = {
  practice: CONFIG_REFRESH_PRACTICE,
  quest: CONFIG_REFRESH_QUEST,
  quarterlyQuest: CONFIG_REFRESH_QUARTERLY_QUEST,
  senka: CONFIG_REFRESH_SENKA,
  eo: CONFIG_REFRESH_EO,
}

export const MOBILE_REFRESH_PREEMPT_CONFIG_BY_TYPE: Record<RefreshTimerType, string> = {
  practice: CONFIG_REFRESH_PREEMPT_PRACTICE,
  quest: CONFIG_REFRESH_PREEMPT_QUEST,
  quarterlyQuest: CONFIG_REFRESH_PREEMPT_QUARTERLY_QUEST,
  senka: CONFIG_REFRESH_PREEMPT_SENKA,
  eo: CONFIG_REFRESH_PREEMPT_EO,
}

export const REFRESH_PREEMPT_MAX_SECONDS: Record<RefreshTimerType, number> = {
  practice: 12 * 3600 - 1,
  quest: 24 * 3600 - 1,
  quarterlyQuest: 92 * 86400,
  senka: 31 * 86400,
  eo: 31 * 86400,
}
