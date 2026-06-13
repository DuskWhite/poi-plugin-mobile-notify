import { get } from 'lodash'
import moment from 'moment-timezone'
import i18next from 'views/env-parts/i18next'
import notifCenter from 'views/env-parts/notif-center'

import {
  CHECK_INTERVAL,
  CONFIG_ENABLED,
  MOBILE_REFRESH_PREEMPT_CONFIG_BY_TYPE,
  MOBILE_REFRESH_CONFIG_BY_TYPE,
  MOBILE_NOTIFY_CONFIG_BY_TYPE,
  NOTIFY_WINDOW_MS,
  POI_NOTIFY_TYPES,
  REFRESH_PREEMPT_MAX_SECONDS,
  REFRESH_TIMER_TYPES,
} from './config'
import type { PoiNotifyType, RefreshTimerType } from './config'
import { pushToMobile } from './pusher'
import { updateMobileNotifyStatus } from './status'

const { config } = window

type NotifyValue<T = unknown> = string | ((args: T | T[]) => string)

interface NotifyOptions<T = unknown> {
  type?: string
  title?: NotifyValue<T>
  message?: NotifyValue<T>
  args?: T | T[]
  completeTime?: number
}

interface NotifCenterLike {
  notify?: (options: NotifyOptions) => void
  _doNotify?: (options: NotifyOptions) => void
}

type MomentKey = 'Practice' | 'Quest' | 'QuarterlyQuest' | 'Senka' | 'EO'

const REFRESH_MOMENT_KEY: Record<RefreshTimerType, MomentKey> = {
  practice: 'Practice',
  quest: 'Quest',
  quarterlyQuest: 'QuarterlyQuest',
  senka: 'Senka',
  eo: 'EO',
}

function maybeFunctionString<T>(value: NotifyValue<T> | undefined, args: T | T[]): string {
  if (typeof value === 'function') return value(args)
  return value ?? ''
}

function normalizeType(type?: string): PoiNotifyType {
  return POI_NOTIFY_TYPES.includes(type as PoiNotifyType) ? (type as PoiNotifyType) : 'others'
}

function shouldForwardType(type: PoiNotifyType): boolean {
  if (!config.get(CONFIG_ENABLED, true)) return false
  if (!config.get(MOBILE_NOTIFY_CONFIG_BY_TYPE[type], true)) return false
  if (!config.get('poi.notify.enabled', true)) return false
  if (!config.get(`poi.notify.${type}.enabled`, true)) return false
  return true
}

function shouldForwardRefreshTimer(type: RefreshTimerType): boolean {
  if (!config.get(CONFIG_ENABLED, true)) return false
  return Boolean(config.get(MOBILE_REFRESH_CONFIG_BY_TYPE[type], true))
}

function clampSeconds(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(Math.max(Math.trunc(value), 0), max)
}

function getRefreshPreemptSeconds(type: RefreshTimerType): number {
  return clampSeconds(
    Number(config.get(MOBILE_REFRESH_PREEMPT_CONFIG_BY_TYPE[type], 0) ?? 0),
    REFRESH_PREEMPT_MAX_SECONDS[type],
  )
}

function formatDuration(totalSeconds: number): string {
  const value = Math.max(Math.trunc(totalSeconds), 0)
  const parts = [
    { value: Math.trunc(value / 86400), unit: i18next.t('poi-plugin-mobile-notify:days', '天') },
    {
      value: Math.trunc(value / 3600) % 24,
      unit: i18next.t('poi-plugin-mobile-notify:hours', '小时'),
    },
    {
      value: Math.trunc(value / 60) % 60,
      unit: i18next.t('poi-plugin-mobile-notify:minutes', '分钟'),
    },
    { value: value % 60, unit: i18next.t('poi-plugin-mobile-notify:seconds', '秒') },
  ].filter((part) => part.value > 0)

  if (!parts.length) return `0${i18next.t('poi-plugin-mobile-notify:seconds', '秒')}`
  const separator = /^zh|^ja|^ko/.test(String(i18next.language)) ? '' : ' '
  return parts.map((part) => `${part.value}${part.unit}`).join(separator)
}

function getNextPractice(): moment.Moment {
  const now = moment.utc()
  const nowHour = now.hour()
  if (nowHour < 6) {
    now.hour(6)
  } else if (nowHour < 18) {
    now.hour(18)
  } else {
    now.hour(30)
  }
  return now.startOf('hour')
}

function getNextQuest(): moment.Moment {
  const now = moment.utc()
  const nowHour = now.hour()
  if (nowHour < 20) {
    now.hour(20)
  } else {
    now.hour(44)
  }
  return now.startOf('hour')
}

function getNextQuarterlyQuest(): moment.Moment {
  const now = Date.now()
  const value = moment.tz('Asia/Tokyo').month(1).endOf('month').add(5, 'hour')
  while (+value <= now) {
    value.add(3, 'months')
  }
  return value
}

function getNextSenka(): moment.Moment {
  const value = moment.tz('Asia/Tokyo').endOf('month').subtract(2, 'hour')
  if (+value <= Date.now()) {
    return value.add(1, 'months')
  }
  return value
}

function getNextEO(): moment.Moment {
  return moment.tz('Asia/Tokyo').endOf('month')
}

function getNextRefreshTime(type: RefreshTimerType): number {
  return +get({
    practice: getNextPractice,
    quest: getNextQuest,
    quarterlyQuest: getNextQuarterlyQuest,
    senka: getNextSenka,
    eo: getNextEO,
  }, type, getNextQuest)()
}

class MobileNotifyWatcher {
  private center = notifCenter as unknown as NotifCenterLike
  private originalDoNotify: ((options: NotifyOptions) => void) | null = null
  private originalNotify: ((options: NotifyOptions) => void) | null = null
  private repairTimers = new Map<string, ReturnType<typeof setTimeout>>()
  private refreshInterval: ReturnType<typeof setInterval> | null = null
  private refreshNotified = new Map<RefreshTimerType, number>()

  start(): void {
    if (this.originalDoNotify || this.originalNotify) return
    if (typeof this.center._doNotify === 'function') {
      this.originalDoNotify = this.center._doNotify.bind(this.center)
      this.center._doNotify = (options: NotifyOptions) => {
        this.originalDoNotify?.(options)
        this.forward(options)
      }
    } else if (typeof this.center.notify === 'function') {
      this.originalNotify = this.center.notify.bind(this.center)
      this.center.notify = (options: NotifyOptions) => {
        this.originalNotify?.(options)
        this.forward(options)
      }
    }
    this.resetRefreshTimers()
    this.refreshInterval = setInterval(() => this.checkRefreshTimers(), CHECK_INTERVAL)
    this.checkRefreshTimers()
    updateMobileNotifyStatus({
      running: true,
      lastTickAt: Date.now(),
      lastEvent: 'Notification bridge started',
      lastError: undefined,
    })
  }

  stop(): void {
    if (this.originalDoNotify) {
      this.center._doNotify = this.originalDoNotify
      this.originalDoNotify = null
    }
    if (this.originalNotify) {
      this.center.notify = this.originalNotify
      this.originalNotify = null
    }
    this.repairTimers.forEach((timer) => clearTimeout(timer))
    this.repairTimers.clear()
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval)
      this.refreshInterval = null
    }
    this.refreshNotified.clear()
    updateMobileNotifyStatus({
      running: false,
      lastEvent: 'Notification bridge stopped',
    })
  }

  private forward(options: NotifyOptions): void {
    const type = normalizeType(options.type)
    updateMobileNotifyStatus({ lastTickAt: Date.now(), lastError: undefined })
    if (!shouldForwardType(type)) return

    const args = options.args ?? []
    const title = maybeFunctionString(options.title, args) || 'poi'
    const message = maybeFunctionString(options.message, args)
    if (!message) return

    if (type === 'repair' && this.scheduleRepairIfNeeded(options, title, message)) return
    this.push(type, title, message)
  }

  private scheduleRepairIfNeeded(options: NotifyOptions, title: string, message: string): boolean {
    const completeTime = Number(options.completeTime ?? 0)
    if (!completeTime || completeTime <= Date.now() + NOTIFY_WINDOW_MS) return false

    const key = `${completeTime}:${title}:${message}`
    if (this.repairTimers.has(key)) return true

    const delay = Math.max(completeTime - Date.now(), 0)
    const timer = setTimeout(() => {
      this.repairTimers.delete(key)
      if (shouldForwardType('repair')) this.push('repair', title, message)
    }, delay)
    this.repairTimers.set(key, timer)
    updateMobileNotifyStatus({
      lastEvent: `Schedule repair push: ${new Date(completeTime).toLocaleString()}`,
    })
    return true
  }

  private push(type: PoiNotifyType, title: string, message: string): void {
    updateMobileNotifyStatus({
      lastEvent: `Push ${type}: ${message}`,
      lastPushAt: Date.now(),
      lastError: undefined,
    })
    pushToMobile({
      title,
      message,
      tags: this.getTags(type),
    }).catch((error) => {
      console.error(`[poi-plugin-mobile-notify] ${type} push failed`, error)
      updateMobileNotifyStatus({
        lastError: error instanceof Error ? error.message : String(error),
      })
    })
  }

  private getTags(type: PoiNotifyType): string {
    return get({
      construction: 'hammer',
      expedition: 'ship',
      repair: 'wrench',
      morale: 'battery',
      battleEnd: 'crossed_swords',
      others: 'bell',
    }, type, 'bell')
  }

  private resetRefreshTimers(): void {
    this.refreshNotified.clear()
  }

  private checkRefreshTimers(): void {
    const now = Date.now()
    updateMobileNotifyStatus({ lastTickAt: now })
    REFRESH_TIMER_TYPES.forEach((type) => {
      const refreshAt = getNextRefreshTime(type)
      const preemptSeconds = getRefreshPreemptSeconds(type)
      const notifyAt = refreshAt - preemptSeconds * 1000
      if (now < notifyAt) return
      if (this.refreshNotified.get(type) === refreshAt) return
      if (!shouldForwardRefreshTimer(type)) return
      this.refreshNotified.set(type, refreshAt)

      const title = i18next.t('poi-plugin-mobile-notify:refreshNotificationTitle', '刷新提醒')
      const label = i18next.t(`main:Next ${REFRESH_MOMENT_KEY[type]}`)
      this.push('others', title, `${label}: ${formatDuration(preemptSeconds)}`)
    })
  }
}

export const mobileNotifyWatcher = new MobileNotifyWatcher()
