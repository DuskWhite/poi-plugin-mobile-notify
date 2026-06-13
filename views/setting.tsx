import React, { useState } from 'react'
import {
  Button,
  Callout,
  Checkbox,
  FormGroup,
  HTMLSelect,
  InputGroup,
  Intent,
  NumericInput,
} from '@blueprintjs/core'
import { useTranslation } from 'react-i18next'

import { tt } from '../lib/i18n'
import { sendTestNotification } from '../lib/pusher'
import {
  MOBILE_REFRESH_CONFIG_BY_TYPE,
  MOBILE_REFRESH_PREEMPT_CONFIG_BY_TYPE,
  MOBILE_NOTIFY_CONFIG_BY_TYPE,
  POI_NOTIFY_TYPES,
  REFRESH_TIMER_TYPES,
  REFRESH_PREEMPT_MAX_SECONDS,
  CONFIG_ENABLED,
  CONFIG_NTFY_AUTH_METHOD,
  CONFIG_NTFY_PASSWORD,
  CONFIG_NTFY_SERVER,
  CONFIG_NTFY_TOKEN,
  CONFIG_NTFY_USERNAME,
  CONFIG_TOPIC,
  DEFAULT_NTFY_SERVER,
} from '../lib/config'
import type { PoiNotifyType, RefreshTimerType } from '../lib/config'
import { AUTH_METHOD_BASIC, AUTH_METHOD_NONE, AUTH_METHOD_TOKEN } from '../lib/ntfy-auth'
import { canUseSecureSecretStorage, protectSecret, revealSecret } from '../lib/secure-secret'

const { config } = window

const TYPE_LABEL_KEYS: Record<PoiNotifyType, string> = {
  construction: 'construction',
  expedition: 'expeditionReturn',
  repair: 'repairComplete',
  morale: 'morale',
  battleEnd: 'battleEnd',
  others: 'others',
}

const TYPE_LABEL_FALLBACKS: Record<PoiNotifyType, string> = {
  construction: '建造',
  expedition: '远征回港',
  repair: '入渠',
  morale: '疲劳回复',
  battleEnd: '战斗结束',
  others: '其他',
}

const REFRESH_LABEL_KEYS: Record<RefreshTimerType, string> = {
  practice: 'nextPractice',
  quest: 'nextQuest',
  quarterlyQuest: 'nextQuarterlyQuest',
  senka: 'nextSenka',
  eo: 'nextEO',
}

const REFRESH_LABEL_FALLBACKS: Record<RefreshTimerType, string> = {
  practice: '距下次演习刷新',
  quest: '距下次任务刷新',
  quarterlyQuest: '距下次季常任务刷新',
  senka: '距下次战果刷新',
  eo: '距下次 EO 刷新',
}

const DAILY_REFRESH_TYPES = new Set<RefreshTimerType>(['practice', 'quest'])

interface PreemptParts {
  days: number
  hours: number
  minutes: number
  seconds: number
}

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(Math.max(Math.trunc(value), min), max)
}

function splitPreemptSeconds(totalSeconds: number): PreemptParts {
  const value = Math.max(Math.trunc(totalSeconds), 0)
  return {
    days: Math.trunc(value / 86400),
    hours: Math.trunc(value / 3600) % 24,
    minutes: Math.trunc(value / 60) % 60,
    seconds: value % 60,
  }
}

function composePreemptSeconds(type: RefreshTimerType, parts: PreemptParts): number {
  const days = DAILY_REFRESH_TYPES.has(type) ? 0 : parts.days
  const value = days * 86400 + parts.hours * 3600 + parts.minutes * 60 + parts.seconds
  return clampNumber(value, 0, REFRESH_PREEMPT_MAX_SECONDS[type])
}

function maxDays(type: RefreshTimerType): number {
  return Math.trunc(REFRESH_PREEMPT_MAX_SECONDS[type] / 86400)
}

function maxHours(type: RefreshTimerType): number {
  if (type === 'practice') return 11
  return 23
}

export const MobileNotifySettings: React.FC = () => {
  const { t } = useTranslation('poi-plugin-mobile-notify')
  const [enabled, setEnabled] = useState(() => Boolean(config.get(CONFIG_ENABLED, true)))
  const [typeEnabled, setTypeEnabled] = useState<Record<PoiNotifyType, boolean>>(() =>
    POI_NOTIFY_TYPES.reduce(
      (result, type) => ({
        ...result,
        [type]: Boolean(config.get(MOBILE_NOTIFY_CONFIG_BY_TYPE[type], true)),
      }),
      {} as Record<PoiNotifyType, boolean>,
    ),
  )
  const [refreshEnabled, setRefreshEnabled] = useState<Record<RefreshTimerType, boolean>>(() =>
    REFRESH_TIMER_TYPES.reduce(
      (result, type) => ({
        ...result,
        [type]: Boolean(config.get(MOBILE_REFRESH_CONFIG_BY_TYPE[type], true)),
      }),
      {} as Record<RefreshTimerType, boolean>,
    ),
  )
  const [refreshPreempt, setRefreshPreempt] = useState<Record<RefreshTimerType, number>>(() =>
    REFRESH_TIMER_TYPES.reduce(
      (result, type) => ({
        ...result,
        [type]: clampNumber(
          Number(config.get(MOBILE_REFRESH_PREEMPT_CONFIG_BY_TYPE[type], 0) ?? 0),
          0,
          REFRESH_PREEMPT_MAX_SECONDS[type],
        ),
      }),
      {} as Record<RefreshTimerType, number>,
    ),
  )
  const [server, setServer] = useState(() =>
    String(config.get(CONFIG_NTFY_SERVER, DEFAULT_NTFY_SERVER) || DEFAULT_NTFY_SERVER),
  )
  const [topic, setTopic] = useState(() => String(config.get(CONFIG_TOPIC, '') || ''))
  const [authMethod, setAuthMethod] = useState(() =>
    String(config.get(CONFIG_NTFY_AUTH_METHOD, AUTH_METHOD_NONE) || AUTH_METHOD_NONE),
  )
  const [username, setUsername] = useState(() =>
    String(config.get(CONFIG_NTFY_USERNAME, '') || ''),
  )
  const [password, setPassword] = useState(() =>
    revealSecret(String(config.get(CONFIG_NTFY_PASSWORD, '') || '')),
  )
  const [token, setToken] = useState(() =>
    revealSecret(String(config.get(CONFIG_NTFY_TOKEN, '') || '')),
  )
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ intent: Intent; message: string } | null>(null)
  const secureSecretStorageAvailable = canUseSecureSecretStorage()

  const updateEnabled = (value: boolean) => {
    setEnabled(value)
    config.set(CONFIG_ENABLED, value)
  }

  const updateTypeEnabled = (type: PoiNotifyType, value: boolean) => {
    setTypeEnabled((current) => ({ ...current, [type]: value }))
    config.set(MOBILE_NOTIFY_CONFIG_BY_TYPE[type], value)
  }

  const updateRefreshEnabled = (type: RefreshTimerType, value: boolean) => {
    setRefreshEnabled((current) => ({ ...current, [type]: value }))
    config.set(MOBILE_REFRESH_CONFIG_BY_TYPE[type], value)
  }

  const updateRefreshPreempt = (
    type: RefreshTimerType,
    part: keyof PreemptParts,
    value: number,
  ) => {
    const currentParts = splitPreemptSeconds(refreshPreempt[type])
    const nextValue = composePreemptSeconds(type, {
      ...currentParts,
      [part]: value,
    })
    setRefreshPreempt((current) => ({ ...current, [type]: nextValue }))
    config.set(MOBILE_REFRESH_PREEMPT_CONFIG_BY_TYPE[type], nextValue)
  }

  const saveServer = (value: string) => {
    const nextValue = value.trim() || DEFAULT_NTFY_SERVER
    setServer(nextValue)
    config.set(CONFIG_NTFY_SERVER, nextValue)
  }

  const saveTopic = (value: string) => {
    const nextValue = value.trim()
    setTopic(nextValue)
    config.set(CONFIG_TOPIC, nextValue)
  }

  const saveAuthMethod = (value: string) => {
    setAuthMethod(value)
    config.set(CONFIG_NTFY_AUTH_METHOD, value)
    if (value !== AUTH_METHOD_BASIC) {
      setUsername('')
      setPassword('')
      config.set(CONFIG_NTFY_USERNAME, '')
      config.set(CONFIG_NTFY_PASSWORD, '')
    }
    if (value !== AUTH_METHOD_TOKEN) {
      setToken('')
      config.set(CONFIG_NTFY_TOKEN, '')
    }
  }

  const saveUsername = (value: string) => {
    const nextValue = value.trim()
    setUsername(nextValue)
    config.set(CONFIG_NTFY_USERNAME, nextValue)
  }

  const savePassword = (value: string) => {
    setPassword(value)
    config.set(CONFIG_NTFY_PASSWORD, protectSecret(value))
  }

  const saveToken = (value: string) => {
    const nextValue = value.trim()
    setToken(nextValue)
    config.set(CONFIG_NTFY_TOKEN, protectSecret(nextValue))
  }

  const handleTestNotification = async () => {
    const nextServer = server.trim() || DEFAULT_NTFY_SERVER
    const nextTopic = topic.trim()
    saveServer(nextServer)
    saveTopic(nextTopic)
    saveAuthMethod(authMethod)
    if (authMethod === AUTH_METHOD_BASIC) {
      saveUsername(username)
      savePassword(password)
    }
    if (authMethod === AUTH_METHOD_TOKEN) {
      saveToken(token)
    }
    setTesting(true)
    setTestResult(null)
    try {
      await sendTestNotification({
        enabled,
        server: nextServer,
        topic: nextTopic,
        authMethod,
        username,
        password,
        token,
      })
      setTestResult({ intent: Intent.SUCCESS, message: tt(t, 'testSent', '测试通知已发送。') })
    } catch (error) {
      console.error('[poi-plugin-mobile-notify] test notification failed', error)
      setTestResult({
        intent: Intent.DANGER,
        message: `${tt(t, 'testFailed', '测试通知发送失败')}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      })
    } finally {
      setTesting(false)
    }
  }

  return (
    <div>
      <FormGroup helperText={tt(t, 'sameTopicHint', '在手机 ntfy App 中订阅同一个主题。')}>
        <Checkbox
          checked={enabled}
          label={tt(t, 'enableMobilePush', '启用手机推送')}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
            updateEnabled(event.target.checked)
          }
        />
        {POI_NOTIFY_TYPES.map((type) => (
          <Checkbox
            key={type}
            checked={typeEnabled[type]}
            disabled={!enabled}
            label={tt(t, TYPE_LABEL_KEYS[type], TYPE_LABEL_FALLBACKS[type])}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
              updateTypeEnabled(type, event.target.checked)
            }
          />
        ))}
      </FormGroup>

      <FormGroup
        label={tt(t, 'refreshNotifications', '刷新提醒')}
        helperText={tt(t, 'refreshHint', '这些提醒对应概览页提督计时器里的刷新倒计时。')}
      >
        {REFRESH_TIMER_TYPES.map((type) => {
          const parts = splitPreemptSeconds(refreshPreempt[type])
          const disabled = !enabled || !refreshEnabled[type]
          return (
            <div key={type} style={{ marginBottom: 8 }}>
              <Checkbox
                checked={refreshEnabled[type]}
                disabled={!enabled}
                label={tt(t, REFRESH_LABEL_KEYS[type], REFRESH_LABEL_FALLBACKS[type])}
                onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                  updateRefreshEnabled(type, event.target.checked)
                }
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 28 }}>
                <span>{tt(t, 'preempt', '提前')}</span>
                {!DAILY_REFRESH_TYPES.has(type) && (
                  <>
                    <NumericInput
                      min={0}
                      max={maxDays(type)}
                      value={parts.days}
                      disabled={disabled}
                      style={{ width: 56 }}
                      onValueChange={(value) => updateRefreshPreempt(type, 'days', value)}
                    />
                    <span>{tt(t, 'days', '天')}</span>
                  </>
                )}
                <NumericInput
                  min={0}
                  max={maxHours(type)}
                  value={parts.hours}
                  disabled={disabled}
                  style={{ width: 56 }}
                  onValueChange={(value) => updateRefreshPreempt(type, 'hours', value)}
                />
                <span>{tt(t, 'hours', '小时')}</span>
                <NumericInput
                  min={0}
                  max={59}
                  value={parts.minutes}
                  disabled={disabled}
                  style={{ width: 56 }}
                  onValueChange={(value) => updateRefreshPreempt(type, 'minutes', value)}
                />
                <span>{tt(t, 'minutes', '分钟')}</span>
                <NumericInput
                  min={0}
                  max={59}
                  value={parts.seconds}
                  disabled={disabled}
                  style={{ width: 56 }}
                  onValueChange={(value) => updateRefreshPreempt(type, 'seconds', value)}
                />
                <span>{tt(t, 'seconds', '秒')}</span>
              </div>
            </div>
          )
        })}
      </FormGroup>

      <FormGroup label={tt(t, 'ntfyServer', 'ntfy 服务器')}>
        <InputGroup
          value={server}
          placeholder={DEFAULT_NTFY_SERVER}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => setServer(event.target.value)}
          onBlur={(event: React.FocusEvent<HTMLInputElement>) => saveServer(event.target.value)}
        />
      </FormGroup>

      <FormGroup
        label={tt(t, 'topic', '主题')}
        helperText={tt(t, 'topicSafetyHint', '不要使用公开或容易猜到的主题。')}
      >
        <InputGroup
          value={topic}
          placeholder="poi-mobile-notify-xxxxxxxx or https://ntfy.sh/topic"
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => setTopic(event.target.value)}
          onBlur={(event: React.FocusEvent<HTMLInputElement>) => saveTopic(event.target.value)}
        />
      </FormGroup>

      <FormGroup
        label={tt(t, 'authMethod', '认证方式')}
        helperText={tt(t, 'authHint', '自建 ntfy 开启访问控制时使用。')}
      >
        <HTMLSelect
          fill
          value={authMethod}
          disabled={!enabled}
          onChange={(event: React.ChangeEvent<HTMLSelectElement>) =>
            saveAuthMethod(event.target.value)
          }
          options={[
            { label: tt(t, 'authNone', '无认证'), value: AUTH_METHOD_NONE },
            { label: tt(t, 'authBasic', '账号密码'), value: AUTH_METHOD_BASIC },
            { label: tt(t, 'authToken', 'Token'), value: AUTH_METHOD_TOKEN },
          ]}
        />
      </FormGroup>

      {authMethod === AUTH_METHOD_BASIC && (
        <>
          <FormGroup label={tt(t, 'username', '用户名')}>
            <InputGroup
              value={username}
              disabled={!enabled}
              onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                setUsername(event.target.value)
              }
              onBlur={(event: React.FocusEvent<HTMLInputElement>) =>
                saveUsername(event.target.value)
              }
            />
          </FormGroup>
          <FormGroup label={tt(t, 'password', '密码')}>
            <InputGroup
              type="password"
              value={password}
              disabled={!enabled}
              onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                setPassword(event.target.value)
              }
              onBlur={(event: React.FocusEvent<HTMLInputElement>) =>
                savePassword(event.target.value)
              }
            />
          </FormGroup>
        </>
      )}

      {authMethod === AUTH_METHOD_TOKEN && (
        <FormGroup label={tt(t, 'token', 'Token')}>
          <InputGroup
            type="password"
            value={token}
            disabled={!enabled}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) => setToken(event.target.value)}
            onBlur={(event: React.FocusEvent<HTMLInputElement>) => saveToken(event.target.value)}
          />
        </FormGroup>
      )}

      {authMethod !== AUTH_METHOD_NONE && !secureSecretStorageAvailable && (
        <Callout intent={Intent.WARNING} style={{ marginBottom: 12 }}>
          {tt(
            t,
            'secureStorageUnavailable',
            '当前环境无法安全保存密码或 Token；插件不会明文保存密钥，重启后需要重新输入。',
          )}
        </Callout>
      )}

      <Button
        intent="primary"
        loading={testing}
        disabled={!enabled || !topic.trim() || testing}
        onClick={handleTestNotification}
      >
        {tt(t, 'sendTest', '发送测试通知')}
      </Button>
      {testResult && (
        <Callout intent={testResult.intent} style={{ marginTop: 12 }}>
          {testResult.message}
        </Callout>
      )}
    </div>
  )
}
