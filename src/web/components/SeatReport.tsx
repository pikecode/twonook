import { t } from '@shared/i18n';
import type { Lang, VaultSeatStatus } from '@shared/protocol';

export function seatReason(lang: Lang, status: VaultSeatStatus) {
  switch (status) {
    case 'conflict':
      return t(lang, '保留了本机的另一个座位', 'Different local seat kept');
    case 'expired':
      return t(lang, '原座位凭据已失效', 'Saved seat expired');
    case 'unchecked':
      return t(lang, '暂时无法核验，请重试', 'Could not check. Retry later');
    case 'missing':
      return t(lang, '备份未收录', 'Not in this backup');
    case 'verified':
      return t(lang, '座位已验证', 'Seat verified');
    case 'needs_key':
      return t(lang, '缺少座位凭据', 'Seat credential missing');
  }
}

export function SeatReport({
  lang,
  states,
  current,
}: {
  lang: Lang;
  states: Record<string, VaultSeatStatus>;
  current?: string;
}) {
  const all = Object.entries(states);
  const pending = all.filter(([, state]) => state !== 'verified');
  const count = all.length - pending.length;
  return (
    <div className="space-y-1 text-sm">
      <p className="font-semibold">
        {t(
          lang,
          `共 ${all.length} 个角落，已验证 ${count} 个座位。`,
          `${count} ${count === 1 ? 'seat' : 'seats'} verified across ${all.length} ${all.length === 1 ? 'nook' : 'nooks'}.`
        )}
      </p>
      {pending.some(([, state]) => state === 'needs_key' || state === 'expired') && (
        <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
          {t(lang,
            '已验证的角落可以直接进入。其他角落请在还能进入的设备上同步，或单独用该房的座位码验证。',
            'Verified nooks are ready. For other seats, sync from a device with access or verify that nook with its seat code.')}
        </p>
      )}
      {pending.length > 0 && (
        <details>
          <summary className="min-h-11 py-3 cursor-pointer text-xs font-semibold">
            {t(
              lang,
              `查看 ${pending.length} 个待处理角落`,
              `Review ${pending.length} unconfirmed ${pending.length === 1 ? 'nook' : 'nooks'}`
            )}
          </summary>
          <ul className="max-h-44 overflow-y-auto text-xs">
            {pending.map(([id, state]) => (
              <li key={id}>
                {id === current || state === 'conflict' ? (
                  <span className="flex min-h-11 items-center justify-between gap-2">
                    <span className="font-mono">{id.toUpperCase()}</span>
                    {seatReason(lang, state)}
                  </span>
                ) : (
                  <a
                    href={'/r/' + id + '#reclaim=check'}
                    className="flex min-h-11 items-center justify-between gap-2"
                  >
                    <span className="font-mono underline">{id.toUpperCase()}</span>
                    {seatReason(lang, state)}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
