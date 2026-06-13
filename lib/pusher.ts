import {
  CONFIG_ENABLED,
  CONFIG_NTFY_SERVER,
  CONFIG_TOPIC,
  DEFAULT_NTFY_SERVER,
} from './config'

const { config } = window

function normalizeServer(server: string): string {
  return (server || DEFAULT_NTFY_SERVER).replace(/\/+$/, '')
}

function encodeTopic(topic: string): string {
  return encodeURIComponent(topic.trim())
}

function resolveTargetUrl(server: string, topic: string): string | null {
  const normalizedTopic = topic.trim()
  if (!normalizedTopic) return null
  if (/^https?:\/\//i.test(normalizedTopic)) return normalizedTopic.replace(/\/+$/, '')
  return `${normalizeServer(server)}/${encodeTopic(normalizedTopic)}`
}

function base64Utf8(value: string): string {
  const bytes = new TextEncoder().encode(value)
  let binary = ''
  bytes.forEach((byte) => { binary += String.fromCharCode(byte) })
  return btoa(binary)
}

function encodeHeaderValue(value: string): string {
  return /^[\x00-\xff]*$/.test(value) ? value : `=?UTF-8?B?${base64Utf8(value)}?=`
}

export interface PushPayload {
  title: string
  message: string
  tags?: string
}

export interface PushTarget {
  enabled?: boolean
  server?: string
  topic?: string
}

export async function pushToMobile(
  { title, message, tags }: PushPayload,
  target: PushTarget = {},
): Promise<void> {
  const enabled = Boolean(config.get(CONFIG_ENABLED, true))
  const targetEnabled = target.enabled ?? enabled
  const topic = String(target.topic ?? config.get(CONFIG_TOPIC, '') ?? '').trim()
  if (!topic) return

  if (!targetEnabled) return
  const server = String(target.server ?? config.get(CONFIG_NTFY_SERVER, DEFAULT_NTFY_SERVER))
  const url = resolveTargetUrl(server, topic)
  if (!url) return

  const response = await fetch(url, {
    method: 'POST',
    body: message,
    headers: {
      Title: encodeHeaderValue(title),
      ...(tags ? { Tags: encodeHeaderValue(tags) } : {}),
    },
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`ntfy push failed: HTTP ${response.status}${detail ? ` ${detail}` : ''}`)
  }
}

export function sendTestNotification(target: PushTarget = {}): Promise<void> {
  return pushToMobile({
    title: 'POI Mobile Notify',
    message: 'Test notification from POI.',
    tags: 'bell',
  }, target)
}
