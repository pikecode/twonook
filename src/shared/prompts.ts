import type { PromptPackId } from './protocol';

export interface PromptCard {
  id: string;
  packId: PromptPackId;
  zh: string;
  en: string;
  hintZh: string;
  hintEn: string;
}

export interface PromptPackMeta {
  id: PromptPackId;
  label: { zh: string; en: string };
  tagline: { zh: string; en: string };
  badgeColor: string;
}

export const PROMPT_PACKS: PromptPackMeta[] = [
  {
    id: 'couple',
    label: { zh: '情侣心动', en: 'Couple' },
    tagline: { zh: '日常偏爱、相处小确幸与温柔想象', en: 'Small comforts, quiet fondness & shared dreams' },
    badgeColor: '#C07A58',
  },
  {
    id: 'besties',
    label: { zh: '闺蜜死党', en: 'Besties' },
    tagline: { zh: '默契互损、共同回忆与灵魂比喻', en: 'Inside jokes, shared chaos & honest affection' },
    badgeColor: '#4D6D5E',
  },
  {
    id: 'icebreaker',
    label: { zh: '轻熟破冰', en: 'Icebreaker' },
    tagline: { zh: '恰到好处的轻松好奇，自然拉近距离', en: 'Warm, easy curiosity without any awkwardness' },
    badgeColor: '#B5895A',
  },
  {
    id: 'latenight',
    label: { zh: '深夜深聊', en: 'Late Night' },
    tagline: { zh: '柔和走心的生活切片与小小秘密', en: 'Quiet reflections for slow late-night hours' },
    badgeColor: '#667582',
  },
];

export const PROMPTS: PromptCard[] = [
  // === COUPLE (12) ===
  {
    id: 'c01',
    packId: 'couple',
    zh: '最近一次让你心里悄悄软一下的瞬间，是什么时候？',
    en: 'When was the last tiny moment that quietly softened your heart?',
    hintZh: '哪怕是很小的一句话或小动作',
    hintEn: 'Even a tiny gesture or passing sentence',
  },
  {
    id: 'c02',
    packId: 'couple',
    zh: '如果今天我们突然多出 4 小时完全空闲，你最想一起做什么？',
    en: 'If we suddenly got 4 completely free hours today, how would you spend them together?',
    hintZh: '不用多隆重，舒服就好',
    hintEn: 'Nothing fancy needed — just cozy',
  },
  {
    id: 'c03',
    packId: 'couple',
    zh: '你觉得我们之间最有默契的一件小事是什么？',
    en: 'What is one small thing we are surprisingly in sync about?',
    hintZh: '点菜、作息、或者某个奇怪的习惯',
    hintEn: 'Food orders, weird habits, or timing',
  },
  {
    id: 'c04',
    packId: 'couple',
    zh: '如果把对方比作一种天气或一天里的某个时刻，你会选什么？',
    en: 'If the other person were a kind of weather or time of day, what would they be?',
    hintZh: '比如午后四点的阳光、或者刚停的阵雨',
    hintEn: 'Like 4 PM sunlight or warm rain stopping',
  },
  {
    id: 'c05',
    packId: 'couple',
    zh: '哪一道食物或饮料，会让你一看到就立刻想起对方？',
    en: 'What food or drink immediately reminds you of the other person?',
    hintZh: '写下那个具体味道吧',
    hintEn: 'Name that exact flavor',
  },
  {
    id: 'c06',
    packId: 'couple',
    zh: '累了一整天之后，你最希望对方用什么方式陪着你？',
    en: 'After an exhausting day, how do you most like being comforted by them?',
    hintZh: '安静待着、听你吐槽，还是转移注意力？',
    hintEn: 'Quiet company, listening, or distraction?',
  },
  {
    id: 'c07',
    packId: 'couple',
    zh: '如果以后我们共同拥有一扇真正的窗台，你最想在上面放什么？',
    en: 'If we shared a real windowsill one day, what is the first thing you would put on it?',
    hintZh: '绿植、黑胶、手冲壶，还是猫窝？',
    hintEn: 'A plant, vinyl, kettle, or a cat bed?',
  },
  {
    id: 'c08',
    packId: 'couple',
    zh: '对方身上有一个连 TA 自己可能都没注意到的可爱小习惯，是什么？',
    en: 'What is an endearing tiny habit they have that they might not even notice?',
    hintZh: '说出来会让 TA 偷偷笑的那种',
    hintEn: 'Something that will make them smile',
  },
  {
    id: 'c09',
    packId: 'couple',
    zh: '未来一年里，你最期待和对方一起完成的一件普通小事是什么？',
    en: 'What is one ordinary thing you look forward to doing together in the coming year?',
    hintZh: '逛一次菜市场、看一场海边日落…',
    hintEn: 'A Sunday market, sunset drive, cooking...',
  },
  {
    id: 'c10',
    packId: 'couple',
    zh: '如果现在能把一个瞬间装进玻璃瓶永久保存，你会选哪一段记忆？',
    en: 'If you could bottle one shared memory to keep forever, which would you choose?',
    hintZh: '写下画面感最强的那几秒',
    hintEn: 'Describe those vivid few seconds',
  },
  {
    id: 'c11',
    packId: 'couple',
    zh: '关于我们俩，最像“老夫老妻”的一件事是什么？',
    en: 'What is the most quietly comfortable, settled-in thing about the two of us?',
    hintZh: '比如不说话也不会尴尬',
    hintEn: 'Like comfortable silence or shared routines',
  },
  {
    id: 'c12',
    packId: 'couple',
    zh: '此刻不用客气，想对屏幕另一头的 TA 说一句什么悄悄话？',
    en: 'No overthinking — what quiet little note do you want to pass across the screen right now?',
    hintZh: '短短一句就很有力量',
    hintEn: 'A single warm sentence is plenty',
  },

  // === BESTIES (12) ===
  {
    id: 'b01',
    packId: 'besties',
    zh: '如果我们要一起开一家奇怪的小店，店名和主打商品会是什么？',
    en: 'If we opened a quirky little shop together, what would it be called and sell?',
    hintZh: '越离谱越有画面感越好',
    hintEn: 'The weirder and cozier, the better',
  },
  {
    id: 'b02',
    packId: 'besties',
    zh: '如果对方突然中了 100 万，TA 第一笔最可能冲动消费买什么？',
    en: 'If they suddenly won a small fortune, what is the very first impulsive thing they would buy?',
    hintZh: '考验真了解的时刻到了',
    hintEn: 'Time to prove how well you know them',
  },
  {
    id: 'b03',
    packId: 'besties',
    zh: '你觉得对方最像哪一种动物？为什么？',
    en: 'Which animal has the exact same energy as the other person, and why?',
    hintZh: '水豚、布偶猫、还是熬夜猫头鹰？',
    hintEn: 'Capybara, sleepy cat, or midnight owl?',
  },
  {
    id: 'b04',
    packId: 'besties',
    zh: '哪件我们一起经历过的糗事或爆笑瞬间，现在想起来还是会笑出声？',
    en: 'What chaotic or hilarious moment we shared still makes you laugh out loud?',
    hintZh: '黑历史预警（温柔版）',
    hintEn: 'Certified core memory',
  },
  {
    id: 'b05',
    packId: 'besties',
    zh: '如果世界末日只能组队逃生，我们俩分别负责什么岗位？',
    en: 'In a cozy apocalypse survival duo, what role would each of us actually play?',
    hintZh: '谁当军师、谁找零食、谁负责气氛组？',
    hintEn: 'Planner, snack finder, or morale officer?',
  },
  {
    id: 'b06',
    packId: 'besties',
    zh: '你最欣赏对方哪一点，但平时不太好意思正经夸出口？',
    en: 'What do you genuinely admire about them that you rarely say out loud?',
    hintZh: '趁着翻牌光明正大夸一次',
    hintEn: 'A safe excuse for an honest compliment',
  },
  {
    id: 'b07',
    packId: 'besties',
    zh: '如果我们去同一家奶茶店/咖啡馆，你猜对方今天会点什么？',
    en: 'If we walked into a café right now, what do you guess they would order?',
    hintZh: '冰度、甜度也可以顺便猜一下',
    hintEn: 'Bonus points for iced vs. hot',
  },
  {
    id: 'b08',
    packId: 'besties',
    zh: '对方发来一句“在吗我有事说”，你第一秒脑补的是什么画风？',
    en: 'When they text "hey quick thing", what kind of chaos do you immediately expect?',
    hintZh: '吃瓜、吐槽、还是买了新东西求夸？',
    hintEn: 'Gossip, rant, or an impulse buy?',
  },
  {
    id: 'b09',
    packId: 'besties',
    zh: '如果我们一起去没有信号的乡下住一个周末，最先崩溃的是哪件事？',
    en: 'If we spent a zero-signal weekend in a cabin, what would test our patience first?',
    hintZh: '虫子、没咖啡，还是睡前聊到三点？',
    hintEn: 'Bugs, no coffee, or talking until 3 AM?',
  },
  {
    id: 'b10',
    packId: 'besties',
    zh: '用三个词形容我们俩凑在一起时的精神状态：',
    en: 'Describe our shared braincell energy in three words:',
    hintZh: '精准总结一下',
    hintEn: 'Be brutally accurate',
  },
  {
    id: 'b11',
    packId: 'besties',
    zh: '哪首歌、哪部剧或哪句梗，几乎等于我们俩的“暗号”？',
    en: 'What song, show, or inside phrase basically works as our secret password?',
    hintZh: '一提起来就懂的那种',
    hintEn: 'The instant-recognition reference',
  },
  {
    id: 'b12',
    packId: 'besties',
    zh: '如果我们 60 岁还住得很近，周末下午会一起干嘛？',
    en: 'If we still live nearby at age 60, what does our Sunday afternoon look like?',
    hintZh: '晒太阳、喝茶吐槽、还是组团旅游？',
    hintEn: 'Tea on the porch, gossip, or road trips?',
  },

  // === ICEBREAKER (12) ===
  {
    id: 'i01',
    packId: 'icebreaker',
    zh: '如果明天可以瞬间拥有一项不太实用但很酷的小技能，你想要什么？',
    en: 'If you could wake up tomorrow with one slightly useless but cool skill, what would it be?',
    hintZh: '比如听懂猫说话、或者瞬间做拉花',
    hintEn: 'Like speaking cat or instant latte art',
  },
  {
    id: 'i02',
    packId: 'icebreaker',
    zh: '一个完美的休息日下午，对你来说一定要包含什么元素？',
    en: 'What is one non-negotiable ingredient of your ideal lazy afternoon?',
    hintZh: '阳光、好咖啡、白噪音、还是完全不看手机？',
    hintEn: 'Good coffee, rain, a book, or phone off?',
  },
  {
    id: 'i03',
    packId: 'icebreaker',
    zh: '最近有没有哪件很小、但让你开心了好一会儿的事情？',
    en: 'What is a tiny recent thing that made your day unexpectedly better?',
    hintZh: '路边的小花、正好赶上的绿灯都算',
    hintEn: 'A green light, a good pastry, a stray cat',
  },
  {
    id: 'i04',
    packId: 'icebreaker',
    zh: '你更偏爱“山野清晨”还是“城市雨夜”？说说你的画面。',
    en: 'Are you more "quiet mountain morning" or "rainy city night"? Paint the scene.',
    hintZh: '听起来像哪种电影镜头？',
    hintEn: 'What does it look and sound like?',
  },
  {
    id: 'i05',
    packId: 'icebreaker',
    zh: '如果有人第一次认识你，通常最容易误会你哪一点？',
    en: 'What do people most often misread about you when they first meet you?',
    hintZh: '比如看起来高冷其实很话痨',
    hintEn: 'Like seeming quiet when you are actually chaotic',
  },
  {
    id: 'i06',
    packId: 'icebreaker',
    zh: '哪一种气味会让你瞬间感到安心？（比如雨后泥土、旧书、烘焙香）',
    en: 'Which scent instantly makes you feel calm and grounded?',
    hintZh: '雨后草木、刚晒好的被子、还是烤面包？',
    hintEn: 'Petrichor, warm bread, fresh laundry, cedar...',
  },
  {
    id: 'i07',
    packId: 'icebreaker',
    zh: '如果你可以任意选一座城市短暂旅居一个月，你会去哪儿？',
    en: 'If you could live slowly in any city for one month, where would you go?',
    hintZh: '不赶景点，只是像本地人一样生活',
    hintEn: 'No sightseeing rush — just slow daily life',
  },
  {
    id: 'i08',
    packId: 'icebreaker',
    zh: '在吃东西这件事上，你有一个什么奇怪但坚持的小癖好？',
    en: 'What is a mildly weird food preference or habit you stand by?',
    hintZh: '比如先吃最喜欢的还是留到最后？',
    hintEn: 'Saving the best bite for last, or something weirder?',
  },
  {
    id: 'i09',
    packId: 'icebreaker',
    zh: '如果此刻递给你一张电影票，你更想看治愈日常、悬疑烧脑还是老片重映？',
    en: 'If someone handed you a movie ticket tonight, what mood are you picking?',
    hintZh: '也可以直接推荐一部你爱的片子',
    hintEn: 'Feel free to name a favorite film too',
  },
  {
    id: 'i10',
    packId: 'icebreaker',
    zh: '你觉得什么样的聊天会让你觉得“哇，跟这个人待着真舒服”？',
    en: 'What kind of conversation makes you think, "I feel really at ease with this person"?',
    hintZh: '接得住梗、或者安静也不尴尬？',
    hintEn: 'Easy laughter, curiosity, or zero pressure?',
  },
  {
    id: 'i11',
    packId: 'icebreaker',
    zh: '最近循环播放最多的一首歌、播客或声音是什么？',
    en: 'What song, podcast, or ambient sound have you had on repeat lately?',
    hintZh: '互相安利一下耳朵里的收藏',
    hintEn: 'Share what has been in your headphones',
  },
  {
    id: 'i12',
    packId: 'icebreaker',
    zh: '此时此刻，给今天的心情打一个温度（0°C 到 38°C）并附一句天气预报：',
    en: 'Give your mood right now a temperature and a one-line weather forecast:',
    hintZh: '例如：24°C，多云转微风，适合喝热拿铁',
    hintEn: 'e.g., 22°C, gentle breeze, good tea weather',
  },

  // === LATE NIGHT (12) ===
  {
    id: 'l01',
    packId: 'latenight',
    zh: '最近有没有一件你一直在悄悄扛着、但其实可以放轻一点的事？',
    en: 'Is there something you have been quietly carrying lately that deserves a softer grip?',
    hintZh: '写下来放在窗台上歇一会',
    hintEn: 'Set it down on the windowsill for a moment',
  },
  {
    id: 'l02',
    packId: 'latenight',
    zh: '如果可以给三年前的自己发一条不超过 20 字的短信，你会写什么？',
    en: 'If you could text yourself from three years ago in one short sentence, what would it say?',
    hintZh: '温柔一点，那时候的你也很努力',
    hintEn: 'Be gentle — you were trying your best',
  },
  {
    id: 'l03',
    packId: 'latenight',
    zh: '你心里关于“家”或“安全感”的画面，通常会亮着什么颜色的灯？',
    en: 'When you picture true safety or home, what does the light in that room look like?',
    hintZh: '可以是声音、气味、或者一盏灯',
    hintEn: 'A lamp, a window, a sound, or a scent',
  },
  {
    id: 'l04',
    packId: 'latenight',
    zh: '长大以后，你觉得自己最难得还保留着的一份天真是什么？',
    en: 'What small piece of childlike wonder are you glad you never outgrew?',
    hintZh: '看到晚霞会停下、或者仍然相信某些小事',
    hintEn: 'Stopping for sunsets, tiny rituals, curiosity',
  },
  {
    id: 'l05',
    packId: 'latenight',
    zh: '什么时候你会突然觉得“啊，活在当下其实挺好的”？',
    en: 'What kind of ordinary moment makes you think, "Actually, being alive right now feels good"?',
    hintZh: '越日常越动人',
    hintEn: 'Usually the quietest, simplest ones',
  },
  {
    id: 'l06',
    packId: 'latenight',
    zh: '你平时难过或电量耗尽的时候，怎么给自己悄悄充电？',
    en: 'When your social battery hits 0%, what is your quietest way of recharging?',
    hintZh: '躲进被窝、散步、还是听一场雨？',
    hintEn: 'Long walk, warm shower, rain sounds, silence?',
  },
  {
    id: 'l07',
    packId: 'latenight',
    zh: '今年你学会的、或者正在练习放下的一个执念是什么？',
    en: 'What is one expectation you are gently learning to let go of this year?',
    hintZh: '不用完美主义，慢慢来就好',
    hintEn: 'No rush, no perfection needed',
  },
  {
    id: 'l08',
    packId: 'latenight',
    zh: '如果今晚可以做一个绝对清醒、可控的美梦，你想在梦里去哪里？',
    en: 'If you could pick tonight’s dream like a book off a shelf, where would it take you?',
    hintZh: '海边木屋、星空列车，还是旧日街角？',
    hintEn: 'A seaside cottage, starlight train, or old street?',
  },
  {
    id: 'l09',
    packId: 'latenight',
    zh: '你觉得“好的陪伴”最核心的一个特质是什么？',
    en: 'What do you think is the quiet heart of truly good company?',
    hintZh: '哪怕隔着距离也能感受到的那种',
    hintEn: 'Even across distance or silence',
  },
  {
    id: 'l10',
    packId: 'latenight',
    zh: '今天有没有一件值得表扬自己的小事？哪怕只是按时吃饭或撑过了难熬的一小时。',
    en: 'What is one tiny thing you can thank yourself for today — even just making it through?',
    hintZh: '再小的努力都算数',
    hintEn: 'Small wins count just as much',
  },
  {
    id: 'l11',
    packId: 'latenight',
    zh: '你人生中曾经收到过一句让你记了很久的温柔的话是什么？',
    en: 'What is one gentle sentence someone once told you that stayed with you for years?',
    hintZh: '来自朋友、家人，或陌生人都可以',
    hintEn: 'From a friend, family member, or stranger',
  },
  {
    id: 'l12',
    packId: 'latenight',
    zh: '如果把今天折成一架纸飞机飞出窗外，你想在机翼上写哪四个字？',
    en: 'If you folded today into a paper plane and flew it out the window, what words would be on its wing?',
    hintZh: '写完就让这一天安心落幕吧',
    hintEn: 'Let the day land softly',
  },
];

export function getPromptById(id: string): PromptCard | undefined {
  return PROMPTS.find((p) => p.id === id);
}

export function getPromptsByPack(packId: PromptPackId): PromptCard[] {
  return PROMPTS.filter((p) => p.packId === packId);
}
