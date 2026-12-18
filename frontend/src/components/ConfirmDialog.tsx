import { useId, type ReactNode } from 'react';
import { Modal } from './Modal';
import { t } from '../i18n';

type Props = {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  disabled?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = t('common.cancel'),
  danger = true,
  disabled = false,
  busy = false,
  onConfirm,
  onCancel,
}: Props) {
  const titleId = useId();
  return (
    <Modal open={open} onCancel={onCancel} className="confirm" labelledBy={titleId}>
      <h2 id={titleId}>{title}</h2>
      {children && <div className="confirm-body">{children}</div>}
      <div className="confirm-actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          {cancelLabel}
        </button>
        <button
          type="button"
          className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
          disabled={disabled || busy}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
