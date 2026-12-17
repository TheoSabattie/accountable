import { screen, within } from '@testing-library/react';
import { renderApp } from '../test/renderApp';
import { reply } from '../test/fakeApi';
import { activityEntry, contact, deal, organization } from '../test/fixtures';
import type { Contact, ContactDetail } from '../lib/types';

const detail = (
  fields: Partial<Contact> = {},
  more: Partial<Pick<ContactDetail, 'deals' | 'timeline'>> = {},
): ContactDetail => ({
  ...contact(fields),
  deals: [deal()],
  timeline: [activityEntry({ description: 'Talked through pricing' })],
  ...more,
});

function openContact(record: ContactDetail = detail()) {
  return renderApp('/contacts/10', {
    'GET /contacts/:id': record,
    'GET /contacts': [contact()],
    'GET /organizations': [organization()],
    'GET /deals': [deal()],
    'GET /contacts/:id/delete-impact': {
      name: record.name,
      deals: 0,
      activities: 0,
      activities_with_deals: 0,
    },
  });
}

test('shows the contact’s name, status, job and organization', async () => {
  openContact();
  expect(await screen.findByRole('heading', { level: 1, name: 'Jane Doe' })).toBeInTheDocument();
  expect(screen.getByText('Buyer · Acme Corp')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Back to Contacts' })).toHaveAttribute(
    'href',
    '/contacts',
  );
});

test('the details link to the email and the organization', async () => {
  openContact();
  await screen.findByRole('heading', { level: 1, name: 'Jane Doe' });
  expect(screen.getByRole('link', { name: 'jane@acme.example' })).toHaveAttribute(
    'href',
    'mailto:jane@acme.example',
  );
  expect(screen.getByRole('link', { name: 'Acme Corp' })).toHaveAttribute(
    'href',
    '/organizations/1',
  );
  expect(screen.getByText('+1 555 100 2000')).toBeInTheDocument();
});

test('details with no value are left out', async () => {
  openContact(
    detail({
      email: null,
      phone: null,
      job_title: null,
      organization_id: null,
      organization_name: null,
    }),
  );
  await screen.findByRole('heading', { level: 1, name: 'Jane Doe' });
  const terms = screen.getAllByRole('term').map((term) => term.textContent);
  expect(terms).toEqual(['Status']);
});

test('lists the deals they are main contact of, with their stage, value and date', async () => {
  openContact(
    detail(
      {},
      {
        deals: [
          deal({ id: 1, name: 'Renewal' }),
          deal({ id: 2, name: 'Expansion', close_date: null }),
          deal({ id: 3, name: 'Overdue', is_late: true, close_date: '2026-12-01' }),
        ],
      },
    ),
  );
  const renewal = await screen.findByRole('link', { name: /Renewal/ });
  expect(renewal).toHaveAttribute('href', '/deals/1');
  expect(renewal).toHaveTextContent('Proposal');
  expect(renewal).toHaveTextContent('$12,000');
  expect(renewal).toHaveTextContent('2026/12/31');
  expect(screen.getByRole('link', { name: /Expansion/ })).toHaveTextContent('No date');
  expect(screen.getByRole('link', { name: /Overdue/ })).toHaveTextContent('Late');
  expect(screen.getByText('3 deals')).toBeInTheDocument();
});

test('says so when they are not the main contact of any deal', async () => {
  openContact(detail({}, { deals: [] }));
  expect(await screen.findByText('Not the main contact of any deal.')).toBeInTheDocument();
});

test('shows their timeline', async () => {
  openContact();
  expect(await screen.findByText('Talked through pricing')).toBeInTheDocument();
});

test('Edit opens the contact form filled with this contact', async () => {
  const { user } = openContact();
  await screen.findByRole('heading', { level: 1, name: 'Jane Doe' });
  await user.click(screen.getByRole('button', { name: 'Edit' }));
  const form = await screen.findByRole('dialog', { name: 'Edit contact' });
  expect(within(form).getByLabelText('Name')).toHaveValue('Jane Doe');
});

test('Delete asks to confirm deleting this contact', async () => {
  const { user } = openContact();
  await screen.findByRole('heading', { level: 1, name: 'Jane Doe' });
  await user.click(screen.getByRole('button', { name: 'Delete' }));
  expect(await screen.findByRole('dialog', { name: 'Delete Jane Doe?' })).toBeInTheDocument();
});

test('adding a deal starts it with this contact and their organization', async () => {
  const { user } = openContact();
  await screen.findByRole('heading', { level: 1, name: 'Jane Doe' });
  await user.click(
    within(screen.getByRole('region', { name: 'Deals as main contact' })).getByRole('button', {
      name: 'New deal',
    }),
  );
  const form = await screen.findByRole('dialog', { name: 'New deal' });
  expect(await within(form).findByDisplayValue('Jane Doe')).toBeInTheDocument();
  expect(within(form).getByRole('combobox', { name: 'Organization' })).toHaveValue('Acme Corp');
});

test('logging an activity links it to this contact', async () => {
  const { user } = openContact();
  await screen.findByRole('heading', { level: 1, name: 'Jane Doe' });
  await user.click(screen.getByRole('button', { name: 'Log activity' }));
  const form = await screen.findByRole('dialog', { name: 'Log activity' });
  expect(within(form).getByRole('link', { name: 'Jane Doe' })).toHaveAttribute(
    'href',
    '/contacts/10',
  );
});

test('a contact that does not exist says so', async () => {
  renderApp('/contacts/99', { 'GET /contacts/:id': reply(404, { detail: 'not_found' }) });
  expect(await screen.findByRole('alert')).toHaveTextContent('This record no longer exists.');
  expect(screen.getByRole('heading', { level: 1, name: 'Contacts' })).toBeInTheDocument();
});

test('a server error says the page could not be loaded', async () => {
  renderApp('/contacts/10', { 'GET /contacts/:id': reply(500) });
  expect(await screen.findByRole('alert')).toHaveTextContent('This page could not be loaded');
});
