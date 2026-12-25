interface StrengthSliderProps {
  value: number; // 0..100
  onChange: (value: number) => void;
  disabled?: boolean;
}

export function StrengthSlider({ value, onChange, disabled }: StrengthSliderProps) {
  return (
    <div>
      <div className="slider-row">
        <label htmlFor="strength">滤镜强度</label>
        <output htmlFor="strength">{value}%</output>
      </div>
      <input
        id="strength"
        type="range"
        min={0}
        max={100}
        step={1}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
