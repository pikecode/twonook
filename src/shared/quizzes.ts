import type { FestiveThemeId, Lang, RelationshipVibe } from './protocol';
import { inSeason, seasonFor } from './season';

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
    id: 'icebreaker_quiz',
    emoji: '👋',
    titleZh: '初见破冰 5 连测',
    titleEn: 'First-Meet 5-Round Icebreaker',
    subtitleZh: '社交电量、聊天节奏与理想周末，30 秒不尬聊快速合拍',
    subtitleEn: 'Social battery, chat pace & ideal weekend — zero-awkward 30s sync',
    badgeZh: '破冰推荐',
    badgeEn: 'Icebreaker',
    questions: [
      {
        id: 'ibq1',
        zh: '刚认识新朋友时，你的真实社交电量通常属于哪一型？',
        en: 'With someone new, what is your real social battery type?',
        options: [
          { id: 'a', zh: '慢热型：先熟一点再话痨', en: 'Slow warm-up, then super chatty' },
          { id: 'b', zh: '遇强则强：对方聊得来我立刻接梗', en: 'Mirror energy — I match great vibes fast' },
          { id: 'c', zh: '安静同频：不说话也能舒服待一块', en: 'Calm presence — comfy even in silence' },
        ],
      },
      {
        id: 'ibq2',
        zh: '平时发微信聊天，你更习惯哪种节奏？',
        en: 'What is your natural texting rhythm?',
        options: [
          { id: 'a', zh: '看到就秒回，喜欢一来一回实时聊', en: 'Quick back-and-forth live banter' },
          { id: 'b', zh: '留言板式：忙完一大段认真回复', en: 'Thoughtful replies when free' },
          { id: 'c', zh: '随缘派：突然想起好玩的事就甩一条', en: 'Random sparks & memes anytime' },
        ],
      },
      {
        id: 'ibq3',
        zh: '周六难得一整天完全自由，你最想怎么给灵魂充电？',
        en: 'A completely free Saturday — how do you recharge?',
        options: [
          { id: 'a', zh: '宅家睡到自然醒 + 追剧/打游戏/听歌', en: 'Sleep in, cozy home, music or games' },
          { id: 'b', zh: '找家舒服的咖啡馆或去公园漫无目的散步', en: 'Sunny cafe or aimless park stroll' },
          { id: 'c', zh: '探店吃顿好的、看展或约着出去运动流汗', en: 'Food hunt, exhibit, or an active outing' },
        ],
      },
      {
        id: 'ibq4',
        zh: '如果第一次约见面/线上一起玩，哪种方式最让你放松？',
        en: 'For a first hangout or online session, what feels easiest?',
        options: [
          { id: 'a', zh: '边吃顿轻松的饭或喝杯咖啡边随便聊', en: 'Easy coffee or casual meal chat' },
          { id: 'b', zh: '一起玩点小游戏/看场电影，有共同话题不尬', en: 'Play a mini-game or watch something together' },
          { id: 'c', zh: '一起去散步/压马路/逛书店，并肩走最自在', en: 'Walk side by side — park, bookstore, or street' },
        ],
      },
      {
        id: 'ibq5',
        zh: '认识新朋友时，哪种瞬间最容易让你对对方加分？',
        en: 'What moment makes you instantly warm up to someone new?',
        options: [
          { id: 'a', zh: '能听懂我的冷笑话、顺手接住奇怪脑洞', en: 'Catches my dry humor & weird tangents' },
          { id: 'b', zh: '说话真诚温和、不端着也没有压迫感', en: 'Genuine, warm, zero pretension' },
          { id: 'c', zh: '愿意分享自己真正热爱的小众爱好或歌单', en: 'Lights up sharing a favorite song or hobby' },
        ],
      },
    ],
  },
  {
    id: 'newyear_quiz',
    emoji: '🎇',
    titleZh: '新年默契 5 连测',
    titleEn: 'New Year in Five',
    subtitleZh: '零点、第一顿早饭、第一次出门，看看你们会怎么选',
    subtitleEn: 'From midnight to breakfast, see where you agree.',
    badgeZh: '元旦限定',
    badgeEn: 'New Year',
    questions: [
      {
        id: 'nyq1', zh: '跨年的最后十秒，你最想听到什么？', en: 'What would you love to hear as the year turns?',
        options: [
          { id: 'a', zh: '大家一起倒数', en: 'A crowd counting down' },
          { id: 'b', zh: '窗外的烟花声', en: 'Fireworks outside' },
          { id: 'c', zh: '对方的一句新年快乐', en: 'A happy New Year from you' },
          { id: 'd', zh: '被子里的呼吸声', en: 'Quiet breathing under the covers' },
        ],
      },
      {
        id: 'nyq2', zh: '新年第一顿早饭，你选哪一份？', en: 'Pick a first breakfast of the year.',
        options: [
          { id: 'a', zh: '热汤面', en: 'Noodle soup' },
          { id: 'b', zh: '豆浆和油条', en: 'Soy milk and fried dough' },
          { id: 'c', zh: '烤面包和咖啡', en: 'Toast and coffee' },
          { id: 'd', zh: '睡到午饭再说', en: 'Sleep until lunch' },
        ],
      },
      {
        id: 'nyq3', zh: '如果能一起出门，新年第一站去哪儿？', en: 'Where would we go on our first outing?',
        options: [
          { id: 'a', zh: '海边看日出', en: 'Sunrise by the sea' },
          { id: 'b', zh: '逛热闹的菜市场', en: 'A busy market' },
          { id: 'c', zh: '找一家旧书店', en: 'A used bookstore' },
          { id: 'd', zh: '沿熟悉的小路散步', en: 'A familiar path' },
        ],
      },
      {
        id: 'nyq4', zh: '想把哪一样东西留给一年后的我们？', en: 'What would you save for us to find next year?',
        options: [
          { id: 'a', zh: '一张没摆好的合照', en: 'A candid photo' },
          { id: 'b', zh: '一段笑声', en: 'A recording of us laughing' },
          { id: 'c', zh: '一封手写信', en: 'A handwritten letter' },
          { id: 'd', zh: '一幅一起画的画', en: 'A shared sketch' },
        ],
      },
      {
        id: 'nyq5', zh: '给新的一年挑一个关键词吧。', en: 'Choose one word for the new year.',
        options: [
          { id: 'a', zh: '松弛', en: 'Ease' },
          { id: 'b', zh: '勇气', en: 'Courage' },
          { id: 'c', zh: '好奇', en: 'Curiosity' },
          { id: 'd', zh: '陪伴', en: 'Togetherness' },
        ],
      },
    ],
  },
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
  {
    id: 'foodie_quiz',
    emoji: '🍲',
    titleZh: '吃货灵魂 5 连测',
    titleEn: 'Foodie Soul 5-Round',
    subtitleZh: '火锅锅底、奶茶甜度与甜咸之争，干饭默契一眼看穿',
    subtitleEn: 'Hotpot broths, boba sweetness & snack debates',
    badgeZh: '新上架',
    badgeEn: 'New',
    questions: [
      {
        id: 'fq1',
        zh: '两个人去吃火锅，你第一秒会点的锅底是？',
        en: 'Going for hotpot together — first broth you pick?',
        options: [
          { id: 'a', zh: '红油牛油辣锅，越辣越过瘾', en: 'Fiery spicy Mala broth' },
          { id: 'b', zh: '浓郁番茄锅或菌汤锅，先喝两碗汤', en: 'Rich tomato or mushroom broth' },
          { id: 'c', zh: '果断鸳鸯锅，两边都能兼顾', en: 'Split Yin-Yang pot for both' },
        ],
      },
      {
        id: 'fq2',
        zh: '点奶茶时，你的固定灵魂甜度是？',
        en: 'Your ride-or-die bubble tea sweetness level?',
        options: [
          { id: 'a', zh: '三分糖 / 微糖刚刚好', en: '30% light sweet — just right' },
          { id: 'b', zh: '五分 / 七分糖，喝奶茶就要快乐', en: '50%–70% sweet for pure joy' },
          { id: 'c', zh: '无糖纯茶派，拒绝甜腻', en: '0% unsweetened tea purist' },
        ],
      },
      {
        id: 'fq3',
        zh: '盘子里剩最后一口最爱的食物，你会怎么处理？',
        en: 'One last bite of the best dish left on the plate — you:',
        options: [
          { id: 'a', zh: '自然地夹给对方吃', en: 'Happily put it on their plate' },
          { id: 'b', zh: '一人一半，用筷子精准平分', en: 'Split it right down the middle' },
          { id: 'c', zh: '石头剪刀布，赢的人炫掉！', en: 'Rock-paper-scissors for it!' },
        ],
      },
      {
        id: 'fq4',
        zh: '下雨天不想出门点外卖，你最想炫哪一口？',
        en: 'Rainy day delivery craving — instant pick?',
        options: [
          { id: 'a', zh: '热腾腾的米线 / 螺蛳粉 / 砂锅粥', en: 'Steaming noodles or claypot soup' },
          { id: 'b', zh: '香脆炸鸡汉堡配冰饮', en: 'Crispy fried chicken & cold soda' },
          { id: 'c', zh: '重口麻辣烫 / 冒菜自选一满碗', en: 'Spicy loaded Malatang bowl' },
        ],
      },
      {
        id: 'fq5',
        zh: '早餐如果只能留一样陪你过完这周，你选？',
        en: 'Keep only one breakfast for the whole week:',
        options: [
          { id: 'a', zh: '豆浆油条 / 现包热肉包', en: 'Warm soy milk & savory buns' },
          { id: 'b', zh: '现磨拿铁配烤可颂 / 三明治', en: 'Fresh latte & warm croissant' },
          { id: 'c', zh: '睡到中午，直接吃顿丰盛早午餐', en: 'Sleep in straight to brunch' },
        ],
      },
    ],
  },
  {
    id: 'travel_quiz',
    emoji: '🧳',
    titleZh: '旅行搭子 5 连测',
    titleEn: 'Travel Buddy 5-Round',
    subtitleZh: '特种兵还是睡到自然醒？测测一起出门会不会吵架',
    subtitleEn: 'Strict itinerary or slow wandering? Test your trip vibe',
    badgeZh: '新上架',
    badgeEn: 'New',
    questions: [
      {
        id: 'tq1',
        zh: '两个人出门旅行，你的真实节奏更像哪一种？',
        en: 'Your honest travel pace on a trip together?',
        options: [
          { id: 'a', zh: '做好细致攻略，想把精华都逛到', en: 'Well-planned list of highlights' },
          { id: 'b', zh: '只定 1–2 个大点，其余随缘乱逛', en: '1–2 anchors, wander the rest' },
          { id: 'c', zh: '酒店躺平吃美食，绝不早起赶路', en: 'Sleep in, eat well, zero rushing' },
        ],
      },
      {
        id: 'tq2',
        zh: '坐高铁或飞机时，你私心最喜欢哪个座位？',
        en: 'Train or flight seat you secretly hope for?',
        options: [
          { id: 'a', zh: '靠窗！看云看风景还能靠着睡', en: 'Window seat for views & naps' },
          { id: 'b', zh: '靠过道，随时起身拉伸去洗手间', en: 'Aisle seat for easy legroom' },
          { id: 'c', zh: '坐哪都行，只要挨着你就好了', en: 'Anywhere next to you works' },
        ],
      },
      {
        id: 'tq3',
        zh: '去一座陌生城市，你最先想打卡什么地方？',
        en: 'First stop in a brand-new city?',
        options: [
          { id: 'a', zh: '当地人排队的小吃街 / 菜市场', en: 'Local street food & morning market' },
          { id: 'b', zh: '看日落的海边 / 山顶或江边步道', en: 'Scenic riverwalk, hill, or sunset beach' },
          { id: 'c', zh: '宝藏独立书店、美术馆或特色咖啡馆', en: 'Indie bookshops, galleries & cafes' },
        ],
      },
      {
        id: 'tq4',
        zh: '旅途中突然下起一场没预料的大雨，你会？',
        en: 'Surprise downpour ruins the outdoor plan — you:',
        options: [
          { id: 'a', zh: '找家暖和咖啡馆坐着听雨聊天', en: 'Duck into a cozy cafe and chat' },
          { id: 'b', zh: '买把透明伞照样撑伞漫步拍大片', en: 'Grab clear umbrellas & roam anyway' },
          { id: 'c', zh: '回酒店点一堆当地小吃窝着看电影', en: 'Head back with snacks & a movie' },
        ],
      },
      {
        id: 'tq5',
        zh: '旅行结束回家前，你最爱买什么留作纪念？',
        en: 'Favorite souvenir to bring home from a trip?',
        options: [
          { id: 'a', zh: '冰箱贴 / 明信片 / 小印章', en: 'Fridge magnets, postcards & stamps' },
          { id: 'b', zh: '当地特色零食特产带回来继续吃', en: 'Local snacks to keep tasting at home' },
          { id: 'c', zh: '手机里拍满两人的搞笑抓拍就够了', en: 'A camera roll full of candid photos' },
        ],
      },
    ],
  },
  {
    id: 'vibe_quiz',
    emoji: '🎧',
    titleZh: '审美同频 5 连测',
    titleEn: 'Taste & Vibe 5-Round',
    subtitleZh: '电影、季节、房间灯光与听歌习惯，看看审美有多像',
    subtitleEn: 'Movies, seasons, lighting & playlists — check your aesthetic',
    questions: [
      {
        id: 'vq1',
        zh: '挑一部电影晚上窝着看，你最容易点开哪种？',
        en: 'Cozy movie night — which genre wins?',
        options: [
          { id: 'a', zh: '治愈慢节奏生活片 / 动漫', en: 'Warm slice-of-life or Ghibli anime' },
          { id: 'b', zh: '高能反转悬疑 / 烧脑科幻', en: 'Plot-twist thriller or sci-fi' },
          { id: 'c', zh: '轻松下饭喜剧，笑完就忘掉烦恼', en: 'Feel-good comedy to laugh it off' },
        ],
      },
      {
        id: 'vq2',
        zh: '一年四季里，你私心最偏爱哪个季节？',
        en: 'Which season secretly holds your heart?',
        options: [
          { id: 'a', zh: '微风温柔、不冷不热的春秋天', en: 'Crisp, breezy spring or autumn' },
          { id: 'b', zh: '能穿厚毛衣吃热锅的冬天', en: 'Cozy sweater & hotpot winter' },
          { id: 'c', zh: '有冰西瓜、晚风和海边的夏天', en: 'Long summer evenings & iced treats' },
        ],
      },
      {
        id: 'vq3',
        zh: '晚上待在自己房间，你更喜欢开哪种灯？',
        en: 'Evening room lighting you feel best in?',
        options: [
          { id: 'a', zh: '只开一盏暖黄小台灯或氛围灯', en: 'Just one warm amber bedside lamp' },
          { id: 'b', zh: '主灯全开亮堂堂的才踏实', en: 'Bright overhead light — crisp & clear' },
          { id: 'c', zh: '看电影就全关灯，沉浸感拉满', en: 'Lights off, full cinema glow' },
        ],
      },
      {
        id: 'vq4',
        zh: '单曲循环一首超喜欢的歌时，你通常属于？',
        en: 'When you fall in love with a new song, you:',
        options: [
          { id: 'a', zh: '连听三天直到把前奏刻进 DNA', en: 'Loop it for 3 days straight' },
          { id: 'b', zh: '舍不得听腻，留着好心情慢慢听', en: 'Save it carefully so it stays fresh' },
          { id: 'c', zh: '第一时间分享给想一起听的人', en: 'Send it straight to my favorite person' },
        ],
      },
      {
        id: 'vq5',
        zh: '如果拥有一间只属于自己的小店，你想开什么？',
        en: 'If you ran a tiny dream shop, what would it be?',
        options: [
          { id: 'a', zh: '白天咖啡、晚上微醺的安静小馆', en: 'Quiet coffee-by-day, wine-by-night nook' },
          { id: 'b', zh: '摆满猫、黑胶和旧书的街角书店', en: 'Corner bookshop with vinyl & cats' },
          { id: 'c', zh: '每天只卖 20 份现烤面包的小甜品屋', en: 'Tiny bakery selling 20 fresh loaves a day' },
        ],
      },
    ],
  },
  {
    id: 'weird_quiz',
    emoji: '🛸',
    titleZh: '奇奇怪怪脑洞 5 连测',
    titleEn: 'Wild What-If 5-Round',
    subtitleZh: '超能力、时间机器与猫咪语言，5 道脑洞看谁更离谱',
    subtitleEn: 'Superpowers, time travel & talking to cats',
    questions: [
      {
        id: 'wq1',
        zh: '只能挑一项“生活小超能力”，你毫不犹豫选？',
        en: 'Pick one tiny everyday superpower:',
        options: [
          { id: 'a', zh: '每天只需睡 2 小时就精神百倍', en: 'Feel 100% rested on 2 hours of sleep' },
          { id: 'b', zh: '能听懂所有猫猫狗狗在说什么', en: 'Understand every cat and dog' },
          { id: 'c', zh: '打个响指就能瞬移到任何想去的地方', en: 'Snap fingers to teleport anywhere' },
        ],
      },
      {
        id: 'wq2',
        zh: '如果时间机器只能坐一次，你会调到什么时候？',
        en: 'One-time time machine ticket — where to?',
        options: [
          { id: 'a', zh: '回到无忧无虑的童年暑假午后', en: 'A carefree childhood summer afternoon' },
          { id: 'b', zh: '去 10 年后偷看一眼那时候的我们', en: 'Peek 10 years into our future' },
          { id: 'c', zh: '哪都不去，把现在过好就挺妙', en: 'Stay right here — today is good' },
        ],
      },
      {
        id: 'wq3',
        zh: '突然接到通知：全人类明天放假 7 天且全员免单，你先干嘛？',
        en: 'Surprise: 7-day global paid holiday starting tomorrow!',
        options: [
          { id: 'a', zh: '拉上你先去把愿望清单里最贵的吃了', en: 'Drag you to our dream feast first' },
          { id: 'b', zh: '关掉所有闹钟先昏睡 18 个小时', en: 'Kill all alarms & sleep 18 hours' },
          { id: 'c', zh: '立刻打包出发去一个没去过的海岛', en: 'Pack right now for a sunny island' },
        ],
      },
      {
        id: 'wq4',
        zh: '如果明天醒来我们俩互换了身体 24 小时，你最怕对方？',
        en: 'We swap bodies for 24 hours — your biggest worry?',
        options: [
          { id: 'a', zh: '顶着我的脸在朋友圈发离谱自拍', en: 'Posting chaotic selfies as me' },
          { id: 'b', zh: '把我的工作/学习群消息乱回复一通', en: 'Replying wildly in my work chats' },
          { id: 'c', zh: '不怕！顺便帮我把最烦的活干完吧', en: 'No fear — go handle my chores please!' },
        ],
      },
      {
        id: 'wq5',
        zh: '外星人邀请你带 1 样地球小东西做代表，你塞进包里的是？',
        en: 'Aliens ask for 1 Earth item as a souvenir — you bring:',
        options: [
          { id: 'a', zh: '一包螺蛳粉或辣条，震撼宇宙味蕾', en: 'Spicy noodles to shock alien taste buds' },
          { id: 'b', zh: '一卷装着人类最美落日的胶片/歌单', en: 'A playlist & sunset photos of Earth' },
          { id: 'c', zh: '一只爱呼噜的小橘猫，直接萌化外星人', en: 'A purring orange cat to win them over' },
        ],
      },
    ],
  },
  {
    id: 'family_sync',
    emoji: '🏡',
    titleZh: '亲子默契 5 连测',
    titleEn: 'Parent & Kid 5-Round Sync',
    subtitleZh: '不用写作业也不用加班的下午、周末放风与秘密暗号，30 秒零说教默契测',
    subtitleEn: 'Free afternoon dreams, weekend outings & cozy signals — 30s playful sync',
    badgeZh: '亲子推荐',
    badgeEn: 'Parent & Kid',
    questions: [
      {
        id: 'fmq1',
        zh: '如果今天突然多出一个“不用写作业、也不用加班”的魔法下午，先干嘛？',
        en: 'If a magic free afternoon appeared (no homework, no work), what comes first?',
        options: [
          { id: 'a', zh: '直奔游乐场 / 公园撒欢放风', en: 'Head straight to a park or rides' },
          { id: 'b', zh: '在家窝沙发看动画/电影 + 吃零食', en: 'Cozy couch movie marathon + snacks' },
          { id: 'c', zh: '一起挑家好吃的小店探店吃大餐', en: 'Hunt down a yummy treat together' },
        ],
      },
      {
        id: 'fmq2',
        zh: '当心里有点闷、不太想讲大道理时，最希望对方用什么方式陪着？',
        en: 'When feeling low without wanting a lecture, what helps most?',
        options: [
          { id: 'a', zh: '静静待在旁边，递杯热饮或点个抱抱', en: 'Sit nearby with a warm drink or hug' },
          { id: 'b', zh: '拉我去画一幅画或下一盘五子棋散心', en: 'Play a quick sketch or Gomoku game' },
          { id: 'c', zh: '认真听我说完，站在我这边一起吐槽', en: 'Just listen and be on my team' },
        ],
      },
      {
        id: 'fmq3',
        zh: '给咱俩的窗台小猫选一份今晚的秘密加餐，你选哪一个？',
        en: 'Pick tonight’s secret treat for our windowsill cat:',
        options: [
          { id: 'a', zh: '脆脆烤小鱼干 · 经典最爱', en: 'Crunchy toasted fish treats' },
          { id: 'b', zh: '温温的羊奶小布丁 · 软乎乎', en: 'Warm creamy milk pudding' },
          { id: 'c', zh: '草莓味猫草小饼干 · 奇奇怪怪', en: 'Berry catnip cookies — fun & quirky' },
        ],
      },
      {
        id: 'fmq4',
        zh: '平时各忙各的，每天 15 分钟在角落里最喜欢哪种小互动？',
        en: 'During a quick 15-minute daily check-in here, which moment feels best?',
        options: [
          { id: 'a', zh: '轮流你画我猜，看谁画得最搞笑', en: 'Taking turns guessing funny doodles' },
          { id: 'b', zh: '在窗台留一只小纸船，写件今天的小事', en: 'Leaving a paper boat note about the day' },
          { id: 'c', zh: '一起看场流星/下雪，敲几声五声风铃', en: 'Watching meteors/snow & chiming notes' },
        ],
      },
      {
        id: 'fmq5',
        zh: '下一件最想一起完成的小冒险，你投哪一票？',
        en: 'Vote for the next tiny adventure we should do together:',
        options: [
          { id: 'a', zh: '一起做一道没试过的神秘料理/甜点', en: 'Cook a brand-new mystery snack together' },
          { id: 'b', zh: '挑个晴天去逛逛没去过的新地方', en: 'Explore a brand-new spot on a sunny day' },
          { id: 'c', zh: '把最近的小开心都画下来存进纪念墙', en: 'Draw our recent happy moments for Memory' },
        ],
      },
    ],
  },
  {
    id: 'everyday_habits',
    emoji: '🏠',
    titleZh: '老熟人生活细节 5 连测',
    titleEn: 'Everyday Quirks 5-Round',
    subtitleZh: '电量红线、快递拖延、桌面秩序，看看在一起久了有多懂彼此的小习惯',
    subtitleEn: 'Battery panic, parcel timing & desk habits — how well do you know each other’s daily quirks?',
    badgeZh: '老熟人推荐',
    badgeEn: 'Long-term',
    questions: [
      {
        id: 'eh1',
        zh: '手机电量掉到多少，你才会真正开始找充电器？',
        en: 'At what battery percentage do you actually reach for a charger?',
        options: [
          { id: 'a', zh: '低于 50% 就开始有点坐立不安', en: 'Below 50% — I like staying topped up' },
          { id: 'b', zh: '掉到 20% 变红才慢悠悠插上', en: 'Right around 20% red warning' },
          { id: 'c', zh: '不到 5% 绝不动身，极限生存派', en: 'Under 5% — living on the edge' },
        ],
      },
      {
        id: 'eh2',
        zh: '快递到了楼下驿站，你一般多久才会去取？',
        en: 'When a package arrives downstairs, how soon do you pick it up?',
        options: [
          { id: 'a', zh: '收到短信立刻下楼，一分钟都不想等', en: 'Immediately — can’t wait a minute' },
          { id: 'b', zh: '等晚上出门散步或买饭顺路带回来', en: 'Grab it on the way back from errands' },
          { id: 'c', zh: '攒够两三个一起拎，能少跑一趟是一趟', en: 'Batch 2–3 parcels into one trip' },
        ],
      },
      {
        id: 'eh3',
        zh: '出门前突然发现多出 10 分钟空闲，你通常会干嘛？',
        en: 'With an unexpected 10 spare minutes before heading out, what do you do?',
        options: [
          { id: 'a', zh: '瘫沙发/床边刷手机，卡着最后 1 分钟冲出门', en: 'Scroll on the couch until the final minute' },
          { id: 'b', zh: '提前出门慢慢走，讨厌一路赶时间', en: 'Leave early and stroll without rushing' },
          { id: 'c', zh: '顺手收拾桌面、检查钥匙耳机有没有带齐', en: 'Tidy up & double-check keys and earbuds' },
        ],
      },
      {
        id: 'eh4',
        zh: '晚上刷到一个超好笑的短视频，你的第一反应是？',
        en: 'When you see a hilarious video late at night, what is your first move?',
        options: [
          { id: 'a', zh: '立刻转发给对方，管他睡没睡醒来再看', en: 'Forward it immediately for them to see later' },
          { id: 'b', zh: '先收藏起来，等明天见面或聊天再一起看', en: 'Save it to watch together next time' },
          { id: 'c', zh: '自己默默笑完三遍就划走了', en: 'Laugh quietly three times and keep scrolling' },
        ],
      },
      {
        id: 'eh5',
        zh: '你平时书桌/床头柜最真实的状态是？',
        en: 'What does your desk or nightstand honestly look like most days?',
        options: [
          { id: 'a', zh: '整齐清爽，用完东西习惯归回原位', en: 'Neat and tidy — everything back in its spot' },
          { id: 'b', zh: '乱中有序，别人看着乱但我闭眼都能摸到', en: 'Organized chaos — looks messy, I know every inch' },
          { id: 'c', zh: '平时随手堆，每隔几天突然来一场大扫除', en: 'Piles up slowly, then one sudden deep clean' },
        ],
      },
    ],
  },
  {
    id: 'repair_rhythm',
    emoji: '🌤️',
    titleZh: '情绪与和好节奏 5 连测',
    titleEn: 'Moods & Making Up 5-Round',
    subtitleZh: '低落时怎么陪、意见不合怎么破冰，把彼此最舒服的相处说明书对一对',
    subtitleEn: 'How to comfort, cool down & reconnect — compare your gentle care manuals',
    badgeZh: '默契升温',
    badgeEn: 'Deep Sync',
    questions: [
      {
        id: 'rr1',
        zh: '心情突然有点低落但说不清原因时，最希望对方怎么陪？',
        en: 'When feeling inexplicably low, what kind of company helps most?',
        options: [
          { id: 'a', zh: '不用追问原因，安静待在旁边听会儿雨或抱抱', en: 'Quiet presence or a hug, no interrogation' },
          { id: 'b', zh: '带我去吃点好吃的、聊点轻松搞笑的转移注意力', en: 'Comfort food or goofy chat to lift the mood' },
          { id: 'c', zh: '认真听我碎碎念，帮我把乱糟糟的思绪理顺', en: 'Listen closely and help untangle my thoughts' },
        ],
      },
      {
        id: 'rr2',
        zh: '两个人意见不一致有点僵住时，哪种方式最容易让你软下来？',
        en: 'When you hit a small disagreement, what softens the tension fastest?',
        options: [
          { id: 'a', zh: '各自先冷静十几分钟，情绪降下来再好好聊', en: 'A short 15-minute breather, then a calm talk' },
          { id: 'b', zh: '丢一个搞怪表情包/小涂鸦先递个台阶', en: 'A goofy doodle or playful peace offering first' },
          { id: 'c', zh: '直球说“我不是生你气，只是刚才有点委屈”', en: 'Honest gentle words: “I’m not mad, just hurt”' },
        ],
      },
      {
        id: 'rr3',
        zh: '累到完全不想说话的晚上，对方做什么最让你松口气？',
        en: 'On a night too exhausting to talk, what brings instant relief?',
        options: [
          { id: 'a', zh: '发一句“不用回消息，去洗个热水澡早点睡”', en: '“No need to reply — warm shower and rest early”' },
          { id: 'b', zh: '留一段 10 秒轻声语音或点一下窗台小猫', en: 'A short soft voice note or a gentle sill tap' },
          { id: 'c', zh: '开着雨声白噪音各自放空，知道彼此都在就行', en: 'Shared rain sounds in calm silence together' },
        ],
      },
      {
        id: 'rr4',
        zh: '如果对方不小心忘了你之前随口提过的一件小事，你真实的反应是？',
        en: 'If they accidentally forget a tiny thing you mentioned in passing:',
        options: [
          { id: 'a', zh: '完全不介意，我自己也经常忘东忘西', en: 'Totally fine — I forget small things too' },
          { id: 'b', zh: '心里会轻轻失落一秒，但会笑着再提醒一次', en: 'Tiny pinch of sadness, then a gentle reminder' },
          { id: 'c', zh: '会拿这件事打趣调侃对方“罚你请杯奶茶”', en: 'Playfully tease them into owing me a treat' },
        ],
      },
      {
        id: 'rr5',
        zh: '哪一种细微举动最容易让你觉得“被稳稳接住了”？',
        en: 'Which tiny gesture makes you feel most deeply understood?',
        options: [
          { id: 'a', zh: '记住我随口说过的口味、忌口或小习惯', en: 'Remembering my small tastes and habits' },
          { id: 'b', zh: '在我纠结犹豫时站在我这边说“按你舒服的来”', en: 'Backing me up with “do what feels right to you”' },
          { id: 'c', zh: '哪怕各自很忙，也会抽空留下一句报平安的小纸条', en: 'A quick check-in note even on the busiest days' },
        ],
      },
    ],
  },
  {
    id: 'future_plans',
    emoji: '🗺️',
    titleZh: '未来小约定 5 连测',
    titleEn: 'Little Future Plans 5-Round',
    subtitleZh: '完整周末、慢生活画面与下一件小事，悄悄对一对彼此心里向往的日子',
    subtitleEn: 'Unrushed weekends, slow-living dreams & what to unlock together next',
    badgeZh: '长情陪伴',
    badgeEn: 'Together',
    questions: [
      {
        id: 'fp1',
        zh: '如果接下来能腾出一个完全不被打扰的周末，最想一起怎么过？',
        en: 'If a completely uninterrupted weekend opened up, how should we spend it?',
        options: [
          { id: 'a', zh: '找个海边或山里小住两天，只看日落和发呆', en: 'A slow two-day escape by the sea or hills' },
          { id: 'b', zh: '睡到自然醒，去菜市场买菜在家做一顿大餐', en: 'Sleep in, visit a market & cook a big meal' },
          { id: 'c', zh: '在城市里漫无目的 Citywalk，钻进咖啡店和旧书店', en: 'Unplanned city stroll, cafes & old bookshops' },
        ],
      },
      {
        id: 'fp2',
        zh: '几年后回看我们一起度过的时光，你最想留住哪类记录？',
        en: 'Years from now, which keepsake would mean the most to look back on?',
        options: [
          { id: 'a', zh: '当时随手拍的“此刻窗外”光线与日常碎碎念', en: 'Ordinary window skies and tiny daily notes' },
          { id: 'b', zh: '一起画的歪歪扭扭涂鸦和互相吐槽的盲答卡', en: 'Goofy shared doodles and funny blind-prompt cards' },
          { id: 'c', zh: '提前写给未来的几封慢递信，拆开看当时的心情', en: 'Slow time-capsule letters opened years later' },
        ],
      },
      {
        id: 'fp3',
        zh: '如果以后一起照顾一个小生命或一盆植物，你更想选？',
        en: 'If we cared for a living companion together one day, which would you pick?',
        options: [
          { id: 'a', zh: '一只爱打呼噜、晒太阳的软乎乎小猫', en: 'A purring, sun-napping cozy cat' },
          { id: 'b', zh: '一只出门就摇尾巴的热情小狗', en: 'A cheerful tail-wagging pup for walks' },
          { id: 'c', zh: '一整个晒满阳光的阳台绿植与香草角', en: 'A sunlit balcony full of lush plants & herbs' },
        ],
      },
      {
        id: 'fp4',
        zh: '想到“理想中的慢生活傍晚”，你脑海里第一个画面是？',
        en: 'When you picture an ideal slow evening, what appears first?',
        options: [
          { id: 'a', zh: '窗外下着小雨，屋里亮着暖台灯各看各的书', en: 'Soft rain outside, warm lamp inside, reading nearby' },
          { id: 'b', zh: '晚风吹着窗帘，一起窝沙发看一部老电影', en: 'Evening breeze and an old movie on the couch' },
          { id: 'c', zh: '刚吃完晚饭下楼散步，顺路买两支甜筒', en: 'An after-dinner neighborhood walk with ice cream' },
        ],
      },
      {
        id: 'fp5',
        zh: '接下来最想先和对方一起解锁的小事清单是？',
        en: 'Which bucket-list moment do you want to unlock together first?',
        options: [
          { id: 'a', zh: '挑个晴天一起看一次完整的日出或晚霞', en: 'Watch a full sunrise or sunset with zero rush' },
          { id: 'b', zh: '一起去吃一顿念叨了很久的宝藏小馆子', en: 'Finally try that cozy food spot we kept mentioning' },
          { id: 'c', zh: '一起安安静静完成一件各自拖了很久的小目标', en: 'Quietly cheer each other through a long-delayed goal' },
        ],
      },
    ],
  },
];

export const RANDOM_QUIZ_PACK_ID = 'random_mix';

export function isQuizPackEligibleForVibe(packId: string, vibe?: RelationshipVibe): boolean {
  if (packId === 'icebreaker_quiz') return !vibe || vibe === 'icebreaker';
  if (packId === 'family_sync') return !vibe || vibe === 'family';
  return true;
}

export function availableQuizPacks(season: FestiveThemeId) {
  return QUIZ_PACKS.filter((pack) => inSeason(pack.id, season));
}

export function eligibleQuizPacksForVibe(season: FestiveThemeId, vibe?: RelationshipVibe): QuizPack[] {
  const inSeasonPacks = availableQuizPacks(season);
  const filtered = inSeasonPacks.filter((pack) => isQuizPackEligibleForVibe(pack.id, vibe));
  return filtered.length > 0 ? filtered : inSeasonPacks;
}

export function availableQuizQuestions(season: FestiveThemeId, vibe?: RelationshipVibe): QuizQuestion[] {
  return eligibleQuizPacksForVibe(season, vibe).flatMap((p) => p.questions);
}

export function getQuizQuestionById(qId: string): QuizQuestion | undefined {
  for (const pack of QUIZ_PACKS) {
    const found = pack.questions.find((q) => q.id === qId);
    if (found) return found;
  }
  return undefined;
}

/**
 * Picks `count` random questions prioritizing:
 * 1) Unseen questions matching the room's relationship vibe (excluding misplaced icebreaker/family packs),
 * 2) Once all eligible questions are explored, cooled-down questions (excluding `recentIds` from the latest rounds)
 *    so back-to-back rounds never repeat the same questions!
 */
export function pickRandomUnseenQuizQuestionIds(
  seenIds: string[],
  count = 5,
  season = seasonFor().season,
  vibe?: RelationshipVibe,
  recentIds: string[] = []
): string[] {
  const all = availableQuizQuestions(season, vibe);
  const seenSet = new Set(seenIds);
  const recentSet = new Set(recentIds);
  const unseen = all.filter((q) => !seenSet.has(q.id));
  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const chosen: QuizQuestion[] = [];
  const chosenIds = new Set<string>();
  const pushUnique = (list: QuizQuestion[]) => {
    for (const q of shuffle(list)) {
      if (chosen.length >= count) break;
      if (chosenIds.has(q.id)) continue;
      chosenIds.add(q.id);
      chosen.push(q);
    }
  };
  // 1. Always prefer genuinely unseen questions first
  pushUnique(unseen);
  // 2. If all explored, avoid repeating questions from the most recent rounds
  if (chosen.length < count) {
    pushUnique(all.filter((q) => !chosenIds.has(q.id) && !recentSet.has(q.id)));
  }
  // 3. Final safety fallback if pool itself is smaller than count
  if (chosen.length < count) {
    pushUnique(all.filter((q) => !chosenIds.has(q.id)));
  }
  return chosen.map((q) => q.id);
}

export function getQuizPackById(id: string): QuizPack | undefined {
  return QUIZ_PACKS.find((q) => q.id === id);
}

/**
 * Resolves either a fixed themed pack OR a dynamically drawn `random_mix` 5-round quiz!
 */
export function resolveQuizPack(
  quizId: string,
  customQuestionIds?: string[]
): QuizPack | undefined {
  if (quizId === RANDOM_QUIZ_PACK_ID) {
    const questions = (customQuestionIds ?? [])
      .map((id) => getQuizQuestionById(id))
      .filter((q): q is QuizQuestion => Boolean(q));
    if (questions.length === 0) return undefined;
    return {
      id: RANDOM_QUIZ_PACK_ID,
      emoji: '🎲',
      titleZh: '随机盲抽 5 连测',
      titleEn: 'Fresh Random 5-Round',
      subtitleZh: '从未答过的题池里现抽 5 道全新默契题',
      subtitleEn: '5 fresh unseen questions drawn just for you',
      questions,
    };
  }
  return getQuizPackById(quizId);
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
