/**
 * Classic Arthur Aron "36 Questions to Fall in Love" (爱人问答 36 问),
 * faithfully structured into 3 progressive sets of 12 questions (bilingual ZH/EN).
 * Lazy-loaded inside Love36Panel so it adds 0 bytes to the initial bundle.
 */

export interface Love36Question {
  id: number; // 1..36
  stage: 1 | 2 | 3;
  zh: string;
  en: string;
}

export const LOVE36_STAGE_META: Record<
  1 | 2 | 3,
  {
    titleZh: string;
    titleEn: string;
    descZh: string;
    descEn: string;
    unlockHintZh: string;
    unlockHintEn: string;
    finishToastZh: string;
    finishToastEn: string;
  }
> = {
  1: {
    titleZh: '第一阶 · 轻松走近（1–12 题）',
    titleEn: 'Stage I · Gentle Curiosity (1–12)',
    descZh: '从有趣想象和生活习惯出发，温柔打开彼此的世界',
    descEn: 'Playful imagination and daily habits to ease into each other’s world',
    unlockHintZh: '初遇即可开启',
    unlockHintEn: 'Open from Day 1',
    finishToastZh: '✨ 第一阶 12 题全部走完！你们已经轻轻推开了彼此的心门',
    finishToastEn: '✨ Stage I complete! You’ve gently opened the door to each other’s world',
  },
  2: {
    titleZh: '第二阶 · 坦诚敞开（13–24 题）',
    titleEn: 'Stage II · Honest Warmth (13–24)',
    descZh: '聊聊记忆、珍视的人与真实感受，开始真正看见彼此',
    descEn: 'Memories, gratitude, and real feelings — beginning to truly see one another',
    unlockHintZh: '相伴满 7 天，或答完第一阶 12 题解锁',
    unlockHintEn: 'Unlocks at 7 days together or after completing Stage I',
    finishToastZh: '💛 第二阶 24 题达成！每一次坦诚都在把彼此点得更亮',
    finishToastEn: '💛 Stage II complete! Every honest answer brings you closer',
  },
  3: {
    titleZh: '第三阶 · 深层联结（25–36 题）',
    titleEn: 'Stage III · Deep Connection (25–36)',
    descZh: '把脆弱、偏爱与真心托付给对方，完成完整的 36 问星光旅程',
    descEn: 'Vulnerability, fondness, and deep trust to complete all 36 questions',
    unlockHintZh: '相伴满 30 天，或答完第二阶 24 题解锁',
    unlockHintEn: 'Unlocks at 30 days together or after completing Stage II',
    finishToastZh: '🌟 36 问星光旅程圆满达成！可生成专属《我们的 36 问纪念卡》',
    finishToastEn: '🌟 All 36 Questions complete! Export your keepsake card anytime',
  },
};

export const LOVE36_QUESTIONS: Love36Question[] = [
  // Stage 1 (1-12)
  {
    id: 1,
    stage: 1,
    zh: '如果可以在全世界任选一个人共进晚餐，你会选谁？',
    en: 'Given the choice of anyone in the world, whom would you want as a dinner guest?',
  },
  {
    id: 2,
    stage: 1,
    zh: '你想成名吗？如果会，你希望以哪种方式被大家记住？',
    en: 'Would you like to be famous? In what way?',
  },
  {
    id: 3,
    stage: 1,
    zh: '打重要电话之前，你会在心里先彩排要说的话吗？为什么？',
    en: 'Before making a telephone call, do you ever rehearse what you are going to say? Why?',
  },
  {
    id: 4,
    stage: 1,
    zh: '对你来说，“完美的一天”会是什么样子的？',
    en: 'What would constitute a “perfect” day for you?',
  },
  {
    id: 5,
    stage: 1,
    zh: '你上一次一个人哼歌是什么时候？上一次唱给别人听又是什么时候？',
    en: 'When did you last sing to yourself? To someone else?',
  },
  {
    id: 6,
    stage: 1,
    zh: '如果你能活到 90 岁，并且能在后 60 年保持 30 岁的头脑或身体，你选哪一个？',
    en: 'If you were able to live to 90 and retain either the mind or body of a 30-year-old for the last 60 years, which would you want?',
  },
  {
    id: 7,
    stage: 1,
    zh: '关于自己老去的样子或人生收尾的方式，你内心有没有过某种安静的想象？',
    en: 'Do you have a quiet hunch about how you’ll grow old or spend your later years?',
  },
  {
    id: 8,
    stage: 1,
    zh: '说出 3 个你觉得我们俩身上很像的共同点。',
    en: 'Name three things you and the other person appear to have in common.',
  },
  {
    id: 9,
    stage: 1,
    zh: '回看至今为止的人生，哪一件事让你打心底里最感激？',
    en: 'For what in your life do you feel most grateful?',
  },
  {
    id: 10,
    stage: 1,
    zh: '如果能改变成长过程中的一件事，你最想改变什么？',
    en: 'If you could change anything about the way you were raised, what would it be?',
  },
  {
    id: 11,
    stage: 1,
    zh: '用几句话，向对方讲讲你至今为止的人生小传吧。',
    en: 'Take a few sentences to share the story of your life so far as warmly as you can.',
  },
  {
    id: 12,
    stage: 1,
    zh: '如果明早醒来你能多拥有一种天赋或品质，你最希望是什么？',
    en: 'If you could wake up tomorrow having gained any one quality or ability, what would it be?',
  },

  // Stage 2 (13-24)
  {
    id: 13,
    stage: 2,
    zh: '如果一颗水晶球能告诉你关于自己、人生或未来的一个真相，你最想知道什么？',
    en: 'If a crystal ball could tell you the truth about yourself, your life, or the future, what would you want to know?',
  },
  {
    id: 14,
    stage: 2,
    zh: '有没有一件事你梦想了很久？为什么还没去实现它？',
    en: 'Is there something that you’ve dreamed of doing for a long time? Why haven’t you done it?',
  },
  {
    id: 15,
    stage: 2,
    zh: '到目前为止，你人生中最让你有成就感的一件事是什么？',
    en: 'What is the greatest accomplishment of your life so far?',
  },
  {
    id: 16,
    stage: 2,
    zh: '在一段珍贵的关系或友谊里，你最看重的是什么？',
    en: 'What do you value most in a close friendship or relationship?',
  },
  {
    id: 17,
    stage: 2,
    zh: '你脑海里最珍贵、舍不得忘掉的一段回忆是什么？',
    en: 'What is your most treasured memory?',
  },
  {
    id: 18,
    stage: 2,
    zh: '有没有一段曾让你很难过、但如今已经走出来的记忆？',
    en: 'What is a difficult memory you’ve lived through and gently grown past?',
  },
  {
    id: 19,
    stage: 2,
    zh: '如果你知道接下来一年特别珍贵，你会立刻改变现在的哪种生活方式？',
    en: 'If you knew the coming year was especially precious, would you change anything about how you live now?',
  },
  {
    id: 20,
    stage: 2,
    zh: '“深厚的陪伴与信任”对你来说意味着什么？',
    en: 'What does true friendship and companionship mean to you?',
  },
  {
    id: 21,
    stage: 2,
    zh: '爱与被爱在你的人生里扮演着怎样的角色？',
    en: 'What roles do love and affection play in your life?',
  },
  {
    id: 22,
    stage: 2,
    zh: '认真写下你觉得对方身上最迷人、最让你欣赏的 3 个特质。',
    en: 'Share three positive qualities you genuinely admire in the other person.',
  },
  {
    id: 23,
    stage: 2,
    zh: '你的原生家庭氛围温暖紧密吗？你觉得自己的童年快乐吗？',
    en: 'How close and warm is your family? Do you feel your childhood was happier than most?',
  },
  {
    id: 24,
    stage: 2,
    zh: '你和妈妈（或最亲近的家人）之间是怎样的相处感觉？',
    en: 'How do you feel about your relationship with your mother or closest family member?',
  },

  // Stage 3 (25-36)
  {
    id: 25,
    stage: 3,
    zh: '用「我们」开头写 3 句此刻真实成立的话（比如“我们现在都在这扇窗边…”）。',
    en: 'Make three true “we” statements right now (e.g. “We are both sitting by this window…”).',
  },
  {
    id: 26,
    stage: 3,
    zh: '请补全这句话：「我多希望有那么一个人，我可以和 TA 一起分享……」',
    en: 'Complete this sentence: “I wish I had someone with whom I could share…”',
  },
  {
    id: 27,
    stage: 3,
    zh: '如果我们要成为彼此非常亲密的人，有什么关于你的事是对方一定要知道的？',
    en: 'If we are to become truly close, what is something important the other person should know about you?',
  },
  {
    id: 28,
    stage: 3,
    zh: '坦诚告诉对方，你最喜欢 TA 身上的哪一点（说一句平时可能不好意思直说的话）。',
    en: 'Tell the other person something you genuinely like about them — be extra honest.',
  },
  {
    id: 29,
    stage: 3,
    zh: '分享一件你人生里很糗、但现在想起来可以笑着讲给对方听的瞬间。',
    en: 'Share an embarrassing moment in your life that you can smile about now.',
  },
  {
    id: 30,
    stage: 3,
    zh: '你上一次在别人面前流泪是什么时候？上一次一个人偷偷哭又是什么时候？',
    en: 'When did you last cry in front of another person? By yourself?',
  },
  {
    id: 31,
    stage: 3,
    zh: '告诉对方一件你已经开始悄悄喜欢上 TA 的小细节。',
    en: 'Tell the other person one small detail about them that you’ve already grown fond of.',
  },
  {
    id: 32,
    stage: 3,
    zh: '对你来说，有什么事情是非常严肃、绝对不希望被拿来开玩笑的？',
    en: 'What, if anything, is too serious to be joked about?',
  },
  {
    id: 33,
    stage: 3,
    zh: '如果今晚之前你必须把一件一直没说出口的心里话讲出来，你最怕没告诉谁、什么话？',
    en: 'What is one unspoken thing you would most regret not having told someone?',
  },
  {
    id: 34,
    stage: 3,
    zh: '假设家里起火，亲人和宠物都已平安，你最后只能冲回去拿 1 样物品，你会拿什么？',
    en: 'After saving loved ones and pets from a fire, what single item would you run back to save, and why?',
  },
  {
    id: 35,
    stage: 3,
    zh: '在你生命里最重要的人当中，哪一位让你最想好好珍惜、多陪陪 TA？为什么？',
    en: 'Among the people closest to you, who do you most want to cherish and spend more time with, and why?',
  },
  {
    id: 36,
    stage: 3,
    zh: '分享一个你最近正纠结的小烦恼，听听对方如果是你会怎么温柔看待这件事。',
    en: 'Share a personal dilemma on your mind lately, and ask how the other person gently sees it.',
  },
];

export function getLove36ByStage(stage: 1 | 2 | 3): Love36Question[] {
  return LOVE36_QUESTIONS.filter((q) => q.stage === stage);
}

export function getLove36Question(id: number): Love36Question | undefined {
  return LOVE36_QUESTIONS.find((q) => q.id === id);
}
