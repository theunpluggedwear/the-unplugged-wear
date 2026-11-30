import { session } from '@/server/session';
import DesignSystemView from './DesignSystemView';

export default async function DesignSystemPage() {
  await session.requireStaff('settings.manage', '/design-system');
  return <DesignSystemView />;
}
