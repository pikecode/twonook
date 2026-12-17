import type { AvatarId, Lang } from '@shared/protocol';

const RANDOM_ALIASES_ZH: { name: string; avatar: AvatarId }[] = [
  { name: '晚风橘猫', avatar: 'cat' },
  { name: '半糖小兔', avatar: 'rabbit' },
  { name: '路过的拿铁', avatar: 'teacup' },
  { name: '云朵吐司', avatar: 'cloud' },
  { name: '窗边小熊', avatar: 'bear' },
  { name: '星光碎碎冰', avatar: 'star' },
  { name: '热茶微风', avatar: 'teacup' },
  { name: '发呆小云', avatar: 'cloud' },
];

const RANDOM_ALIASES_EN: { name: string; avatar: AvatarId }[] = [
  { name: 'Cozy Cat', avatar: 'cat' },
  { name: 'Oolong Bunny', avatar: 'rabbit' },
  { name: 'Latte Bear', avatar: 'bear' },
  { name: 'Cloud Drift', avatar: 'cloud' },
  { name: 'Starry Tea', avatar: 'star' },
  { name: 'Warm Mug', avatar: 'teacup' },
];

export function randomAlias(lang: Lang, ...exclude: string[]) {
  const used = exclude.map((name) => name.trim().toLowerCase());
  const pool = (lang === 'zh' ? RANDOM_ALIASES_ZH : RANDOM_ALIASES_EN).filter(
    (item) => !used.includes(item.name.toLowerCase())
  );
  return pool[Math.floor(Math.random() * pool.length)];
}
