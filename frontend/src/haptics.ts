// Small helper so haptics never crash on web.
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export const hap = {
  light: () => Platform.OS !== 'web' && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
  medium: () => Platform.OS !== 'web' && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}),
  success: () => Platform.OS !== 'web' && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  selection: () => Platform.OS !== 'web' && Haptics.selectionAsync().catch(() => {}),
};
