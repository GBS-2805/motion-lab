import { InlineSlider } from '../../../components/beui/components/motion/range-slider-inline'

export default function Demo() {
  return (
    <div className="w-full max-w-sm">
      <InlineSlider
        sound
        defaultValue={48}
        min={8}
        max={128}
        step={8}
        label="Icon size"
        aria-label="Icon size"
        formatValueText={(value) => `${value} pixels`}
      />
    </div>
  );
}
