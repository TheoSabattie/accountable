import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Modal } from './Modal';
import { ConfirmDialog } from './ConfirmDialog';
import { t } from '../i18n';

type Props = {
  open: boolean;
  title: string;
  /** Unsaved changes: closing asks "Discard changes?" first. */
  dirty: boolean;
  saveLabel: string;
  saving?: boolean;
  onSubmit: () => void;
  onClose: () => void;
  children: ReactNode;
};

/** A side panel from the right that holds a form. */
export function Drawer({ open, title, dirty, saveLabel, saving, onSubmit, onClose, children }: Props) {
  const titleId = useId();
  const [confirming, setConfirming] = useState(false);

  const requestClose = () => (dirty ? setConfirming(true) : onClose());
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <>
      <Modal open={open} onCancel={requestClose} className="drawer" labelledBy={titleId}>
        <form className="drawer-form" onSubmit={submit} noValidate>
          <div className="drawer-head">
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="icon-button" aria-label={t('common.close')} onClick={requestClose}>
              <X aria-hidden="true" />
            </button>
          </div>
          <div className="drawer-body">{children}</div>
          <div className="drawer-foot">
            <button type="button" className="btn btn-secondary" onClick={requestClose}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saveLabel}
            </button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog
        open={confirming}
        title={t('common.discardTitle')}
        confirmLabel={t('common.discard')}
        cancelLabel={t('common.keepEditing')}
        onConfirm={() => {
          setConfirming(false);
          onClose();
        }}
        onCancel={() => setConfirming(false)}
      >
        <p>{t('common.discardBody')}</p>
      </ConfirmDialog>
    </>
  );
}
