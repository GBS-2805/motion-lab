import { QrCode } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../../components/beui/components/motion/button'
import { AnimatedQrCode, type QrCodeVariant } from '../../../components/beui/components/motion/qr-code'
import { Tabs, TabsList, TabsTrigger } from '../../../components/beui/components/motion/tabs'

const VARIANTS: { value: QrCodeVariant; label: string }[] = [
  { value: "swarm", label: "Swarm" },
  { value: "ripple", label: "Ripple" },
  { value: "scan", label: "Scan" },
  { value: "smoke", label: "Smoke" },
];

export default function Demo() {
  const [variant, setVariant] = useState<QrCodeVariant>("swarm");
  const [shown, setShown] = useState(false);

  return (
    <div className="flex w-full min-w-0 max-w-full flex-col items-center gap-4">
      <div className="w-full min-w-0 max-w-full">
        <Tabs value={variant} onValueChange={(v) => setVariant(v as QrCodeVariant)} variant="pill">
          <TabsList aria-label="Arrival style" wrapperClassName="w-full max-w-full overflow-x-auto">
            {VARIANTS.map((v) => (
              <TabsTrigger key={v.value} value={v.value} className="text-xs">
                {v.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      <AnimatedQrCode value="https://beui.dev" shown={shown} variant={variant} />
      <Button size="sm" onClick={() => setShown((s) => !s)} aria-pressed={shown}>
        <QrCode className="size-4" aria-hidden />
        {shown ? "Hide code" : "Show code"}
      </Button>
    </div>
  );
}
