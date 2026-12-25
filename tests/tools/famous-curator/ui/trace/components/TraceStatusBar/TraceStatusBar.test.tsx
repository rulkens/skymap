// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { TraceStatusBar } from '../../../../../../../tools/famous-curator/ui/trace/components/TraceStatusBar/TraceStatusBar';

it('offers both ways out of a file changed elsewhere', () => {
  const onRetry = vi.fn();
  const onReload = vi.fn();
  render(
    <TraceStatusBar
      save="failed"
      failed={{ message: 'changed on disk', conflict: true }}
      onRetry={onRetry}
      onReload={onReload}
      done={false}
      savable
      tool="select"
      onDone={vi.fn()}
      onFinish={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Load the file' }));
  fireEvent.click(screen.getByRole('button', { name: 'Keep mine' }));
  expect(onReload).toHaveBeenCalled();
  expect(onRetry).toHaveBeenCalled();
});
