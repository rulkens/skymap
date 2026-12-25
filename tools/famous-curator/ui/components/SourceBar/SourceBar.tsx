import { useState, type ReactNode } from 'react';
import styles from './SourceBar.module.css';
import Button from '../../../../../packages/shared/src/components/common/Button/Button';

export type SourceBarProps = {
  readonly disabled?: boolean;
  readonly busy?: boolean;
  readonly onFetch: (url: string) => void;
};

/**
 * The URL field and Fetch button above the crop canvas; a file is dropped on the canvas instead.
 */
function SourceBar(props: SourceBarProps): ReactNode {
  const [url, setUrl] = useState('');
  // Shared by the Fetch button and Enter-in-the-field so both honour the same
  // guard: a galaxy must be selected, no fetch in flight, and a URL present.
  const canFetch = !props.disabled && !props.busy && url.length > 0;
  const submit = () => {
    if (canFetch) props.onFetch(url);
  };
  return (
    <div className={styles.root}>
      <label>
        source url to fetch
        <input
          className={styles.input}
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit();
          }}
          placeholder="https://..."
          disabled={props.disabled}
        />
      </label>
      <Button onClick={submit} disabled={!canFetch}>
        {props.busy ? <span className={styles.spinner} aria-hidden="true" /> : null}
        Fetch
      </Button>
    </div>
  );
}

export default SourceBar;
