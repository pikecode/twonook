import type { Lang } from './protocol';

export interface QuizQuestion {
  id: string;
  zh: string;
  en: string;
  options: { id: string; zh: string; en: string }[];
}

export interface QuizPack {
  id: string;
  emoji: string;
  titleZh: string;
  titleEn: string;
  subtitleZh: string;
  subtitleEn: string;
  badgeZh?: string;
  badgeEn?: string;
  questions: QuizQuestion[];
}

export const QUIZ_PACKS: QuizPack[] = [
  {
    id: 'christmas_quiz',
    emoji: '🎄',
    titleZh: '圣诞默契 5 连测',
    titleEn: 'Christmas 5-Round Sync',
    subtitleZh: '冬夜礼物、热饮与圣诞计划，30 秒看咱俩多合拍',
    subtitleEn: 'Holiday gifts, winter drinks & festive plans in 30s',
    badgeZh: '节日限定',
    badgeEn: 'Holiday',
    questions: [
      {
        id: 'cq1',
        zh: '圣诞夜如果能瞬移，你最想拉着对方去哪？',
        en: 'If we could teleport on Christmas Eve, where to?',
        options: [
          { id: 'a', zh: '窝在暖气房看老电影吃火锅', en: 'Cozy hotpot & movie indoors' },
          { id: 'b', zh: '去下雪的街头逛圣诞集市', en: 'Snowy street Christmas market' },
          { id: 'c', zh: '开车去海边/山顶看冬夜星空', en: 'Midnight drive under winter stars' },
        ],
      },
      {
        id: 'cq2',
        zh: '收到哪种圣诞礼物，会让你立刻嘴角上扬？',
        en: 'Which Christmas gift would make you grin instantly?',
        options: [
          { id: 'a', zh: '暖乎乎能天天用的（围巾/杯子）', en: 'Something cozy I use every day' },
          { id: 'b', zh: '手写长信或亲手做的小手作', en: 'Handwritten letter or DIY craft' },
          { id: 'c', zh: '藏了小心思的神秘盲盒惊喜', en: 'A playful mystery surprise box' },
        ],
      },
      {
        id: 'cq3',
        zh: '圣诞树下配一杯冬夜热饮，你秒选哪杯？',
        en: 'Pick one winter drink under the Christmas tree:',
        options: [
          { id: 'a', zh: '棉花糖热可可', en: 'Hot cocoa with marshmallows' },
          { id: 'b', zh: '热红酒 / 肉桂苹果茶', en: 'Mulled wine / spiced apple tea' },
          { id: 'c', zh: '太妃榛果热拿铁', en: 'Toffee hazelnut latte' },
        ],
      },
      {
        id: 'cq4',
        zh: '如果圣诞老人能帮你实现一个小懒人愿望，选哪个？',
        en: 'Santa grants one small cozy wish — which one?',
        options: [
          { id: 'a', zh: '明天自然醒且不用上班/上课', en: 'Sleep in tomorrow with zero chores' },
          { id: 'b', zh: '今年冬天狂吃火锅奶茶都不胖', en: 'Eat all winter comfort food guilt-free' },
          { id: 'c', zh: '马上开启一场说走就走的短途旅行', en: 'An instant spontaneous weekend trip' },
        ],
      },
      {
        id: 'cq5',
        zh: '年底跨年倒数那一刻，你更偏向怎么过？',
        en: 'How would you rather spend New Year’s countdown?',
        options: [
          { id: 'a', zh: '安安静静两个人喝杯小酒聊天', en: 'Quiet drinks & deep talk for two' },
          { id: 'b', zh: '去人海里一起看一场烟花', en: 'Watch fireworks together in the crowd' },
          { id: 'c', zh: '早早钻进被窝，互道晚安迎接新年', en: 'Tucked in early with a warm goodnight' },
        ],
      },
    ],
  },
  {
    id: 'lifestyle_quiz',
    emoji: '🌙',
    titleZh: '深夜灵魂 5 连测',
    titleEn: 'Late-Night Soul 5-Round',
    subtitleZh: '宵夜、电量焦虑与周末打开方式，一测一个准',
    subtitleEn: 'Midnight snacks, battery anxiety & weekend vibes',
    badgeZh: '最热门',
    badgeEn: 'Popular',
    questions: [
      {
        id: 'lq1',
        zh: '凌晨一点突然饿了，你的灵魂宵夜是？',
        en: 'It’s 1 AM and you’re hungry — instant pick?',
        options: [
          { id: 'a', zh: '加蛋加火腿的滚烫泡面', en: 'Piping hot ramen with egg' },
          { id: 'b', zh: '热辣烧烤 / 炸鸡配冰可乐', en: 'BBQ skewers / fried chicken' },
          { id: 'c', zh: '忍一忍喝口水睡觉，明天吃顿好的', en: 'Drink water & feast tomorrow' },
        ],
      },
      {
        id: 'lq2',
        zh: '手机电量掉到多少，你会开始隐隐焦虑？',
        en: 'At what phone battery % does anxiety kick in?',
        options: [
          { id: 'a', zh: '低于 50% 就想找充电线', en: 'Below 50% — need a charger' },
          { id: 'b', zh: '20% 变红才开始慌', en: 'Only when it hits red 20%' },
          { id: 'c', zh: '5% 还能淡定回完最后一条消息', en: 'Calm even at 5% battery' },
        ],
      },
      {
        id: 'lq3',
        zh: '完美的周六下午，你最想怎么“浪费”？',
        en: 'How would you lovingly waste a perfect Saturday?',
        options: [
          { id: 'a', zh: '拉上窗帘窝在沙发刷剧打盹', en: 'Curtains drawn, sofa nap & show' },
          { id: 'b', zh: '找家安静咖啡馆各干各的偶尔聊天', en: 'Quiet café, parallel company' },
          { id: 'c', zh: '漫无目的压马路、逛小店吃甜品', en: 'Aimless city walk & desserts' },
        ],
      },
      {
        id: 'lq4',
        zh: '心情有点闷的时候，你更希望对方怎么陪你？',
        en: 'When you feel down, how should they be there?',
        options: [
          { id: 'a', zh: '啥也不用说，安安静静待在旁边就好', en: 'Quiet company, no advice needed' },
          { id: 'b', zh: '陪我吐槽完，再拉我去吃顿好吃的', en: 'Listen to me vent, then grab food' },
          { id: 'c', zh: '讲个烂梗逗我笑，迅速转移注意力', en: 'Send silly jokes to distract me' },
        ],
      },
      {
        id: 'lq5',
        zh: '两个人出门短途旅行，你是哪种派系？',
        en: 'On a weekend trip together, which type are you?',
        options: [
          { id: 'a', zh: '细节控攻略党，路线餐厅提前排好', en: 'Spreadsheet planner with backup spots' },
          { id: 'b', zh: '随缘散步派，走到哪算哪不赶时间', en: 'Go-with-the-flow wanderer' },
          { id: 'c', zh: '干饭优先派，行程全按美食地图走', en: 'Food-first itinerary only' },
        ],
      },
    ],
  },
  {
    id: 'heart_quiz',
    emoji: '💌',
    titleZh: '心动偏爱 5 连测',
    titleEn: 'Warm Affection 5-Round',
    subtitleZh: '那些藏在日常里的小偏爱，30 秒悄悄对答案',
    subtitleEn: 'Tiny everyday preferences, revealed together',
    questions: [
      {
        id: 'hq1',
        zh: '哪种小细节最容易让你瞬间心动？',
        en: 'Which small gesture melts you fastest?',
        options: [
          { id: 'a', zh: '记住我随口提过的小喜好', en: 'Remembering tiny things I mentioned' },
          { id: 'b', zh: '看到好看的晚霞/好玩的事第一秒发我', en: 'Sharing random skies & moments first' },
          { id: 'c', zh: '我累的时候默默帮我兜底安排好', en: 'Quietly taking care of things when I’m tired' },
        ],
      },
      {
        id: 'hq2',
        zh: '你平时表达“想你了”的方式更像哪一种？',
        en: 'How do you usually say “I miss you”?',
        options: [
          { id: 'a', zh: '直球型：直接发“想你啦”', en: 'Direct: just say “I miss you”' },
          { id: 'b', zh: '借口型：发搞笑表情包/废话开启聊天', en: 'Indirect: send memes & random chatter' },
          { id: 'c', zh: '行动型：直接问“晚上吃什么/出来见面”', en: 'Action: “Wanna grab dinner tonight?”' },
        ],
      },
      {
        id: 'hq3',
        zh: '如果一起看电影，你最爱挑哪种片子？',
        en: 'Movie night together — what’s your pick?',
        options: [
          { id: 'a', zh: '轻松下饭的喜剧 / 动画片', en: 'Feel-good comedy or animation' },
          { id: 'b', zh: '烧脑悬疑，边看边猜凶手', en: 'Mystery thriller to guess together' },
          { id: 'c', zh: '温柔文艺片，看完还能聊很久', en: 'Warm indie drama to talk about after' },
        ],
      },
      {
        id: 'hq4',
        zh: '下雨天如果两人在同一座城市，最想干嘛？',
        en: 'Rainy day in the same city — ideal plan?',
        options: [
          { id: 'a', zh: '躲在屋里听雨声喝热茶发呆', en: 'Stay in with hot tea & rain sounds' },
          { id: 'b', zh: '撑一把伞去吃热气腾腾的汤面/火锅', en: 'Share an umbrella for hot soup' },
          { id: 'c', zh: '逛美术馆、书店或看场午后电影', en: 'Bookstore, gallery, or matinee movie' },
        ],
      },
      {
        id: 'hq5',
        zh: '你们之间最有安全感的相处状态是？',
        en: 'What feels safest between the two of us?',
        options: [
          { id: 'a', zh: '不说话待在一起也完全不尴尬', en: 'Comfortable silence with zero awkwardness' },
          { id: 'b', zh: '什么奇怪废话都能放心接住', en: 'Every weird random thought gets caught' },
          { id: 'c', zh: '各自忙碌完，知道总有人留着一盏灯', en: 'Busy days, yet a light always stays on' },
        ],
      },
    ],
  },
  {
    id: 'bestie_quiz',
    emoji: '☕',
    titleZh: '搭子/闺蜜爆笑 5 连测',
    titleEn: 'Bestie & Buddy 5-Round',
    subtitleZh: '奶茶甜度、暴富第一件事与社恐电量，看看咱俩像不像',
    subtitleEn: 'Boba orders, lottery dreams & social battery checks',
    questions: [
      {
        id: 'bq1',
        zh: '点奶茶的灵魂标准，你属于哪一派？',
        en: 'Your non-negotiable boba / milk tea order?',
        options: [
          { id: 'a', zh: '三分糖 / 微糖少冰，清爽党', en: 'Less sweet & light ice' },
          { id: 'b', zh: '半糖正常冰 + 疯狂加小料', en: 'Half sweet + loaded toppings' },
          { id: 'c', zh: '不喝奶茶，给我来杯冰美式/拿铁', en: 'Skip boba — iced coffee only' },
        ],
      },
      {
        id: 'bq2',
        zh: '突然天降一笔小横财（够玩半年），第一件事干嘛？',
        en: 'Surprise windfall hits your account — first move?',
        options: [
          { id: 'a', zh: '先请对方吃一顿平时舍不得的大餐', en: 'Treat you to a dream feast first' },
          { id: 'b', zh: '立刻订机票去看海/看雪', en: 'Book flights to the sea or snow' },
          { id: 'c', zh: '悄悄存起来吃利息，当快乐底气', en: 'Quietly stash it for peace of mind' },
        ],
      },
      {
        id: 'bq3',
        zh: '工作/学习摸鱼时，你最常干的“秘密小事”是？',
        en: 'Your favorite secret break during work/study?',
        options: [
          { id: 'a', zh: '刷短视频/小红书一看就停不下来', en: 'Scrolling short clips endlessly' },
          { id: 'b', zh: '找搭子发微信吐槽顺便看外卖', en: 'Texting buddies & browsing lunch' },
          { id: 'c', zh: '放空发呆或去茶水间溜达一圈', en: 'Staring blankly or snack-room walk' },
        ],
      },
      {
        id: 'bq4',
        zh: '多人聚会待满 2 小时后，你的社交电量通常是？',
        en: '2 hours into a group party — your social battery?',
        options: [
          { id: 'a', zh: '已经亮红灯，只想溜回家躺平', en: 'Flashing red — ready to sneak home' },
          { id: 'b', zh: '只要有熟人在旁边就能续命', en: 'Fine as long as my favorite person is there' },
          { id: 'c', zh: '越夜越精神，还能再战下一场', en: 'Just warming up for round two!' },
        ],
      },
      {
        id: 'bq5',
        zh: '如果明天一起逃离地球 48 小时，选哪个避难所？',
        en: 'Escape Earth together for 48h — pick our hideout:',
        options: [
          { id: 'a', zh: '有壁炉和猫的森林小木屋', en: 'Forest cabin with fireplace & a cat' },
          { id: 'b', zh: '面朝大海发呆的阳光露台', en: 'Sunny terrace facing the ocean' },
          { id: 'c', zh: '吃不完地道小吃的夜市老街', en: 'Bustling night-market street of snacks' },
        ],
      },
    ],
  },
];

export function getQuizPackById(id: string): QuizPack | undefined {
  return QUIZ_PACKS.find((q) => q.id === id);
}

export function getQuizVerdict(
  lang: Lang,
  matchCount: number,
  total: number
): { title: string; subtitle: string; badge: string } {
  if (matchCount >= total) {
    return {
      badge: `${matchCount}/${total}`,
      title: lang === 'zh' ? '满分灵魂双胞胎' : 'Soul Twins',
      subtitle:
        lang === 'zh'
          ? '5 题全中！你们俩的脑电波简直共用同一个频道'
          : '5 out of 5! Your wavelengths are literally synced.',
    };
  }
  if (matchCount >= 4) {
    return {
      badge: `${matchCount}/${total}`,
      title: lang === 'zh' ? '超高频默契拍档' : 'Deeply In Sync',
      subtitle:
        lang === 'zh'
          ? '大部分小念头都不谋而合，留 1 点点小不同刚好更有趣'
          : 'Almost telepathic — with just enough contrast to stay fun.',
    };
  }
  if (matchCount >= 3) {
    return {
      badge: `${matchCount}/${total}`,
      title: lang === 'zh' ? '刚刚好的同频搭子' : 'Easygoing Match',
      subtitle:
        lang === 'zh'
          ? '核心审美很合拍，又有各自的小脾气，聊天永远有话题'
          : 'Aligned where it counts, delightfully different elsewhere.',
    };
  }
  if (matchCount >= 2) {
    return {
      badge: `${matchCount}/${total}`,
      title: lang === 'zh' ? '温柔互补型组合' : 'Cozy Complements',
      subtitle:
        lang === 'zh'
          ? '你们像咖啡配牛奶，不一样的地方正好拼成完整的一块'
          : 'Like coffee and milk — your differences fit right together.',
    };
  }
  return {
    badge: `${matchCount}/${total}`,
    title: lang === 'zh' ? '反差萌宝藏搭子' : 'Delightful Opposites',
    subtitle:
      lang === 'zh'
        ? '每一题都能互相带去新鲜视角，难怪在一起绝不无聊'
        : 'Fresh perspectives every round — never a dull moment together.',
  };
}
