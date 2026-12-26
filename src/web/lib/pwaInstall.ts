import { useEffect, useState } from 'react';
import type { Lang } from '@shared/protocol';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'twonook:pwa_install_dismissed';

// Global singleton so `beforeinstallprompt` fired on the Landing Page is NEVER missed before entering RoomView
let capturedPrompt: BeforeInstallPromptEvent | null = null;
let capturedInstalled = false;
let captureInitialized = false;
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const fn of listeners) fn();
}

export function initPwaInstallCapture(): void {
  if (captureInitialized || typeof window === 'undefined') return;
  captureInitialized = true;
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    capturedPrompt = e as BeforeInstallPromptEvent;
    notifyListeners();
  });
  window.addEventListener('appinstalled', () => {
    capturedPrompt = null;
    capturedInstalled = true;
    notifyListeners();
  });
}

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    capturedInstalled ||
    Boolean(nav.standalone) ||
    window.matchMedia?.('(display-mode: standalone)').matches === true
  );
}

export function isIosBrowser(uaInput?: string): boolean {
  const ua = uaInput ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  return /iphone|ipad|ipod/i.test(ua);
}

export function isWechatBrowser(uaInput?: string): boolean {
  const ua = uaInput ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  return /micromessenger/i.test(ua);
}

export function getPwaInstallSteps(lang: Lang, uaInput?: string): {
  isWechat: boolean;
  isIos: boolean;
  steps: string[];
} {
  const wechat = isWechatBrowser(uaInput);
  const ios = isIosBrowser(uaInput);
  if (lang === 'en') {
    if (wechat && ios) {
      return {
        isWechat: true,
        isIos: true,
        steps: [
          'Tap “···” at the top right of WeChat → choose “Open in Default Browser (Safari)”.',
          'In Safari, tap the Share button ↑ → scroll down and choose “Add to Home Screen”.',
        ],
      };
    }
    if (wechat) {
      return {
        isWechat: true,
        isIos: false,
        steps: [
          'Tap “···” at the top right of WeChat → choose “Open in Browser”.',
          'In your browser menu, tap “Install app” or “Add to Home Screen”.',
        ],
      };
    }
    if (ios) {
      return {
        isWechat: false,
        isIos: true,
        steps: [
          'Tap the Share button ↑ in Safari (bottom or top right).',
          'Scroll down and tap “Add to Home Screen” to pin TwoNook like an app.',
        ],
      };
    }
    return {
      isWechat: false,
      isIos: false,
      steps: [
        'Open your browser menu (⋮ or address bar install icon) and tap “Install app” or “Add to Home Screen”.',
      ],
    };
  }

  if (wechat && ios) {
    return {
      isWechat: true,
      isIos: true,
      steps: [
        '微信内无法直接加桌面：先点右上角「···」→ 选择「在默认浏览器打开（Safari）」。',
        '进入 Safari 后，点底部「分享 ↑」图标 → 往下滑选择「添加到主屏幕」即可像 App 一样秒开。',
      ],
    };
  }
  if (wechat) {
    return {
      isWechat: true,
      isIos: false,
      steps: [
        '微信内无法直接加桌面：先点右上角「···」→ 选择「在浏览器打开」。',
        '进入浏览器后，点菜单里的「添加到主屏幕 / 安装应用」即可生成桌面图标。',
      ],
    };
  }
  if (ios) {
    return {
      isWechat: false,
      isIos: true,
      steps: [
        '在 Safari 点击屏幕底部（或右上角）的「分享 ↑」图标。',
        '往下滑选择「添加到主屏幕」，即可在桌面生成独立角落图标。',
      ],
    };
  }
  return {
    isWechat: false,
    isIos: false,
    steps: [
      '点击浏览器地址栏安装图标或菜单里的「添加到主屏幕 / 安装应用」，即可像 App 一样一键直达。',
    ],
  };
}

/**
 * Updates the installed PWA icon badge with the number of items waiting for the viewer
 * (unread whispers, pending letters, or turn-based games). Safely no-ops on unsupported browsers.
 */
export function updateAppBadge(count: number): void {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as Navigator & {
    setAppBadge?: (count?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  try {
    if (count > 0 && typeof nav.setAppBadge === 'function') {
      void nav.setAppBadge(count).catch(() => {});
    } else if (count <= 0 && typeof nav.clearAppBadge === 'function') {
      void nav.clearAppBadge().catch(() => {});
    }
  } catch {
    // Ignore unsupported environments
  }
}

export function usePwaInstallGuide() {
  const [, setTick] = useState(0);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    initPwaInstallCapture();
    const bump = () => setTick((t) => t + 1);
    listeners.add(bump);
    return () => {
      listeners.delete(bump);
    };
  }, []);

  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore private mode storage errors
    }
  };

  const triggerNativeInstall = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!capturedPrompt) return 'unavailable';
    const promptEv = capturedPrompt;
    try {
      await promptEv.prompt();
      const choice = await promptEv.userChoice;
      capturedPrompt = null;
      if (choice.outcome === 'accepted') {
        capturedInstalled = true;
      }
      notifyListeners();
      return choice.outcome;
    } catch {
      return 'unavailable';
    }
  };

  return {
    standalone: isStandaloneMode(),
    dismissed,
    canNativeInstall: Boolean(capturedPrompt),
    isIos: isIosBrowser(),
    isWechat: isWechatBrowser(),
    dismiss,
    triggerNativeInstall,
  };
}
