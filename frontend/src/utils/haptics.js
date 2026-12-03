import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { isCapacitorNative } from "./isNativePlatform";

/**
 * Fire-and-forget Capacitor haptics. No-ops on web / unsupported platforms.
 */
export function hapticImpact(style = ImpactStyle.Light) {
  if (!isCapacitorNative()) return;
  Haptics.impact({ style }).catch(() => {});
}

export function hapticNotification(type = NotificationType.Success) {
  if (!isCapacitorNative()) return;
  Haptics.notification({ type }).catch(() => {});
}

export function hapticLight() {
  hapticImpact(ImpactStyle.Light);
}

export function hapticMedium() {
  hapticImpact(ImpactStyle.Medium);
}

export function hapticSuccess() {
  hapticNotification(NotificationType.Success);
}

export { ImpactStyle, NotificationType };
