import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '../test/renderApp';
import { reply, type FakeRequest } from '../test/fakeApi';
import { activityEntry, contact, deal, organization } from '../test/fixtures';
import type { ContactImpact, OrganizationImpact } from '../lib/types';

const deletes = (requests: FakeRequest[]) =>
  requests.filter((r) => r.method === 'DELETE').map((r) => r.path);

const orgImpact = (fields: Partial<OrganizationImpact> = {}): OrganizationImpact => ({
  name: 'Acme Corp',
  contacts: 0,
  deals: 0,
  activities: 0,
  deals_kept_without_contact: [],
  ...fields,
});

const contactImpact = (fields: Partial<ContactImpact> = {}): ContactImpact => ({
  name: 'Jane Doe',
  deals: 0,
  activities: 0,
  activities_with_deals: 0,
  ...fields,
});

async function openOrganizationDelete(routes: Record<string, unknown>) {
  const app = renderApp('/organizations', {
    'GET /organizations': [organization()],
    'DELETE /organizations/:id': undefined,
    ...routes,
  });
  await app.user.click(await screen.findByRole('button', { name: 'Delete Acme Corp' }));
  const dialog = await screen.findByRole('dialog', { name: 'Delete Acme Corp?' });
  return { ...app, dialog };
}

async function openContactDelete(routes: Record<string, unknown>) {
  const app = renderApp('/contacts', {
    'GET /contacts': [contact()],
    'DELETE /contacts/:id': undefined,
    ...routes,
  });
  await app.user.click(await screen.findByRole('button', { name: 'Delete Jane Doe' }));
  const dialog = await screen.findByRole('dialog', { name: 'Delete Jane Doe?' });
  return { ...app, dialog };
}

async function openDealDelete(routes: Record<string, unknown>) {
  const app = renderApp('/deals', {
    'GET /deals': [deal()],
    'DELETE /deals/:id': undefined,
    ...routes,
  });
  await app.user.click(await screen.findByRole('button', { name: 'Delete Acme renewal' }));
  const dialog = await screen.findByRole('dialog', { name: 'Delete Acme renewal?' });
  return { ...app, dialog };
}

describe('deleting an organization', () => {
  test('with nothing linked, it is deleted straight away', async () => {
    const { user, requests, dialog } = await openOrganizationDelete({
      'GET /organizations/:id/delete-impact': orgImpact(),
    });
    expect(await within(dialog).findByText('This can’t be undone.')).toBeInTheDocument();
    expect(within(dialog).queryByRole('radio')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Delete organization' }));

    expect(await screen.findByText('Acme Corp deleted')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(deletes(requests)).toEqual(['/organizations/1']);
  });

  test('with linked records, a choice is needed and is sent as the mode', async () => {
    const { user, requests, dialog } = await openOrganizationDelete({
      'GET /organizations/:id/delete-impact': orgImpact({ contacts: 2, deals: 1, activities: 3 }),
    });
    const all = await within(dialog).findByRole('radio', {
      name: /Delete Acme Corp and everything linked to it/,
    });
    expect(all).toHaveAccessibleName(/Its 2 contacts, its 1 deal and their 3 activities\./);
    const confirm = within(dialog).getByRole('button', { name: 'Delete organization' });
    expect(confirm).toBeDisabled();

    await user.click(within(dialog).getByRole('radio', { name: /Delete only Acme Corp/ }));
    await user.click(confirm);
    await screen.findByText('Acme Corp deleted');
    expect(deletes(requests)).toEqual(['/organizations/1?mode=keep']);
  });

  test('deleting everything names the deals kept because their contact goes elsewhere', async () => {
    const { user, requests, dialog } = await openOrganizationDelete({
      'GET /organizations/:id/delete-impact': orgImpact({
        contacts: 1,
        deals_kept_without_contact: [
          { id: 7, name: 'Beta pilot' },
          { id: 8, name: 'Gamma trial' },
        ],
      }),
    });
    const all = await within(dialog).findByRole('radio', { name: /everything linked/ });
    expect(all).toHaveAccessibleName(
      /Kept with no main contact, as their contact is deleted: Beta pilot, Gamma trial\./,
    );
    await user.click(all);
    await user.click(within(dialog).getByRole('button', { name: 'Delete organization' }));
    await screen.findByText('Acme Corp deleted');
    expect(deletes(requests)).toEqual(['/organizations/1?mode=all']);
  });

  test('from its own page, deleting goes back to the list', async () => {
    const { user } = renderApp('/organizations/1', {
      'GET /organizations/1': { ...organization(), contacts: [], deals: [] },
      'GET /organizations': [],
      'GET /organizations/:id/delete-impact': orgImpact(),
      'DELETE /organizations/:id': undefined,
    });
    await screen.findByRole('heading', { name: 'Acme Corp' });
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Acme Corp?' });
    await within(dialog).findByText('This can’t be undone.');
    await user.click(within(dialog).getByRole('button', { name: 'Delete organization' }));
    await waitFor(() => expect(window.location.pathname).toBe('/organizations'));
    expect(await screen.findByText('Acme Corp deleted')).toBeInTheDocument();
  });
});

describe('deleting a contact', () => {
  test('without deals, it says which activities go with them', async () => {
    const { user, requests, dialog } = await openContactDelete({
      'GET /contacts/:id/delete-impact': contactImpact({ activities: 2 }),
    });
    expect(
      await within(dialog).findByText('Their 2 activities linked only to them are deleted too.'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Delete contact' }));
    await screen.findByText('Jane Doe deleted');
    expect(deletes(requests)).toEqual(['/contacts/10']);
  });

  test('as the main contact of deals, a choice is needed and is sent as ?deals=', async () => {
    const { user, requests, dialog } = await openContactDelete({
      'GET /contacts/:id/delete-impact': contactImpact({ deals: 2, activities_with_deals: 3 }),
    });
    expect(
      await within(dialog).findByText('No activities are linked only to them.'),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        'Jane Doe is the main contact of 2 deals. Choose what happens to them.',
      ),
    ).toBeInTheDocument();
    const confirm = within(dialog).getByRole('button', { name: 'Delete contact' });
    expect(confirm).toBeDisabled();

    const alsoDelete = within(dialog).getByRole('radio', { name: /Also delete their 2 deals/ });
    expect(alsoDelete).toHaveAccessibleName(/With those deals’ 3 activities and stage history\./);
    await user.click(alsoDelete);
    await user.click(confirm);
    await screen.findByText('Jane Doe deleted');
    expect(deletes(requests)).toEqual(['/contacts/10?deals=delete']);
  });

  test('keeping their deals is sent as ?deals=keep, and from their page goes back to the list', async () => {
    const { user, requests } = renderApp('/contacts/10', {
      'GET /contacts/10': { ...contact(), deals: [], timeline: [] },
      'GET /contacts': [],
      'GET /contacts/:id/delete-impact': contactImpact({ deals: 1 }),
      'DELETE /contacts/:id': undefined,
    });
    await screen.findByRole('heading', { name: 'Jane Doe' });
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Jane Doe?' });
    await user.click(await within(dialog).findByRole('radio', { name: /Keep their 1 deal/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Delete contact' }));

    await waitFor(() => expect(window.location.pathname).toBe('/contacts'));
    expect(deletes(requests)).toEqual(['/contacts/10?deals=keep']);
  });
});

describe('deleting a deal', () => {
  test('says how many activities go with it, then deletes it', async () => {
    const { user, requests, dialog } = await openDealDelete({
      'GET /deals/:id/delete-impact': { name: 'Acme renewal', activities: 1 },
    });
    expect(
      await within(dialog).findByText('Its 1 activity and its stage history are deleted too.'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Delete deal' }));
    await screen.findByText('Acme renewal deleted');
    expect(deletes(requests)).toEqual(['/deals/100']);
  });

  test('cancelling closes the dialog without deleting', async () => {
    const { user, requests, dialog } = await openDealDelete({
      'GET /deals/:id/delete-impact': { name: 'Acme renewal', activities: 0 },
    });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(deletes(requests)).toEqual([]);
  });
});

describe('the linked records check', () => {
  test('says it is checking until the counts arrive, with Delete off', async () => {
    let answer: (impact: unknown) => void = () => {};
    const { dialog } = await openDealDelete({
      'GET /deals/:id/delete-impact': () => new Promise((resolve) => (answer = resolve)),
    });
    expect(within(dialog).getByText('Checking linked records…')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Delete deal' })).toBeDisabled();

    answer({ name: 'Acme renewal', activities: 0 });
    expect(await within(dialog).findByText(/Its 0 activities/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Delete deal' })).toBeEnabled();
  });

  test('of a record deleted meanwhile says it no longer exists', async () => {
    const { dialog } = await openContactDelete({ 'GET /contacts/:id/delete-impact': reply(404) });
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'This record no longer exists.',
    );
  });

  test('that fails says so', async () => {
    const { dialog } = await openOrganizationDelete({
      'GET /organizations/:id/delete-impact': reply(500),
    });
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'The linked records could not be checked.',
    );
    expect(within(dialog).getByRole('button', { name: 'Delete organization' })).toBeDisabled();
  });
});

describe('a delete the server refuses', () => {
  const impact = { 'GET /deals/:id/delete-impact': { name: 'Acme renewal', activities: 0 } };

  test('because linked records changed keeps the dialog open to check them again', async () => {
    const { user, dialog } = await openDealDelete({
      ...impact,
      'DELETE /deals/:id': reply(422, { errors: { deals: 'changed' } }),
    });
    await user.click(await within(dialog).findByRole('button', { name: 'Delete deal' }));
    expect(
      await screen.findByText('Its linked records changed. Check them and try again.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Delete Acme renewal?' })).toBeInTheDocument();
  });

  test('because the record is gone says so and closes', async () => {
    const { user, dialog } = await openDealDelete({ ...impact, 'DELETE /deals/:id': reply(404) });
    await user.click(await within(dialog).findByRole('button', { name: 'Delete deal' }));
    expect(await screen.findByText('This record no longer exists.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('for another reason says it was not deleted and closes', async () => {
    const { user, dialog } = await openDealDelete({ ...impact, 'DELETE /deals/:id': reply(500) });
    await user.click(await within(dialog).findByRole('button', { name: 'Delete deal' }));
    expect(await screen.findByText('It was not deleted. Try again.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('deleting an activity', () => {
  const contactPage = (routes: Record<string, unknown> = {}) =>
    renderApp('/contacts/10', {
      'GET /contacts/10': { ...contact(), deals: [], timeline: [activityEntry()] },
      'DELETE /activities/:id': undefined,
      ...routes,
    });

  async function openActivityDelete(user: ReturnType<typeof contactPage>['user']) {
    await user.click(await screen.findByRole('button', { name: 'More actions' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    return screen.findByRole('dialog', { name: /Delete this call from 2026\/12\/1[01]\?/ });
  }

  test('asks first, then removes it from the timeline', async () => {
    const { user, requests } = contactPage();
    const dialog = await openActivityDelete(user);
    expect(within(dialog).getByText('Talked through pricing')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Delete activity' }));

    expect(await screen.findByText('Activity deleted')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(deletes(requests)).toEqual(['/activities/1000']);
  });

  test('that fails says it was not deleted', async () => {
    const { user } = contactPage({ 'DELETE /activities/:id': reply(500) });
    const dialog = await openActivityDelete(user);
    await user.click(within(dialog).getByRole('button', { name: 'Delete activity' }));
    expect(await screen.findByText('It was not deleted. Try again.')).toBeInTheDocument();
  });
});
