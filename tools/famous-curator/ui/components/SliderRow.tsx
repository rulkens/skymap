import type { InputHTMLAttributes, ReactNode } from 'react';

type SliderRowProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: string;
  /** What the value reads as beside the label. */
  readout?: ReactNode;
};

/** The curator's one slider row: label, value, range. */
export function SliderRow({ label, readout, ...input }: SliderRowProps) {
  return (
    <label className="curator-slider">
      {label}
      <span>{readout}</span>
      <input type="range" aria-label={label} {...input} />
    </label>
  );
}
