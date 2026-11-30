export const instant = false;
import * as customers from '@tuw/heart/modules/customers';
import { adminCustomerOrders } from '@tuw/heart/modules/orders';
import { session } from '@/server/session';
import CustomersView from './_components/CustomersView';



export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; perPage?: string; customer?: string }> }) {
  const claims = await session.requireStaff('customer.view', '/customers');
  const params = await searchParams;
  const query = customers.customerSchemas.customerList.safeParse(params);
  const { q, page, perPage } = query.success ? query.data : {};
  const validId = params.customer && /^[0-9a-f-]{36}$/i.test(params.customer) ? params.customer : null;
  const [list, stats, detail, history] = await Promise.all([
    customers.listCustomers({ q, page, perPage: perPage ?? 10 }),
    customers.customerStats(),
    validId ? customers.getCustomerDetail(validId).catch(() => null) : Promise.resolve(null),
    // Order history needs order access too; without it the profile simply hides the list.
    validId && claims.perms.includes('order.view') ? adminCustomerOrders(validId).catch(() => null) : Promise.resolve(null),
  ]);
  return <CustomersView list={list} stats={stats} detail={detail} history={history ? { ...history, profileId: validId! } : null} storefrontOrigin={process.env.STOREFRONT_URL ?? ''} selectedId={params.customer ?? null} query={q ?? ''} />;
}
