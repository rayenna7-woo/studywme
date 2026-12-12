// System notifications for when a timer ends while the tab is in the background.

export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function notificationPermission(): NotificationPermission | 'unsupported' {
  return notificationsSupported() ? Notification.permission : 'unsupported'
}

export async function requestNotifications(): Promise<boolean> {
  if (!notificationsSupported()) return false
  if (Notification.permission === 'granted') return true
  if (Notification.permission === 'denied') return false
  return (await Notification.requestPermission()) === 'granted'
}

/** Shows a notification if the person turned them on, allowed them, and isn't looking at the tab. */
export function notify(enabled: boolean, title: string, body: string): void {
  if (!enabled || !notificationsSupported() || Notification.permission !== 'granted' || !document.hidden) return
  const n = new Notification(title, { body, icon: '/favicon.svg', tag: 'study-with-me-timer' })
  n.onclick = () => {
    window.focus()
    n.close()
  }
}
