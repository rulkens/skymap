import { useRef } from 'react';
import styles from './Splitter.module.css';

type SplitterProps = {
  label: string;
  /** Pointer movement since the last call, CSS px. */
  onDrag: (dx: number) => void;
};

export function Splitter({ label, onDrag }: SplitterProps) {
  const lastX = useRef<number | null>(null);
  return (
    <div
      className={styles.root}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      onPointerDown={(e) => {
        lastX.current = e.clientX;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (lastX.current === null || e.clientX === lastX.current) return;
        onDrag(e.clientX - lastX.current);
        lastX.current = e.clientX;
      }}
      onPointerUp={() => (lastX.current = null)}
    />
  );
}
