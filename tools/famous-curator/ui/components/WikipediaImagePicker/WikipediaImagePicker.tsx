import { useEffect, useState, type ReactNode } from 'react';
import { fetchWikipediaArticleImages, type WikipediaImage } from '../../wikipediaArticleImages';
import { wikipediaArticleUrl, wikipediaCandidateOrder } from '../../wikipediaTitle';
import styles from './WikipediaImagePicker.module.css';
import type { PickerState } from '../../../@types/crop/PickerState';

export type WikipediaImagePickerProps = {
  readonly names: ReadonlyArray<string>;
  readonly onPick: (articleUrl: string) => void;
};

/**
 * Thumbnails of the images in the galaxy's Wikipedia article; a click hands `onPick` the
 * media-viewer URL, so author and licence come with the fetch. The article link covers images the
 * list filtered out.
 */
function WikipediaImagePicker(props: WikipediaImagePickerProps): ReactNode {
  const [state, setState] = useState<PickerState>({ kind: 'idle' });
  const articleHref = wikipediaArticleUrl(props.names);

  useEffect(() => {
    if (props.names.length === 0) {
      setState({ kind: 'idle' });
      return;
    }
    setState({ kind: 'loading' });
    let cancelled = false;
    const candidates = wikipediaCandidateOrder(props.names);
    fetchWikipediaArticleImages(candidates)
      .then((r) => {
        if (cancelled) return;
        if (!r || r.images.length === 0) setState({ kind: 'empty' });
        else setState({ kind: 'loaded', images: r.images });
      })
      .catch((err) => {
        if (cancelled) return;
        setState({ kind: 'error', message: (err as Error).message });
      });
    return () => {
      cancelled = true;
    };
  }, [props.names]);

  return (
    <fieldset className={styles.root}>
      <legend>
        Wikipedia images
        {articleHref && (
          <>
            {' · '}
            <a
              className={styles.articleLink}
              href={articleHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              article ↗
            </a>
          </>
        )}
      </legend>
      {state.kind === 'idle' && (
        <p className={styles.hint}>Pick a galaxy to see Wikipedia images.</p>
      )}
      {state.kind === 'loading' && <p className={styles.hint}>Loading…</p>}
      {state.kind === 'empty' && <p className={styles.hint}>No Wikipedia images found.</p>}
      {state.kind === 'error' && <p className={styles.hint}>Error: {state.message}</p>}
      {state.kind === 'loaded' && (
        <div className={styles.grid}>
          {state.images.map((img) => (
            <button
              key={img.fileTitle}
              type="button"
              className={styles.card}
              title={img.fileTitle.replace(/^File:/, '').replace(/_/g, ' ')}
              onClick={() => props.onPick(img.articleUrl)}
            >
              <img src={img.thumbUrl} alt={img.fileTitle} loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </fieldset>
  );
}

export default WikipediaImagePicker;
