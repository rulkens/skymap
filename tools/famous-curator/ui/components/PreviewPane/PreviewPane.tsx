import type { ReactNode } from 'react';
import styles from './PreviewPane.module.css';

export type PreviewPaneProps = {
  readonly previews: { starless?: string; alpha?: string };
};

/**
 * The starless and alpha previews, each with its own "nothing yet" text: /api/process refreshes
 * both, /api/process/alpha-only only the alpha.
 */
function PreviewPane(props: PreviewPaneProps): ReactNode {
  return (
    <section className={styles.root}>
      <figure>
        <figcaption>Starless</figcaption>
        {props.previews.starless ? (
          <img src={props.previews.starless} alt="starless" />
        ) : (
          <p>No starless preview yet — click Process.</p>
        )}
      </figure>
      <figure>
        <figcaption>Alpha</figcaption>
        {props.previews.alpha ? (
          <img src={props.previews.alpha} alt="alpha" />
        ) : (
          <p>No alpha preview yet — click Process.</p>
        )}
      </figure>
    </section>
  );
}

export default PreviewPane;
