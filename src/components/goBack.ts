import { router } from 'expo-router';

// bildirimden açıldıysa geride ekran olmayabilir
export function goBack(): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/');
  }
}
