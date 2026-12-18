import { fireEvent, render, screen } from '@testing-library/react';
import { Modal } from './Modal';

function setup(open = true) {
  const onCancel = vi.fn();
  const view = render(
    <Modal open={open} onCancel={onCancel} className="confirm" labelledBy="title">
      <h2 id="title">Delete it?</h2>
      <button type="button">Keep</button>
    </Modal>,
  );
  return { onCancel, ...view };
}

test('an open modal shows its content, named by its title', () => {
  setup();
  expect(screen.getByRole('dialog', { name: 'Delete it?' })).toBeInTheDocument();
});

test('a closed modal shows nothing', () => {
  setup(false);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('closing it removes it', () => {
  const { rerender, onCancel } = setup();
  rerender(
    <Modal open={false} onCancel={onCancel} className="confirm" labelledBy="title">
      <h2 id="title">Delete it?</h2>
    </Modal>,
  );
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('a click on the backdrop cancels, a click inside does not', () => {
  const { onCancel } = setup();
  fireEvent.mouseDown(screen.getByRole('button', { name: 'Keep' }));
  expect(onCancel).not.toHaveBeenCalled();
  fireEvent.mouseDown(screen.getByRole('dialog'));
  expect(onCancel).toHaveBeenCalledTimes(1);
});

test('Escape (the dialog cancel event) asks the owner instead of closing', () => {
  const { onCancel } = setup();
  const dialog = screen.getByRole('dialog');
  const event = new Event('cancel', { cancelable: true });
  fireEvent(dialog, event);
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(event.defaultPrevented).toBe(true);
  expect(dialog).toHaveAttribute('open');
});

test('where the browser has native modal dialogs, it opens as one', () => {
  // jsdom lacks showModal(); browsers have it, and the modal must use it to trap focus.
  const showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.showModal = showModal;
  try {
    setup();
    expect(showModal).toHaveBeenCalledTimes(1);
  } finally {
    delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).showModal;
  }
});
