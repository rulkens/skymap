import type { ReactNode } from 'react';
import type { MetadataParams } from '../../state';
import styles from './MetadataForm.module.css';

export type MetadataFormProps = {
  readonly metadata: MetadataParams;
  readonly onChange: (m: MetadataParams) => void;
};

/**
 * The attribution inputs (source URL, licence, author), all required before a commit.
 */
function MetadataForm(props: MetadataFormProps): ReactNode {
  // Merge a partial patch into the current metadata and report upward.
  // Spreading props.metadata first preserves every field that this
  // particular onChange didn't touch — avoids losing sourceUrl when the
  // user edits author, for example.
  const set = (patch: Partial<MetadataParams>) => props.onChange({ ...props.metadata, ...patch });
  // Labels are collapsed into placeholders to make the Attribution
  // block compact (it lives below the crop canvas where vertical
  // room is at a premium).  aria-label keeps the accessible name
  // present for screen readers without rendering a visible <label>.
  return (
    <fieldset className={styles.root}>
      <legend>Attribution</legend>
      <input
        className={styles.input}
        type="url"
        placeholder="source url"
        aria-label="source url"
        value={props.metadata.sourceUrl}
        onChange={(e) => set({ sourceUrl: e.target.value })}
      />
      <input
        className={styles.input}
        type="text"
        placeholder="license"
        aria-label="license"
        value={props.metadata.license}
        onChange={(e) => set({ license: e.target.value })}
      />
      <input
        className={styles.input}
        type="text"
        placeholder="author"
        aria-label="author"
        value={props.metadata.author}
        onChange={(e) => set({ author: e.target.value })}
      />
    </fieldset>
  );
}

export default MetadataForm;
