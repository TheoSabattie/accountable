/**
 * Opens the record forms (in the drawer) and the delete dialogs from
 * anywhere: tables, record pages, the pipeline and the dashboard.
 */
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useToast } from '../components/Toast';
import { OrganizationForm } from './OrganizationForm';
import { ContactForm } from './ContactForm';
import { DealForm } from './DealForm';
import { ActivityForm, type ActivityLink } from './ActivityForm';
import { DeleteOrganization } from './DeleteOrganization';
import { DeleteContact } from './DeleteContact';
import { DeleteDeal } from './DeleteDeal';
import { DeleteActivity } from './DeleteActivity';
import { ApiError, type ContactInput, type DealInput } from '../lib/api';
import type { Activity, Contact, Deal, Organization, SavedDeal } from '../lib/types';
import { isClosed } from '../lib/deals';
import { formatDate } from '../lib/format';
import { stageLabel, t } from '../i18n';

type Open =
  | { kind: 'organization'; record?: Organization }
  | { kind: 'contact'; record?: Contact; defaults?: Partial<ContactInput> }
  | { kind: 'deal'; record?: Deal; defaults?: Partial<DealInput> }
  | { kind: 'activity'; record?: Activity; link?: ActivityLink };

type Delete =
  | { kind: 'organization'; id: number; name: string }
  | { kind: 'contact'; id: number; name: string }
  | { kind: 'deal'; id: number; name: string }
  | { kind: 'activity'; record: Activity };

type Options = {
  /** After a save: such as opening the new record's page. */
  onSaved?: (saved: { id: number }) => void;
  /** After a delete: the page to go back to. */
  thenGoTo?: string;
};

type Forms = {
  openForm: (form: Open, options?: Options) => void;
  confirmDelete: (target: Delete, options?: Options) => void;
};

const FormsContext = createContext<Forms>({ openForm: () => {}, confirmDelete: () => {} });

export function useForms() {
  return useContext(FormsContext);
}

/** The toasts after a deal moved to Won or Lost (spec §6.6), shared with the pipeline. */
export function closedDealToasts(
  deal: SavedDeal | (Deal & { new_customer?: SavedDeal['new_customer'] }),
): string[] {
  const messages = [
    t('pipeline.closedToast', {
      name: deal.name,
      stage: stageLabel(deal.stage),
      date: formatDate(deal.close_date),
    }),
  ];
  if (deal.new_customer)
    messages.push(t('pipeline.customerToast', { name: deal.new_customer.name }));
  return messages;
}

export function FormsProvider({ children }: { children: ReactNode }) {
  const [form, setForm] = useState<{ open: Open; options: Options; key: number } | null>(null);
  const [removal, setRemoval] = useState<{ target: Delete; options: Options } | null>(null);
  const toast = useToast();
  const navigate = useNavigate();

  const openForm = useCallback(
    (open: Open, options: Options = {}) => setForm({ open, options, key: Date.now() }),
    [],
  );
  const confirmDelete = useCallback(
    (target: Delete, options: Options = {}) => setRemoval({ target, options }),
    [],
  );

  const closeForm = () => setForm(null);
  const saved = (name: string, record: { id: number }) => {
    toast(t('common.saved', { name }));
    form?.options.onSaved?.(record);
    closeForm();
  };

  const deleted = (name: string) => {
    toast(t('common.deleted', { name }));
    const goTo = removal?.options.thenGoTo;
    setRemoval(null);
    if (goTo) navigate(goTo);
  };
  const deleteFailed = (error: unknown) => {
    const status = error instanceof ApiError ? error.status : 0;
    if (status === 422) {
      // The linked records changed since the dialog opened: it stays open
      // and shows them again (every query refreshes after a write).
      toast(t('delete.changed'), 'error');
      return;
    }
    toast(status === 404 ? t('common.notFound') : t('delete.failed'), 'error');
    setRemoval(null);
  };

  const renderForm = () => {
    if (!form) return null;
    const { open, key } = form;
    switch (open.kind) {
      case 'organization':
        return (
          <OrganizationForm
            key={key}
            record={open.record}
            onClose={closeForm}
            onSaved={(o) => saved(o.name, o)}
          />
        );
      case 'contact':
        return (
          <ContactForm
            key={key}
            record={open.record}
            defaults={open.defaults}
            onClose={closeForm}
            onSaved={(c) => saved(c.name, c)}
          />
        );
      case 'deal':
        return (
          <DealForm
            key={key}
            record={open.record}
            defaults={open.defaults}
            onClose={closeForm}
            onSaved={(deal, previous) => {
              saved(deal.name, deal);
              if (isClosed(deal.stage) && (!previous || previous.stage !== deal.stage)) {
                closedDealToasts(deal).forEach((m) => toast(m));
              }
            }}
          />
        );
      case 'activity':
        return (
          <ActivityForm
            key={key}
            record={open.record}
            link={open.link ?? {}}
            onClose={closeForm}
            onSaved={(a) => {
              toast(t('activities.saved'));
              form.options.onSaved?.(a);
              closeForm();
            }}
          />
        );
    }
  };

  const renderDelete = () => {
    if (!removal) return null;
    const { target } = removal;
    const close = () => setRemoval(null);
    switch (target.kind) {
      case 'organization':
        return (
          <DeleteOrganization
            {...target}
            onClose={close}
            onDeleted={() => deleted(target.name)}
            onError={deleteFailed}
          />
        );
      case 'contact':
        return (
          <DeleteContact
            {...target}
            onClose={close}
            onDeleted={() => deleted(target.name)}
            onError={deleteFailed}
          />
        );
      case 'deal':
        return (
          <DeleteDeal
            {...target}
            onClose={close}
            onDeleted={() => deleted(target.name)}
            onError={deleteFailed}
          />
        );
      case 'activity':
        return (
          <DeleteActivity
            record={target.record}
            onClose={close}
            onDeleted={() => {
              toast(t('activities.deletedToast'));
              setRemoval(null);
            }}
            onError={deleteFailed}
          />
        );
    }
  };

  return (
    <FormsContext.Provider value={{ openForm, confirmDelete }}>
      {children}
      {renderForm()}
      {renderDelete()}
    </FormsContext.Provider>
  );
}
