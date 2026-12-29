import { Slider } from 'radix-ui'
import { useId } from 'react'

export function Range({
  label,
  min,
  max,
  value,
  change,
  suffix = '',
  reset,
}: {
  label: string
  min: number
  max: number
  value: number
  change: (n: number) => void
  suffix?: string
  reset?: number
}) {
  const id = useId()
  return (
    <div
      className="lk-range"
      onDoubleClick={() => {
        if (reset !== undefined) change(reset)
      }}
    >
      <div className="row lk-between">
        <span id={id}>{label}</span>
        <output>
          {value}
          {suffix}
        </output>
      </div>
      <Slider.Root min={min} max={max} value={[value]} onValueChange={([n]) => change(n)} className="lk-slider">
        <Slider.Track className="lk-track">
          <Slider.Range className="lk-fill" />
        </Slider.Track>
        <Slider.Thumb aria-labelledby={id} aria-valuetext={value + suffix} className="lk-thumb" />
      </Slider.Root>
    </div>
  )
}
