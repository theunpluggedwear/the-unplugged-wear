import type { Metadata } from 'next';
import AddressesSection from '../../_components/AddressesSection';

export const metadata: Metadata = {
  title: 'Addresses | The Unplugged Wear',
  description: 'Your saved delivery addresses.',
  robots: { index: false, follow: true },
};

export default function AccountAddressesPage() {
  return <AddressesSection />;
}