import { useState } from 'react'

import { BubbleSlider } from '../../../components/beui/components/motion/range-slider-bubble'

export default function Demo() {
  const [value, setValue] = useState(28);

  return (
    <div className="flex w-full max-w-sm flex-col gap-1">
      <span className="text-sm text-muted-foreground">Drag fast and the bubble leans</span>
      <BubbleSlider sound value={value} onValueChange={setValue} aria-label="Value" />
    </div>
  );
}
