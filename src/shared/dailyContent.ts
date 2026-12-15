export interface DailyFortuneCard {
  id: string;
  titleZh: string;
  titleEn: string;
  poemZh: string;
  poemEn: string;
  doZh: string;
  doEn: string;
  avoidZh: string;
  avoidEn: string;
}

export const DAILY_FORTUNES: DailyFortuneCard[] = [
  {
    id: 'f01',
    titleZh: '上上暖签 · 慢慢来',
    titleEn: 'Warm Fortune · Go Slow',
    poemZh: '今天的风吹得很温柔，不必急着把所有事都做完，留半小时给发呆也很好。',
    poemEn: 'Today’s breeze is gentle. Leave half an hour for doing nothing at all.',
    doZh: '喝一杯热饮、发一句没头没尾的废话',
    doEn: 'Sip something warm & send a silly text',
    avoidZh: '跟自己较劲',
    avoidEn: 'Being harsh on yourself',
  },
  {
    id: 'f02',
    titleZh: '微光签 · 意外小确幸',
    titleEn: 'Soft Glow · Tiny Luck',
    poemZh: '今天可能会在不起眼的角落撞见一件小好事，抬头看看天空吧。',
    poemEn: 'A small stroke of luck is tucked into today—remember to glance up at the sky.',
    doZh: '拍一张今天看到的云或晚霞发给对方',
    doEn: 'Snap a photo of today’s sky to share',
    avoidZh: '把疲惫一个人憋着',
    avoidEn: 'Bottling up tired thoughts',
  },
  {
    id: 'f03',
    titleZh: '安稳签 · 能量回满中',
    titleEn: 'Calm Fortune · Recharging',
    poemZh: '世界偶尔有点吵，好在还有这扇关上门就能听雨的窗台。',
    poemEn: 'The world gets loud sometimes; good thing this quiet windowsill stays lit.',
    doZh: '一起听 10 分钟雨声或颂钵',
    doEn: 'Share 10 minutes of rain or singing bowl',
    avoidZh: '熬夜刷停不下来的信息流',
    avoidEn: 'Doomscrolling past midnight',
  },
  {
    id: 'f04',
    titleZh: '心有灵犀签 · 同频信号',
    titleEn: 'In-Sync Fortune · Same Wavelength',
    poemZh: '当你刚好想起对方的时候，说不定另一边也在悄悄看这扇窗。',
    poemEn: 'Right when you think of them, they might be peeking at this window too.',
    doZh: '来一局 30 秒默契 5 连测',
    doEn: 'Play a 30-second 5-round sync quiz',
    avoidZh: '想念却不好意思开口',
    avoidEn: 'Holding back a warm hello',
  },
  {
    id: 'f05',
    titleZh: '热气腾腾签 · 好好吃饭',
    titleEn: 'Steaming Bowl · Eat Well',
    poemZh: '很多解不开的闷气，其实吃顿热乎乎的饭就能先消掉一半。',
    poemEn: 'Half of life’s heavy moods melt right away after one warm meal.',
    doZh: '点一样今天最想吃的犒劳自己',
    doEn: 'Order the comfort dish you’ve been craving',
    avoidZh: '忙起来忘记喝水吃饭',
    avoidEn: 'Skipping lunch for busywork',
  },
  {
    id: 'f06',
    titleZh: '童心签 · 画点没用的',
    titleEn: 'Playful Fortune · Doodle Freely',
    poemZh: '大人也要允许自己画几笔歪歪扭扭的小涂鸦，好玩比完美重要得多。',
    poemEn: 'Grown-ups deserve crooked little doodles too—joy beats perfection.',
    doZh: '在画板上玩一局你画我猜',
    doEn: 'Play a quick round of Pictionary',
    avoidZh: '每件事都要找“意义”',
    avoidEn: 'Overthinking every tiny moment',
  },
  {
    id: 'f07',
    titleZh: '松弛签 · 允许暂停',
    titleEn: 'Unwind Fortune · Permission to Pause',
    poemZh: '今天哪怕什么大成就也没有，平平安安过完就是很棒的一天。',
    poemEn: 'Even without big milestones, getting through today gently is plenty.',
    doZh: '早点洗个热水澡、给小猫喂条小鱼干',
    doEn: 'Take a warm shower & feed the sill cat',
    avoidZh: '拿别人的进度条吓唬自己',
    avoidEn: 'Comparing timelines with others',
  },
  {
    id: 'f08',
    titleZh: '冬夜签 · 暖灯常亮',
    titleEn: 'Winter Lamp · Always Lit',
    poemZh: '天黑得越早，窗台那盏暖黄小台灯就越显温柔。',
    poemEn: 'The earlier dusk falls, the warmer a small lamp glows by the glass.',
    doZh: '给对方留一张明天早上能看到的窗台纸条',
    doEn: 'Leave a sill note for tomorrow morning',
    avoidZh: '一个人硬扛坏情绪',
    avoidEn: 'Carrying gloom alone',
  },
  {
    id: 'f09',
    titleZh: '轻风签 · 换个视角',
    titleEn: 'Light Breeze · Fresh Angle',
    poemZh: '卡住的时候不如站起来伸个懒腰，走两步灵感就会自己冒出来。',
    poemEn: 'When stuck, stretch your shoulders and take ten steps—clarity follows.',
    doZh: '在窗台下几步不限时的温柔五子棋',
    doEn: 'Make a calm move on the Gomoku board',
    avoidZh: '死磕同一个死胡同',
    avoidEn: 'Staring at the same stuck screen',
  },
  {
    id: 'f10',
    titleZh: '偏爱签 · 被记住的感觉',
    titleEn: 'Cherished Fortune · Remembered',
    poemZh: '被一个人放在心上哪怕只是很小一格，今天都会亮堂不少。',
    poemEn: 'Being kept in one quiet corner of someone’s mind brightens the whole day.',
    doZh: '夸夸对方最近一件让你觉得可爱的小事',
    doEn: 'Compliment one small thing you liked lately',
    avoidZh: '把喜欢藏得太深',
    avoidEn: 'Keeping kind words unspoken',
  },
  {
    id: 'f11',
    titleZh: '慢递签 · 写给未来的小惊喜',
    titleEn: 'Time-Capsule Fortune · Future Hello',
    poemZh: '把此刻一点点微小的心情封进信封，过几天拆开会像拆礼物一样开心。',
    poemEn: 'Seal a small thought from today—opening it later feels like a gift.',
    doZh: '封一封 3 天后拆开的窗台慢递信',
    doEn: 'Seal a 3-day windowsill time capsule',
    avoidZh: '总想着“等以后再说”',
    avoidEn: 'Postponing small joys',
  },
  {
    id: 'f12',
    titleZh: '星光签 · 好运正在路上',
    titleEn: 'Starlight Fortune · Good Things Coming',
    poemZh: '所有认真生活过的小瞬间，都在悄悄替你攒着下一次惊喜。',
    poemEn: 'Every quiet, honest moment you lived is quietly saving up a surprise.',
    doZh: '今晚早睡半小时，做个软乎乎的好梦',
    doEn: 'Turn in 30 minutes early for a soft dream',
    avoidZh: '翻旧账内耗',
    avoidEn: 'Replaying old worries',
  },
];

/** Returns today's calendar key in UTC+8 (e.g. "2026-12-15") without needing Intl timezone polyfills */
export function getTodayKey(nowMs = Date.now()): string {
  const shifted = new Date(nowMs + 8 * 3600 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyFortune(dateKey: string, roomId: string): DailyFortuneCard {
  const seedStr = `${dateKey}:${roomId.toLowerCase()}`;
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const idx = Math.abs(h) % DAILY_FORTUNES.length;
  return DAILY_FORTUNES[idx];
}
