import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CalendarCheck,
  ChartNoAxesColumn,
  CircleAlert,
  ClipboardList,
  Flag,
  Lightbulb,
  ListChecks,
  Mail,
  MessageCircleQuestion,
  RefreshCw,
  Search,
  Target,
  Users,
} from 'lucide-react';

const ICONS = {
  calendar: CalendarCheck,
  chart: ChartNoAxesColumn,
  alert: CircleAlert,
  status: ClipboardList,
  flag: Flag,
  idea: Lightbulb,
  list: ListChecks,
  mail: Mail,
  question: MessageCircleQuestion,
  review: RefreshCw,
  search: Search,
  target: Target,
  users: Users,
};

export type DeckIcon = keyof typeof ICONS;
export type IconSet = Record<DeckIcon, string>;

/** 白いアイコンをPNGにする。SVGのままだと、古いPowerPointやGoogleスライドで表示されない */
const toPng = (name: DeckIcon): Promise<string> =>
  new Promise((resolve, reject) => {
    const svg = renderToStaticMarkup(
      createElement(ICONS[name], { size: 192, color: '#ffffff', strokeWidth: 2 }),
    );
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 192;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('アイコンを描画できませんでした'));
      ctx.drawImage(img, 0, 0, 192, 192);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('アイコンを読み込めませんでした'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });

export const loadIcons = async (): Promise<IconSet> => {
  const names = Object.keys(ICONS) as DeckIcon[];
  const pngs = await Promise.all(names.map(toPng));
  return Object.fromEntries(names.map((n, i) => [n, pngs[i]])) as IconSet;
};
