export type NotificationSupportStatus =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported'

export function getNotificationPermission(): NotificationSupportStatus {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported'
  }
  return Notification.permission
}

export async function requestNotificationPermission(): Promise<NotificationSupportStatus> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported'
  }
  try {
    return await Notification.requestPermission()
  } catch {
    return 'denied'
  }
}

export function showBrowserNotification(
  title: string,
  body: string,
): boolean {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  ) {
    return false
  }
  try {
    new Notification(title, {
      body,
      tag: 'refuel-fuel-ping',
    })
    return true
  } catch {
    return false
  }
}
