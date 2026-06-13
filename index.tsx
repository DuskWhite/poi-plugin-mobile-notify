export const windowMode = false

export { reactClass } from './views'

import { mobileNotifyWatcher } from './lib/timer-watcher'

export function pluginDidLoad() {
  mobileNotifyWatcher.start()
}

export function pluginWillUnload() {
  mobileNotifyWatcher.stop()
}
