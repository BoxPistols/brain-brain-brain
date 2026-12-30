import paperUrl from '../../assets/deck/paper.png';
import wornUrl from '../../assets/deck/worn.png';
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
/** light: 濃い面に置く白、dark: 明るい面に置く黒 */
export type IconSet = Record<'light' | 'dark', Record<DeckIcon, string>> & {
  /** スライド1枚分の透過PNG。paper は紙の染み、worn は印刷のかすれも入れたもの */
  paper: string;
  worn: string;
};

/** アイコンをPNGにする。SVGのままだと、古いPowerPointやGoogleスライドで表示されない */
const toPng = (name: DeckIcon, color: string): Promise<string> =>
  new Promise((resolve, reject) => {
    const svg = renderToStaticMarkup(
      createElement(ICONS[name], { size: 256, color, strokeWidth: 1.75 }),
    );
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 256;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('アイコンを描画できませんでした'));
      ctx.drawImage(img, 0, 0, 256, 256);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('アイコンを読み込めませんでした'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });

const loadTexture = async (url: string): Promise<string> => {
  const blob = await (await fetch(url)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('質感の画像を読み込めませんでした'));
    reader.readAsDataURL(blob);
  });
};

export const loadIcons = async (): Promise<IconSet> => {
  const names = Object.keys(ICONS) as DeckIcon[];
  const load = async (color: string) => {
    const pngs = await Promise.all(names.map((n) => toPng(n, color)));
    return Object.fromEntries(names.map((n, i) => [n, pngs[i]])) as Record<DeckIcon, string>;
  };
  const [light, dark, paper, worn] = await Promise.all([
    load('#ffffff'),
    load('#1a1a1a'),
    loadTexture(paperUrl),
    loadTexture(wornUrl),
  ]);
  return { light, dark, paper, worn };
};
