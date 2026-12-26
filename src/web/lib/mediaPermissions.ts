import type { Lang } from '@shared/protocol';

export type ClientEnvKind =
  | 'wechat_ios'
  | 'wechat_android'
  | 'ios_safari'
  | 'ios_other_browser'
  | 'android_browser'
  | 'desktop_safari'
  | 'desktop_chromium';

export type MicErrorReason = 'denied' | 'not_found' | 'unsupported' | 'busy' | 'unknown';

export function detectClientEnv(uaInput?: string): ClientEnvKind {
  const ua = (uaInput ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '')).toLowerCase();
  const isWechat = /micromessenger/.test(ua);
  const isIos = /iphone|ipad|ipod/.test(ua) || (/macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);
  const isAndroid = /android/.test(ua);
  const isNonSafariIosBrowser = /crios|fxios|edgios|opios|quark|ucbrowser|baiduboxapp|qqbrowser|sogou/.test(ua);
  const isSafari = /safari/.test(ua) && !/chrome|crios|edg|firefox|fxios/.test(ua);

  if (isWechat) return isIos ? 'wechat_ios' : 'wechat_android';
  if (isIos) return isNonSafariIosBrowser ? 'ios_other_browser' : 'ios_safari';
  if (isAndroid) return 'android_browser';
  if (isSafari) return 'desktop_safari';
  return 'desktop_chromium';
}

export function classifyMicError(err: unknown): MicErrorReason {
  if (!err || typeof err !== 'object') return 'unknown';
  const name = 'name' in err && typeof err.name === 'string' ? err.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'denied';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'not_found';
  }
  if (name === 'NotReadableError' || name === 'AbortError' || name === 'TrackStartError') {
    return 'busy';
  }
  if (name === 'NotSupportedError' || name === 'TypeError') {
    return 'unsupported';
  }
  return 'unknown';
}

export async function queryMicPermissionState(): Promise<'granted' | 'denied' | 'prompt' | 'unknown'> {
  try {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return 'unknown';
    const res = await navigator.permissions.query({ name: 'microphone' as PermissionName });
    if (res.state === 'granted' || res.state === 'denied' || res.state === 'prompt') {
      return res.state;
    }
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

export interface PermissionGuide {
  title: string;
  steps: string[];
  canSuggestExternalBrowser?: boolean;
}

export function getMicPermissionGuide(env: ClientEnvKind, lang: Lang): PermissionGuide {
  if (lang === 'en') {
    switch (env) {
      case 'wechat_ios':
        return {
          title: 'How to enable Microphone in WeChat (iPhone)',
          steps: [
            'Option 1 (Fastest): Tap “···” at the top right → “Open in Default Browser (Safari)” to record smoothly.',
            'Option 2: Open iPhone Settings → Privacy & Security → Microphone → turn ON WeChat, then return and tap Retry.',
          ],
          canSuggestExternalBrowser: true,
        };
      case 'wechat_android':
        return {
          title: 'How to enable Microphone in WeChat (Android)',
          steps: [
            'Option 1 (Fastest): Tap “···” at the top right → “Open in Browser” for full recording support.',
            'Option 2: Open Phone Settings → Apps → WeChat → Permissions → allow Microphone, then tap Retry.',
          ],
          canSuggestExternalBrowser: true,
        };
      case 'ios_safari':
        return {
          title: 'How to enable Microphone in Safari (iPhone)',
          steps: [
            'Check BOTH switches: ① Address bar left icon → Website Settings → Microphone → Allow; ② iPhone Settings → Apps → Safari → Microphone → Allow.',
            'After changing settings, tap “Refresh page” below so iOS Safari reloads the new permission.',
          ],
        };
      case 'ios_other_browser':
        return {
          title: 'How to enable Microphone in this iPhone browser',
          steps: [
            'Open iPhone Settings → Privacy & Security → Microphone → turn ON this browser app (e.g. Chrome/Edge/Quark), then tap “Refresh page” below.',
            'If it still blocks recording, copy the room link and open it in iPhone Safari for the best mic compatibility.',
          ],
          canSuggestExternalBrowser: true,
        };
      case 'android_browser':
        return {
          title: 'How to enable Microphone in your mobile browser',
          steps: [
            'Tap the tune / lock icon on the left of the address bar → Permissions → turn ON Microphone.',
            'Tap “Retry recording” below — no need to leave the room.',
          ],
        };
      case 'desktop_safari':
        return {
          title: 'How to enable Microphone in Safari (Mac)',
          steps: [
            'Top menu bar: Safari → Settings for twonook.com → Microphone → Allow.',
            'Also verify macOS System Settings → Privacy & Security → Microphone → Safari is enabled.',
          ],
        };
      default:
        return {
          title: 'How to enable Microphone in your browser',
          steps: [
            'Click the tune / lock icon on the left of the address bar → turn ON Microphone for twonook.com.',
            'Click “Retry recording” below to start immediately.',
          ],
        };
    }
  }

  switch (env) {
    case 'wechat_ios':
      return {
        title: '微信（iPhone）怎么开启录音权限？',
        steps: [
          '最稳方法：点右上角「···」→ 选择「在默认浏览器打开（Safari）」即可直接弹出录音授权。',
          '留在微信内：打开手机「设置 → 隐私与安全性 → 麦克风 → 开启微信」，回来点下方重新检测。',
        ],
        canSuggestExternalBrowser: true,
      };
    case 'wechat_android':
      return {
        title: '微信（安卓）怎么开启录音权限？',
        steps: [
          '最稳方法：点右上角「···」→ 选择「在浏览器打开」，录音兼容性最好。',
          '留在微信内：打开手机「设置 → 应用管理 → 微信 → 权限 → 允许麦克风」，回来点下方重新检测。',
        ],
        canSuggestExternalBrowser: true,
      };
    case 'ios_safari':
      return {
        title: 'iPhone Safari 怎么开启麦克风？',
        steps: [
          '请确认两处都已设为「允许」：① 地址栏左侧「大小 / 设置」→「网站设置」→「麦克风」→ 允许；② 手机「设置 → App → Safari 浏览器 → 麦克风」→ 允许。',
          '改完系统设置后，点下方「刷新当前页」让 Safari 重新读取权限（不会丢失当前角落）。',
        ],
      };
    case 'ios_other_browser':
      return {
        title: 'iPhone 第三方浏览器（Chrome / Edge / 夸克等）怎么开麦克风？',
        steps: [
          '打开手机「设置 → 隐私与安全性 → 麦克风」→ 开启当前浏览器 App，回来点下方「刷新当前页」。',
          '若仍无法录音，可点下方复制链接到系统「Safari 浏览器」打开，麦克风兼容性最稳。',
        ],
        canSuggestExternalBrowser: true,
      };
    case 'android_browser':
      return {
        title: '手机浏览器怎么开启麦克风？',
        steps: [
          '点地址栏左侧的「设置 / 锁」图标 →「权限」→ 打开「麦克风」。',
          '改完后直接点下方「重新检测并录音」，不用退出当前角落。',
        ],
      };
    case 'desktop_safari':
      return {
        title: 'Mac Safari 怎么开启麦克风？',
        steps: [
          '点击屏幕顶部菜单栏「Safari 浏览器 → twonook.com 的设置 → 麦克风 → 允许」。',
          '同时确认「系统设置 → 隐私与安全性 → 麦克风」已勾选 Safari。',
        ],
      };
    default:
      return {
        title: '浏览器怎么开启麦克风？',
        steps: [
          '点击地址栏左侧的「设置 / 锁」图标 → 将「麦克风」开关改为允许。',
          '改完后点击下方「重新检测并录音」即可立即开始。',
        ],
      };
  }
}

export function getCameraPermissionGuide(env: ClientEnvKind, lang: Lang): PermissionGuide {
  if (lang === 'en') {
    switch (env) {
      case 'wechat_ios':
        return {
          title: 'Camera or photo picker not opening in WeChat?',
          steps: [
            'Open iPhone Settings → Privacy & Security → Camera & Photos → allow WeChat.',
            'Or tap “Choose from Album” above — it works without granting Camera permission.',
          ],
          canSuggestExternalBrowser: true,
        };
      case 'wechat_android':
        return {
          title: 'Camera or album not opening in WeChat?',
          steps: [
            'Open Phone Settings → Apps → WeChat → Permissions → allow Camera & Photos.',
            'Or tap “···” at top right → “Open in Browser”.',
          ],
          canSuggestExternalBrowser: true,
        };
      case 'ios_safari':
      case 'ios_other_browser':
        return {
          title: 'How to enable Camera in your iPhone browser',
          steps: [
            'Check iPhone Settings → Privacy & Security → Camera (or Safari Website Settings) → Allow.',
            'If you prefer not to grant camera access, tap “Choose from Album” directly.',
          ],
        };
      case 'android_browser':
        return {
          title: 'How to enable Camera in your mobile browser',
          steps: [
            'Tap the tune / lock icon on the left of the address bar → Permissions → allow Camera.',
            'Or pick an existing photo via “Choose from Album” without camera access.',
          ],
        };
      default:
        return {
          title: 'Trouble taking or picking a photo?',
          steps: [
            'Check browser address-bar Permissions → allow Camera, or pick any image directly via “Choose from Album”.',
          ],
        };
    }
  }

  switch (env) {
    case 'wechat_ios':
      return {
        title: '微信（iPhone）打不开相机或相册？',
        steps: [
          '打开手机「设置 → 隐私与安全性 → 相机 / 照片 → 允许微信访问」。',
          '如果只想发相册里拍好的照片，直接点上方「从相册选一张」无需开启相机权限。',
        ],
        canSuggestExternalBrowser: true,
      };
    case 'wechat_android':
      return {
        title: '微信（安卓）打不开相机或相册？',
        steps: [
          '打开手机「设置 → 应用管理 → 微信 → 权限 → 允许相机与照片」。',
          '也可点右上角「···」→「在浏览器打开」后拍照上传。',
        ],
        canSuggestExternalBrowser: true,
      };
    case 'ios_safari':
    case 'ios_other_browser':
      return {
        title: 'iPhone 浏览器怎么开启相机权限？',
        steps: [
          '请在 Safari 地址栏「网站设置」或手机「设置 → 隐私与安全性 → 相机」中设为允许。',
          '若不想开启相机权限，直接点「从相册选一张」即可通过系统相册安全选图。',
        ],
      };
    case 'android_browser':
      return {
        title: '手机浏览器怎么开启相机权限？',
        steps: [
          '点地址栏左侧的「设置 / 锁」图标 →「权限」→ 打开「相机」。',
          '也可以直接点「从相册选一张」，无需开启相机权限。',
        ],
      };
    default:
      return {
        title: '无法拍照或选图怎么办？',
        steps: [
          '点击地址栏左侧的「设置 / 锁」图标检查相机权限，或直接点击「从相册选一张」上传本地图片。',
        ],
      };
  }
}
