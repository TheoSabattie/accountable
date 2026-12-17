import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfirmDialog } from './ConfirmDialog';

const props = { open: true, title: 'Archive it?', confirmLabel: 'Archive' };

test('confirming and cancelling each call their own handler', async () => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(<ConfirmDialog {...props} onConfirm={onConfirm} onCancel={onCancel} />);
  await userEvent.click(screen.getByRole('button', { name: 'Archive' }));
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onConfirm).toHaveBeenCalledOnce();
  expect(onCancel).toHaveBeenCalledOnce();
});

test('a dialog that is not dangerous gets the usual primary button', () => {
  render(<ConfirmDialog {...props} danger={false} onConfirm={() => {}} onCancel={() => {}} />);
  const confirm = screen.getByRole('button', { name: 'Archive' });
  expect(confirm).toHaveClass('btn-primary');
  expect(confirm).not.toHaveClass('btn-danger');
});

test('while busy, confirming is off', () => {
  render(<ConfirmDialog {...props} busy onConfirm={() => {}} onCancel={() => {}} />);
  expect(screen.getByRole('button', { name: 'Archive' })).toBeDisabled();
});

test('a closed dialog shows nothing', () => {
  render(<ConfirmDialog {...props} open={false} onConfirm={() => {}} onCancel={() => {}} />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
