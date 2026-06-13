import React, { useEffect, useState } from 'react'
import { Callout, Intent } from '@blueprintjs/core'
import { useTranslation } from 'react-i18next'

import { tt } from '../lib/i18n'
import type { MobileNotifyStatus } from '../lib/status'
import {
  getMobileNotifyStatus,
  subscribeMobileNotifyStatus,
} from '../lib/status'
import { MobileNotifySettings } from './setting'

function formatTime(timestamp?: number): string {
  return timestamp ? new Date(timestamp).toLocaleString() : '-'
}

export const reactClass: React.FC = () => {
  const { t } = useTranslation('poi-plugin-mobile-notify')
  const [status, setStatus] = useState<MobileNotifyStatus>(() => getMobileNotifyStatus())

  useEffect(() => subscribeMobileNotifyStatus(setStatus), [])

  return (
    <div style={{ padding: 12 }}>
      <Callout intent={Intent.PRIMARY} title={tt(t, 'title', '手机推送')}>
        {tt(t, 'description', '通过 ntfy 将 POI 的通知推送到手机。')}
      </Callout>
      <div style={{ marginTop: 12 }}>
        <MobileNotifySettings />
      </div>
      <Callout
        intent={status.lastError ? Intent.DANGER : Intent.NONE}
        title={tt(t, 'diagnostics', '诊断状态')}
        style={{ marginTop: 12 }}
      >
        <div>{tt(t, 'watcher', '监控')}: {status.running ? tt(t, 'running', '运行中') : tt(t, 'stopped', '已停止')}</div>
        <div>{tt(t, 'lastTick', '最近通知检查')}: {formatTime(status.lastTickAt)}</div>
        <div>{tt(t, 'lastEvent', '最近事件')}: {status.lastEvent || '-'}</div>
        <div>{tt(t, 'lastPush', '最近推送')}: {formatTime(status.lastPushAt)}</div>
        {status.lastError && <div>{tt(t, 'lastError', '最近错误')}: {status.lastError}</div>}
      </Callout>
    </div>
  )
}
