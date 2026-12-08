import { useState } from 'react'
import { Switch } from '../../../components/beui/components/motion/switch'

export default function Demo() {
  const [on, setOn] = useState(true);
  return (
    <div className="flex flex-col gap-3">
      <Switch sound checked={on} onCheckedChange={setOn} label="Enable notifications" />
      <Switch sound checked={false} onCheckedChange={() => {}} label="Off" />
      <Switch checked disabled onCheckedChange={() => {}} label="Disabled" />
    </div>
  );
}
