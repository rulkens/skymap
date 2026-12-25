import { useRef, type ReactNode } from 'react';
import styles from './Splitter.module.css';

export type SplitterProps = {
  readonly label: string;
  /** Pointer movement since the last call, CSS px. */
  readonly onDrag: (dx: number) => void;
};

function Splitter({ label, onDrag }: SplitterProps): ReactNode {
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

export default Splitter;
