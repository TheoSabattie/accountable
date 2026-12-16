import type { ReactNode } from 'react';

type Props = {
  title?: string;
  sub?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
  labelledBy?: string;
};

export function Panel({ title, sub, action, className, children }: Props) {
  return (
    <section className={`panel${className ? ` ${className}` : ''}`} aria-label={title}>
      {(title || action) && (
        <div className="panel-head">
          {title && <h2>{title}</h2>}
          {sub && <span className="sub">{sub}</span>}
          <div className="grow" />
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
