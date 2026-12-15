export interface WindowsillMilestone {
  id: string;
  points: number;
  title: { zh: string; en: string };
  desc: { zh: string; en: string };
}

export const WINDOWSILL_MILESTONES: WindowsillMilestone[] = [
  {
    id: 'seed',
    points: 0,
    title: { zh: '小小陶土盆', en: 'Little Terracotta Pot' },
    desc: { zh: '一扇干净的木窗台，种下安静陪伴的第一粒种子', en: 'A wooden sill with a fresh seed of quiet company' },
  },
  {
    id: 'sprout',
    points: 3,
    title: { zh: '嫩绿小盆栽', en: 'Tender Sprout' },
    desc: { zh: '第一次轻轻互动后，窗台冒出了温柔的新芽', en: 'Two tiny leaves unfurled from your first shared moment' },
  },
  {
    id: 'lamp',
    points: 8,
    title: { zh: '琥珀小台灯', en: 'Amber Desk Lamp' },
    desc: { zh: '夜色降临时，亮起一盏不刺眼的暖黄小灯', en: 'A soft warm glow for late evenings together' },
  },
  {
    id: 'mugs',
    points: 15,
    title: { zh: '两杯热茶', en: 'Two Steaming Mugs' },
    desc: { zh: '热气袅袅，像隔着屏幕递来的一杯温水', en: 'Gentle steam rising like tea shared across miles' },
  },
  {
    id: 'cat',
    points: 25,
    title: { zh: '打盹小橘猫', en: 'Napping Sill Cat' },
    desc: { zh: '蜷在暖光里呼噜打盹的小猫，点点它会摇尾巴', en: 'A sleepy cat curled on the sill — tap to hear it purr' },
  },
  {
    id: 'chime',
    points: 40,
    title: { zh: '风铃与萤火虫', en: 'Glass Chime & Fireflies' },
    desc: { zh: '微风拂过玻璃风铃，夜空亮起永不熄灭的萤火微光', en: 'A delicate glass chime and gentle fireflies in the dusk' },
  },
];

export function getUnlockedStageIndex(warmthPoints: number): number {
  let idx = 0;
  for (let i = 0; i < WINDOWSILL_MILESTONES.length; i++) {
    if (warmthPoints >= WINDOWSILL_MILESTONES[i].points) {
      idx = i;
    }
  }
  return idx;
}

export function getNextMilestone(warmthPoints: number): WindowsillMilestone | null {
  return WINDOWSILL_MILESTONES.find((m) => m.points > warmthPoints) ?? null;
}

export const WARMTH_REWARDS = {
  nudge: 1,
  soundscape: 3,
  focus: 3,
  prompt: 3,
  note: 2,
} as const;
