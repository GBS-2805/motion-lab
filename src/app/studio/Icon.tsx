import { ArrowUpRight, Heart, Layers, MousePointer2, Play, Sparkles, Star, Zap } from 'lucide-react'

import type { IconName } from '../../lib/studio'

export function StudioIcon({ name, size = 14 }: { name: IconName; size?: number }) {
  switch (name) {
    case 'sparkles':
      return <Sparkles size={size} aria-hidden />
    case 'zap':
      return <Zap size={size} aria-hidden />
    case 'layers':
      return <Layers size={size} aria-hidden />
    case 'arrow':
      return <ArrowUpRight size={size} aria-hidden />
    case 'play':
      return <Play size={size} aria-hidden />
    case 'heart':
      return <Heart size={size} aria-hidden />
    case 'star':
      return <Star size={size} aria-hidden />
    case 'pointer':
      return <MousePointer2 size={size} aria-hidden />
  }
}
