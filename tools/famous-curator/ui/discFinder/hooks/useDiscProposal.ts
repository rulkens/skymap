import { useEffect, useRef, useState } from 'react';
import type { DiscProposalState } from '../../../@types/discFinder/DiscProposalState';
import { findDiscInPhoto } from '../utils/findDiscInPhoto';

/** One galaxy's "Find disc" action; changing the photo drops what was found or is running. */
export function useDiscProposal(url: string | undefined, width: number | undefined) {
  const [state, setState] = useState<DiscProposalState>({ status: 'idle' });
  const run = useRef(0);
  const dismiss = (): void => {
    run.current++;
    setState({ status: 'idle' });
  };
  useEffect(dismiss, [url]);
  const find = (): void => {
    if (url === undefined || width === undefined) return;
    const mine = ++run.current;
    setState({ status: 'finding' });
    findDiscInPhoto(url, width).then(
      (finding) => mine === run.current && setState({ status: 'done', finding }),
      (error) => {
        console.error('disc finder failed', error);
        if (mine === run.current) setState({ status: 'error' });
      },
    );
  };
  return { state, find, dismiss };
}
