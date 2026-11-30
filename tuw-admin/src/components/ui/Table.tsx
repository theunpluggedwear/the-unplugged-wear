import React from 'react';

export interface TableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  children: React.ReactNode;
  /** Narrowest the table may get before it scrolls sideways (phones). */
  minWidth?: number;
  /** Names the scroll area for screen readers, e.g. "Orders". */
  label?: string;
}

/**
 * Tables keep a sensible minimum width and scroll sideways on small screens
 * instead of crushing columns. The scroll area is keyboard-focusable so it can
 * be scrolled with arrow keys.
 */
export function Table({ children, style = {}, className = '', minWidth = 680, label, ...props }: TableProps) {
  return (
    <div
      role="region"
      aria-label={label ?? 'Table'}
      tabIndex={0}
      className="tuw-table-scroll"
      style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}
    >
      <table
      style={{
        width: '100%',
        minWidth,
        borderCollapse: 'collapse',
        textAlign: 'left',
        fontFamily: 'var(--font-main)',
        fontSize: '13px',
        color: 'var(--tuw-text-primary, #262626)',
        ...style,
      }}
        className={className}
        {...props}
      >
        {children}
      </table>
    </div>
  );
}

export function TableHeader({ children, style = {}, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      style={{
        borderBottom: '1px solid var(--tuw-border-subtle, #E5E7EB)',
        backgroundColor: 'var(--tuw-bg-selected, #F8F5FF)',
        ...style,
      }}
      {...props}
    >
      {children}
    </thead>
  );
}

export function TableBody({ children, style = {}, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tbody style={{ ...style }} {...props}>
      {children}
    </tbody>
  );
}

export function TableRow({
  children,
  style = {},
  hoverable = true,
  className = '',
  ...props
}: React.HTMLAttributes<HTMLTableRowElement> & { hoverable?: boolean }) {
  // A clickable row must also work from the keyboard: Tab to it, Enter or Space to open.
  const clickable = typeof props.onClick === 'function';
  const onKeyDown = clickable
    ? (event: React.KeyboardEvent<HTMLTableRowElement>) => {
        props.onKeyDown?.(event);
        if (event.defaultPrevented || event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.currentTarget.click();
        }
      }
    : props.onKeyDown;
  return (
    <tr
      tabIndex={clickable ? 0 : undefined}
      className={[hoverable ? 'tuw-row-hover' : '', clickable ? 'tuw-row-clickable' : '', className].filter(Boolean).join(' ') || undefined}
      style={{
        borderBottom: '1px solid var(--tuw-border-subtle, #E5E7EB)',
        transition: 'background-color 0.1s ease',
        ...style,
      }}
      {...props}
      onKeyDown={onKeyDown}
    >
      {children}
    </tr>
  );
}

export function TableHead({ children, style = {}, ...props }: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      scope="col"
      style={{
        padding: '14px 16px',
        fontSize: '16px',
        fontWeight: 700,
        color: 'var(--tuw-text-primary, #262626)',
        letterSpacing: 'normal',
        fontFamily: 'var(--font-main)',
        whiteSpace: 'nowrap',
        ...style,
      }}
      {...props}
    >
      {children}
    </th>
  );
}

export function TableCell({ children, style = {}, ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td
      style={{
        padding: '16px',
        fontSize: '13px',
        fontWeight: 400,
        color: 'var(--tuw-text-primary, #262626)',
        verticalAlign: 'middle',
        fontFamily: 'var(--font-main)',
        ...style,
      }}
      {...props}
    >
      {children}
    </td>
  );
}
