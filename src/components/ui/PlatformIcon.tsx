import { Globe } from 'lucide-react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import type { PlatformId } from '../../types/bookmark';

export const PLATFORM_LABELS: Readonly<Record<PlatformId, string>> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  x: 'X',
  reddit: 'Reddit',
  vimeo: 'Vimeo',
  web: 'Web',
};

interface Props {
  platform: PlatformId;
  size: number;
  color: string;
}

// Lucide'da marka ikonu yok, o yüzden elle çizildi.
export function PlatformIcon({ platform, size, color }: Props) {
  if (platform === 'web') {
    return <Globe size={size} color={color} strokeWidth={2} />;
  }
  const stroke = { stroke: color, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {platform === 'instagram' && (
        <>
          <Rect x={3} y={3} width={18} height={18} rx={5} {...stroke} />
          <Circle cx={12} cy={12} r={4} {...stroke} />
          <Circle cx={17} cy={7} r={1.3} fill={color} />
        </>
      )}
      {platform === 'tiktok' && (
        <Path d="M14 3v11.5a4.5 4.5 0 1 1-4.5-4.5M14 3c.4 2.8 2.4 4.7 5 5" {...stroke} strokeWidth={2.4} />
      )}
      {platform === 'youtube' && (
        <>
          <Rect x={2} y={5} width={20} height={14} rx={4.5} {...stroke} />
          <Path d="M10 9l5 3-5 3z" fill={color} />
        </>
      )}
      {platform === 'x' && <Path d="M4 4l16 16M20 4L4 20" {...stroke} strokeWidth={2.4} />}
      {platform === 'reddit' && (
        <>
          <Circle cx={12} cy={14} r={7} {...stroke} />
          <Circle cx={9.3} cy={13} r={1.2} fill={color} />
          <Circle cx={14.7} cy={13} r={1.2} fill={color} />
          <Path d="M9.5 17c1.6 1 3.4 1 5 0M12 7l1.2-4 4 1" {...stroke} strokeWidth={1.6} />
        </>
      )}
      {platform === 'vimeo' && (
        <Path d="M3 8.5c3-2.5 5-3.5 5.8.5L11 17c.6 2 1.8 2 3.4 0 3.6-4.6 6.6-9.4 5.4-11.6-1.4-2.4-5-1.2-6 2.1" {...stroke} />
      )}
    </Svg>
  );
}
