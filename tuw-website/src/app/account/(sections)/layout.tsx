import type { ReactNode } from 'react';
import AccountShell from '../_components/AccountShell';

export default function AccountSectionsLayout({ children }: { children: ReactNode }) {
  return <AccountShell>{children}</AccountShell>;
}
