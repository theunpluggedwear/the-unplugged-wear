import 'server-only';
import { sql } from 'drizzle-orm';
import { getDb } from '../../platform/db/index.ts';
import { AppError } from '../../platform/errors/index.ts';
import * as svc from './service.ts';
import { getReportOverview, type ReportPeriod } from './report-overview.ts';
import { getReportCustomers, getReportSales } from './report-sales.ts';
import { getReportOperations } from './report-operations.ts';
import { getReportSearch, getReportTraffic as getReportTrafficForPeriod } from './report-traffic.ts';

async function requirePermission(actorId: string, permission: string): Promise<void> {
  const { rows } = await getDb().execute<{ ok: boolean }>(sql`
    SELECT EXISTS (
      SELECT 1 FROM user_roles ur JOIN role_permissions rp ON rp.role_id = ur.role_id
      JOIN permissions p ON p.id = rp.permission_id
      WHERE ur.user_id = ${actorId}::uuid AND p.slug = ${permission}
    ) AS ok`);
  if (rows[0]?.ok !== true) throw new AppError('FORBIDDEN', `${permission} is required.`);
}

export async function adminGetDashboard(actorId: string, range?: svc.DateRangeFilter) {
  await requirePermission(actorId, 'order.view');
  return svc.cachedGetDashboardSummary(range);
}

export async function adminGetDashboardKpis(actorId: string, range?: svc.DateRangeFilter) {
  await requirePermission(actorId, 'order.view');
  return svc.cachedGetDashboardKpis(range);
}

export async function adminGetDashboardSales(actorId: string, range?: svc.DateRangeFilter) {
  await requirePermission(actorId, 'order.view');
  return svc.cachedGetDashboardSales(range);
}

export async function adminGetDashboardProducts(actorId: string, range?: svc.DateRangeFilter) {
  await requirePermission(actorId, 'order.view');
  return svc.cachedGetDashboardProducts(range);
}

export async function adminGetDashboardInventory(actorId: string) {
  await requirePermission(actorId, 'order.view');
  return svc.cachedGetDashboardInventory();
}

export async function adminGetDashboardRecent(actorId: string, range?: svc.DateRangeFilter) {
  await requirePermission(actorId, 'order.view');
  return svc.cachedGetDashboardRecent(range);
}

export async function adminGetReport(actorId: string) {
  await requirePermission(actorId, 'report.view');
  return svc.cachedGetReportSummary();
}

export async function adminGetReportKpis(actorId: string) {
  await requirePermission(actorId, 'report.view');
  return svc.cachedGetReportKpis();
}

export async function adminGetReportDemand(actorId: string) {
  await requirePermission(actorId, 'report.view');
  return svc.cachedGetReportSearchDemand();
}

export async function adminGetReportTopProducts(actorId: string) {
  await requirePermission(actorId, 'report.view');
  return svc.cachedGetReportTopProducts();
}

export async function adminGetReportTraffic(actorId: string) {
  await requirePermission(actorId, 'report.view');
  return svc.cachedGetReportTraffic();
}

export async function adminListAbandoned(actorId: string) {
  await requirePermission(actorId, 'order.view');
  return svc.cachedListAbandonedCarts();
}

export async function adminGetAbandonedStats(actorId: string) {
  await requirePermission(actorId, 'order.view');
  return svc.cachedGetAbandonedStats();
}

export async function adminRemindAbandoned(id: string, actorId: string) {
  await requirePermission(actorId, 'order.update_status');
  return svc.markAbandonedReminded(id, actorId);
}

export async function adminGetReportOverview(actorId: string, period: ReportPeriod) {
  await requirePermission(actorId, 'report.view');
  return getReportOverview(period);
}

export async function adminGetReportSales(actorId: string, period: ReportPeriod) {
  await requirePermission(actorId, 'report.view');
  return getReportSales(period);
}

export async function adminGetReportCustomers(actorId: string, period: ReportPeriod) {
  await requirePermission(actorId, 'report.view');
  return getReportCustomers(period);
}

export async function adminGetReportOperations(actorId: string, period: ReportPeriod) {
  await requirePermission(actorId, 'report.view');
  return getReportOperations(period);
}

export async function adminGetReportTrafficForPeriod(actorId: string, period: ReportPeriod) {
  await requirePermission(actorId, 'report.view');
  return getReportTrafficForPeriod(period);
}

export async function adminGetReportSearch(actorId: string, period: ReportPeriod) {
  await requirePermission(actorId, 'report.view');
  return getReportSearch(period);
}
