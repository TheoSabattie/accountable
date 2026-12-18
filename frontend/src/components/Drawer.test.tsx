import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Drawer } from './Drawer';

function NoteDrawer({ onClose = () => {}, onSubmit = () => {}, saving = false }) {
  const [note, setNote] = useState('');
  return (
    <Drawer
      open
      title="New note"
      dirty={note !== ''}
      saveLabel="Save note"
      saving={saving}
      onSubmit={onSubmit}
      onClose={onClose}
    >
      <label>
        Keep private <input type="checkbox" />
      </label>
      <label>
        Note <input value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
    </Drawer>
  );
}

test('opening puts focus on the first field to type in', () => {
  render(<NoteDrawer />);
  expect(screen.getByLabelText('Note')).toHaveFocus();
});

test('without changes, closing closes straight away', async () => {
  const onClose = vi.fn();
  render(<NoteDrawer onClose={onClose} />);
  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(onClose).toHaveBeenCalledOnce();
  expect(screen.queryByRole('dialog', { name: 'Discard changes?' })).not.toBeInTheDocument();
});

test('with unsaved changes, closing asks first, and keeping on editing keeps them', async () => {
  const onClose = vi.fn();
  render(<NoteDrawer onClose={onClose} />);
  await userEvent.type(screen.getByLabelText('Note'), 'Draft');
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  const confirm = screen.getByRole('dialog', { name: 'Discard changes?' });
  expect(
    within(confirm).getByText('The changes you made in this form will be lost.'),
  ).toBeInTheDocument();
  await userEvent.click(within(confirm).getByRole('button', { name: 'Keep editing' }));
  expect(screen.queryByRole('dialog', { name: 'Discard changes?' })).not.toBeInTheDocument();
  expect(screen.getByLabelText('Note')).toHaveValue('Draft');
  expect(onClose).not.toHaveBeenCalled();
});

test('discarding the changes closes the drawer', async () => {
  const onClose = vi.fn();
  render(<NoteDrawer onClose={onClose} />);
  await userEvent.type(screen.getByLabelText('Note'), 'Draft');
  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  await userEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
  expect(onClose).toHaveBeenCalledOnce();
});

test('pressing Enter in a field submits the form', async () => {
  const onSubmit = vi.fn();
  render(<NoteDrawer onSubmit={onSubmit} />);
  await userEvent.type(screen.getByLabelText('Note'), 'Done{Enter}');
  expect(onSubmit).toHaveBeenCalledOnce();
});

test('while saving, Save is off', () => {
  render(<NoteDrawer saving />);
  expect(screen.getByRole('button', { name: 'Save note' })).toBeDisabled();
});

test('a closed drawer shows nothing', () => {
  render(
    <Drawer
      open={false}
      title="New note"
      dirty={false}
      saveLabel="Save note"
      onSubmit={() => {}}
      onClose={() => {}}
    >
      <input aria-label="Note" />
    </Drawer>,
  );
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
