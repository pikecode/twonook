import { hasCompleteDay7Window, hasCompleteWindow } from '@shared/returnWindow';
import { useCallback, useEffect, useState } from 'react';
import { getTodayKey } from '@shared/dailyContent';
import { VIBES } from '@shared/i18n';
import type {
  DailyFunnelRow,
  FeatureMetricKey,
  FeatureMetricSummary,
  FeedbackCategory,
  FeedbackItem,
  VibeMetricSummary,
} from '@shared/protocol';
import { ArrowLeft, BarChart3, Check, Copy, KeyRound, LogOut, RefreshCw, Trash2 } from 'lucide-react';

const FEATURE_LABELS: Record<FeatureMetricKey, string> = {
  nudge: '指尖微碰',
  whisper: '角落留言 / 小纸船',
  soundscape: '同听环境音',
  quiz: '默契 5 连测',
  prompt: '盲盒单题翻牌',
  pictionary: '你画我猜',
  gomoku: '11×11 五子棋',
  doodle: '自由画板 / 钉墙',
  capsule: '窗台慢递信',
  wellness: '自律（旧版合计）',
  care: '和好与清单（旧版合计）',
  focus: '开启专注',
  workout: '运动计时或记录',
  meal: '饮食记录',
  bucket: '小事清单',
  reconnect: '开心罐与和好',
  exchange_revealed: '今晚小事 · 双方拆封',
  fortune_invite: '发出开签邀请',
  fortune_both: '今日签 · 双方已拆',
  sill_echo: '窗台互动与星光回响',
  chime: '五声风铃合奏',
  gifts: '秘密礼物清单与纪念日交换',
  love36: '爱人问答 36 问',
  sill_voice: '窗台黑胶留声机',
  sill_photo: '此刻窗外实景拍立得',
  daily_exchange: '今晚交换一件小事',
};

const SESSION_KEY = 'twonook:admin-key';

const CATEGORY_META: Record<
  FeedbackCategory,
  { emoji: string; label: string; bg: string; fg: string }
> = {
  report: { emoji: '⚑', label: '角落举报', bg: 'var(--terracotta-soft)', fg: 'var(--terracotta)' },
  idea: { emoji: '💡', label: '想要新功能', bg: 'var(--sage-soft)', fg: 'var(--sage)' },
  bug: { emoji: '🐛', label: '遇到小问题', bg: 'var(--terracotta-soft)', fg: 'var(--terracotta)' },
  love: { emoji: '🌿', label: '随便聊聊', bg: 'var(--amber-soft)', fg: 'var(--amber)' },
};

interface AdminFeedbackViewProps {
  onBackHome: () => void;
}

export function AdminFeedbackView({ onBackHome }: AdminFeedbackViewProps) {
  const [adminKey, setAdminKey] = useState<string>(() => sessionStorage.getItem(SESSION_KEY) ?? '');
  const [keyInput, setKeyInput] = useState<string>('');
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [funnelDays, setFunnelDays] = useState<DailyFunnelRow[]>([]);
  const [featureStats, setFeatureStats] = useState<FeatureMetricSummary[]>([]);
  const [vibeStats, setVibeStats] = useState<VibeMetricSummary[]>([]);
  const [filter, setFilter] = useState<'all' | FeedbackCategory>('all');
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedContactId, setCopiedContactId] = useState<string | null>(null);

  const fetchItems = useCallback(async (key: string) => {
    setLoading(true);
    setAuthError(null);
    try {
      const [res, metricsRes] = await Promise.all([
        fetch('/api/feedback', { headers: { Authorization: `Bearer ${key}` } }),
        fetch('/api/admin/metrics', { headers: { Authorization: `Bearer ${key}` } }).catch(() => null),
      ]);
      if (res.status === 401) {
        sessionStorage.removeItem(SESSION_KEY);
        setAdminKey('');
        setAuthError('口令不正确或未配置管理员密钥');
        return false;
      }
      if (!res.ok) {
        setAuthError('拉取失败，请稍后重试');
        return false;
      }
      const data = (await res.json()) as { items?: FeedbackItem[] };
      setItems(Array.isArray(data.items) ? data.items : []);
      if (metricsRes?.ok) {
        const mData = (await metricsRes.json().catch(() => ({}))) as {
          days?: DailyFunnelRow[];
          features?: FeatureMetricSummary[];
          vibes?: VibeMetricSummary[];
        };
        setFunnelDays(Array.isArray(mData.days) ? mData.days : []);
        setFeatureStats(Array.isArray(mData.features) ? mData.features : []);
        setVibeStats(Array.isArray(mData.vibes) ? mData.vibes : []);
      }
      sessionStorage.setItem(SESSION_KEY, key);
      setAdminKey(key);
      return true;
    } catch {
      setAuthError('网络波动，请稍后重试');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (adminKey) {
      void fetchItems(adminKey);
    }
  }, [adminKey, fetchItems]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = keyInput.trim();
    if (!clean) return;
    await fetchItems(clean);
  };

  const handleDelete = async (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      window.setTimeout(() => {
        setConfirmDeleteId((curr) => (curr === id ? null : curr));
      }, 3200);
      return;
    }
    setConfirmDeleteId(null);
    try {
      const res = await fetch(`/api/feedback/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminKey}` },
      });
      if (res.ok) {
        setItems((prev) => prev.filter((item) => item.id !== id));
      }
    } catch {
      // ignore
    }
  };

  const handleCopyContact = async (id: string, contact: string) => {
    try {
      await navigator.clipboard.writeText(contact);
      setCopiedContactId(id);
      window.setTimeout(() => setCopiedContactId(null), 1800);
    } catch {
      // ignore
    }
  };

  const filtered = filter === 'all' ? items : items.filter((i) => i.category === filter);

  return (
    <div className="min-h-screen px-4 py-6">
      <div className="max-w-2xl mx-auto space-y-4">
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-2 text-xs font-medium cursor-pointer"
            style={{ color: 'var(--ink-soft)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            返回 TwoNook
          </button>

          {adminKey && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void fetchItems(adminKey)}
                disabled={loading}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-full text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-warm)',
                  color: 'var(--ink-soft)',
                }}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                刷新
              </button>
              <button
                type="button"
                onClick={() => {
                  sessionStorage.removeItem(SESSION_KEY);
                  setAdminKey('');
                  setKeyInput('');
                  setItems([]);
                  setFunnelDays([]);
                  setFeatureStats([]);
                  setVibeStats([]);
                }}
                className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-full text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-warm)',
                  color: 'var(--ink-soft)',
                }}
              >
                <LogOut className="w-3.5 h-3.5" />
                退出
              </button>
            </div>
          )}
        </header>

        {!adminKey ? (
          <form onSubmit={handleLogin} className="nook-card rounded-[24px] p-6 sm:p-8 max-w-md mx-auto space-y-4">
            <div className="space-y-1">
              <h1 className="font-serif-editorial text-2xl font-semibold flex items-center gap-2">
                <KeyRound className="w-5 h-5" style={{ color: 'var(--sage)' }} />
                TwoNook 意见收件箱
              </h1>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                输入管理员口令查看用户提交的建议与问题反馈。
              </p>
            </div>

            <input
              type="password"
              value={keyInput}
              onChange={(e) => {
                setKeyInput(e.target.value);
                if (authError) setAuthError(null);
              }}
              placeholder="输入管理员口令"
              className="w-full min-h-[48px] px-4 rounded-2xl text-base sm:text-sm"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            />

            {authError && (
              <p role="alert" className="text-xs" style={{ color: 'var(--terracotta)' }}>
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !keyInput.trim()}
              className="w-full min-h-[48px] rounded-2xl text-sm font-semibold cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
            >
              {loading ? '正在验证…' : '进入收件箱'}
            </button>
          </form>
        ) : (
          <>
            {/* Privacy-first Anonymous Daily Funnel Dashboard (UTC+8 calendar days, zero-filled) */}
            {(() => {
              const byDay = new Map(funnelDays.map((r) => [r.day, r]));
              const nowMs = Date.now();
              const calendar14 = Array.from({ length: 14 }, (_, offset) => {
                const day = getTodayKey(nowMs - offset * 86_400_000);
                const row = byDay.get(day);
                return {
                  day,
                  created: row?.created ?? 0,
                  inviteOpened: row?.inviteOpened ?? 0,
                  secondJoined: row?.secondJoined ?? 0,
                  bothInteracted: row?.bothInteracted ?? 0,
                  nextDayReturn: row?.nextDayReturn ?? 0,
                  day7Return: row?.day7Return ?? 0,
                  // Rooms created within the last 48h haven't completed the 20–48h next-day window yet.
                  observing: !hasCompleteWindow(day, nowMs),
                  observingD7: !hasCompleteDay7Window(day, nowMs),
                };
              });
              const recent7 = calendar14.slice(0, 7);
              const completed7 = recent7.filter((r) => !r.observing);
              const totals = recent7.reduce(
                (acc, row) => ({
                  created: acc.created + row.created,
                  inviteOpened: acc.inviteOpened + row.inviteOpened,
                  secondJoined: acc.secondJoined + row.secondJoined,
                  bothInteracted: acc.bothInteracted + row.bothInteracted,
                  nextDayReturn: acc.nextDayReturn + row.nextDayReturn,
                }),
                { created: 0, inviteOpened: 0, secondJoined: 0, bothInteracted: 0, nextDayReturn: 0 }
              );
              const completedTotals = completed7.reduce(
                (acc, row) => ({
                  created: acc.created + row.created,
                  nextDayReturn: acc.nextDayReturn + row.nextDayReturn,
                }),
                { created: 0, nextDayReturn: 0 }
              );
              const pct = (num: number, den: number) => (den > 0 ? `${Math.round((num / den) * 100)}%` : '—');
              return (
                <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3.5">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div>
                      <h2 className="font-serif-editorial text-lg font-semibold flex items-center gap-1.5">
                        <BarChart3 className="w-4 h-4" style={{ color: 'var(--sage)' }} />
                        匿名漏斗看板（近 7 个自然日 · UTC+8）
                      </h2>
                      <p className="text-[11px] mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                        按北京时间统计。建房满 20 小时至未满 48 小时的回访计入，每个角落只计一次。建房日结束满 48 小时后计入回访率。
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {[
                      { label: '新建角落', value: totals.created, sub: '基准 100%' },
                      { label: '邀请打开', value: totals.inviteOpened, sub: pct(totals.inviteOpened, totals.created) },
                      { label: '第 2 人入座', value: totals.secondJoined, sub: pct(totals.secondJoined, totals.created) },
                      { label: '双人互动', value: totals.bothInteracted, sub: pct(totals.bothInteracted, totals.secondJoined) },
                      {
                        label: '20–48 小时回访',
                        value: completedTotals.nextDayReturn,
                        sub:
                          completedTotals.created > 0
                            ? `${pct(completedTotals.nextDayReturn, completedTotals.created)}（已满 48h）`
                            : '观察中',
                      },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-xl p-2.5 space-y-0.5"
                        style={{ backgroundColor: 'var(--bg-muted)' }}
                      >
                        <div className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                          {stat.label}
                        </div>
                        <div className="text-lg font-semibold tabular-nums">{stat.value}</div>
                        <div className="text-[11px] tabular-nums" style={{ color: 'var(--sage)' }}>
                          {stat.sub}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs tabular-nums">
                      <thead>
                        <tr className="text-left" style={{ color: 'var(--ink-faint)' }}>
                          <th className="py-1.5 pr-2 font-medium">日期 (UTC+8)</th>
                          <th className="py-1.5 px-1.5 text-right font-medium">建房</th>
                          <th className="py-1.5 px-1.5 text-right font-medium">打开</th>
                          <th className="py-1.5 px-1.5 text-right font-medium">入座</th>
                          <th className="py-1.5 px-1.5 text-right font-medium">互动</th>
                          <th className="py-1.5 px-1.5 text-right font-medium">20–48h</th>
                          <th className="py-1.5 pl-1.5 text-right font-medium">D7</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y" style={{ borderColor: 'var(--border-warm)' }}>
                        {calendar14.map((row) => (
                          <tr key={row.day}>
                            <td className="py-1.5 pr-2 font-mono">
                              {row.day}
                              {row.observing && (
                                <span
                                  className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-sans"
                                  style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--ink-soft)' }}
                                >
                                  观察中
                                </span>
                              )}
                            </td>
                            <td className="py-1.5 px-1.5 text-right">{row.created}</td>
                            <td className="py-1.5 px-1.5 text-right">{row.inviteOpened}</td>
                            <td className="py-1.5 px-1.5 text-right">{row.secondJoined}</td>
                            <td className="py-1.5 px-1.5 text-right">{row.bothInteracted}</td>
                            <td className="py-1.5 px-1.5 text-right">
                              {row.observing && row.nextDayReturn === 0 ? '观察中' : row.nextDayReturn}
                            </td>
                            <td className="py-1.5 pl-1.5 text-right">
                              {row.observingD7 && row.day7Return === 0 ? '—' : row.day7Return}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            })()}

            {/* 14-Day Anonymous Feature Usage & Vibe Retention Breakdown (Decision Dashboard) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <section className="nook-card rounded-[20px] p-4 space-y-3">
                <div>
                  <h2 className="font-serif-editorial text-base font-semibold">
                    近 14 天功能真实热度（独立房间·日）
                  </h2>
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                    单房同日同一模块只计 1 次，用于决定哪些入口保留置顶、哪些折叠做减法。
                  </p>
                </div>
                {featureStats.length === 0 ? (
                  <p className="text-xs py-2" style={{ color: 'var(--ink-faint)' }}>
                    尚无功能触发记录，上线后自然累计。
                  </p>
                ) : (
                  <div className="space-y-2">
                    {(() => {
                      const maxVal = Math.max(1, ...featureStats.map((f) => f.count));
                      return featureStats.map((row) => (
                        <div key={row.feature} className="space-y-1">
                          <div className="flex items-center justify-between text-xs gap-2">
                            <span className="truncate">{FEATURE_LABELS[row.feature] ?? row.feature}</span>
                            <span className="font-semibold tabular-nums shrink-0" style={{ color: 'var(--sage)' }}>
                              {row.count}
                            </span>
                          </div>
                          <div
                            className="h-1.5 rounded-full overflow-hidden"
                            style={{ backgroundColor: 'var(--bg-muted)' }}
                          >
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(6, Math.round((row.count / maxVal) * 100))}%`,
                                backgroundColor: 'var(--sage-fill)',
                              }}
                            />
                          </div>
                        </div>
                      ));
                    })()}
                  </div>
                )}
              </section>

              <section className="nook-card rounded-[20px] p-4 space-y-3">
                <div>
                  <h2 className="font-serif-editorial text-base font-semibold">
                    分氛围转化与回访（近 14 天）
                  </h2>
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                    按建房氛围归组。回访显示回访房间数 / 已过完整观察期的建房数，— 表示尚无完整样本。旧版历史保留原分组。
                  </p>
                </div>
                {vibeStats.length === 0 ? (
                  <p className="text-xs py-2" style={{ color: 'var(--ink-faint)' }}>
                    尚无分氛围记录，上线后自然累计。
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs tabular-nums">
                      <thead>
                        <tr className="text-left" style={{ color: 'var(--ink-faint)' }}>
                          <th className="py-1 pr-2 font-medium">氛围</th>
                          <th className="py-1 px-1.5 text-right font-medium">建房</th>
                          <th className="py-1 px-1.5 text-right font-medium">入座</th>
                          <th className="py-1 px-1.5 text-right font-medium">20–48h</th>
                          <th className="py-1 pl-1.5 text-right font-medium">D7</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y" style={{ borderColor: 'var(--border-warm)' }}>
                        {vibeStats.map((row) => {
                          const meta = VIBES.find((v) => v.id === row.vibe);
                          const joinPct = row.created > 0 ? Math.round((row.secondJoined / row.created) * 100) : 0;
                          return (
                            <tr key={row.vibe}>
                              <td className="py-1.5 pr-2 font-medium">{meta?.zh ?? row.vibe}</td>
                              <td className="py-1.5 px-1.5 text-right">{row.created}</td>
                              <td className="py-1.5 px-1.5 text-right">
                                {row.secondJoined}
                                {row.created > 0 && (
                                  <span className="ml-1 text-[10px]" style={{ color: 'var(--ink-faint)' }}>
                                    ({joinPct}%)
                                  </span>
                                )}
                              </td>
                              <td className="py-1.5 px-1.5 text-right">{row.nextDayEligible ? `${row.nextDayReturn}/${row.nextDayEligible}` : '—'}</td>
                              <td className="py-1.5 pl-1.5 text-right">{row.day7Eligible ? `${row.day7Return}/${row.day7Eligible}` : '—'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>

            <div className="space-y-1 px-0.5">
              <h1 className="font-serif-editorial text-2xl font-semibold">
                用户意见收件箱（{items.length}）
              </h1>
              <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>
                所有来自首页和房间设置的用户反馈，按最新时间排列
              </p>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  { id: 'all', label: `全部 (${items.length})` },
                  { id: 'report', label: `举报 (${items.filter((i) => i.category === 'report').length})` },
                  { id: 'idea', label: `💡 新功能 (${items.filter((i) => i.category === 'idea').length})` },
                  { id: 'bug', label: `🐛 问题 (${items.filter((i) => i.category === 'bug').length})` },
                  { id: 'love', label: `🌿 聊聊 (${items.filter((i) => i.category === 'love').length})` },
                ] as const
              ).map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className="min-h-[36px] px-3 rounded-full text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--sage-fill)' : 'var(--bg-card)',
                      color: active ? 'var(--on-sage)' : 'var(--ink-soft)',
                      border: `1px solid ${active ? 'var(--sage-fill)' : 'var(--border-warm)'}`,
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {filtered.length === 0 ? (
              <div
                className="nook-card rounded-[20px] p-8 text-center text-sm"
                style={{ color: 'var(--ink-soft)' }}
              >
                {loading ? '正在拉取反馈…' : '暂时还没有这类反馈，发给朋友体验后这里会收到大家的纸条 🌿'}
              </div>
            ) : (
              <div className="space-y-3">
                {filtered.map((item) => {
                  const meta = CATEGORY_META[item.category] ?? CATEGORY_META.idea;
                  const confirming = confirmDeleteId === item.id;
                  return (
                    <article
                      key={item.id}
                      className="nook-card rounded-[20px] p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="text-xs font-semibold px-2.5 py-0.5 rounded-full"
                            style={{ backgroundColor: meta.bg, color: meta.fg }}
                          >
                            {meta.emoji} {meta.label}
                          </span>
                          <span className="text-xs" style={{ color: 'var(--ink-faint)' }}>
                            {new Date(item.createdAt).toLocaleString('zh-CN', {
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {item.device && (
                            <span
                              className="text-[11px] px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
                            >
                              {item.device}
                            </span>
                          )}
                          {item.page && (
                            <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                              · {item.page === 'room' ? '角落内' : '首页'}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleDelete(item.id)}
                          className="min-h-[34px] px-2.5 rounded-xl text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                          style={{
                            backgroundColor: confirming ? 'var(--terracotta-fill)' : 'var(--bg-muted)',
                            color: confirming ? 'var(--on-terracotta)' : 'var(--ink-faint)',
                          }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {confirming ? '再点删除' : '归档'}
                        </button>
                      </div>

                      <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                        {item.content}
                      </p>

                      {item.contact && (
                        <div
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs"
                          style={{ backgroundColor: 'var(--bg-muted)' }}
                        >
                          <span className="truncate" style={{ color: 'var(--ink-soft)' }}>
                            联系方式：<strong style={{ color: 'var(--ink)' }}>{item.contact}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyContact(item.id, item.contact!)}
                            className="inline-flex items-center gap-1 font-semibold shrink-0 cursor-pointer"
                            style={{ color: 'var(--sage)' }}
                          >
                            {copiedContactId === item.id ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                已复制
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                复制
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
