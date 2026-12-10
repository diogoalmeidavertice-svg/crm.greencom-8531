import { useQuery, useQueryClient } from '@tanstack/react-query';
import { orpc } from '../lib/api';

export const useSetup = (enabled: boolean) => useQuery(orpc.access.status.queryOptions({ enabled, retry: false }));
export const useMe = (enabled: boolean) => useQuery(orpc.access.me.queryOptions({ enabled, retry: false }));
export const useDirectory = (enabled: boolean) => useQuery(orpc.team.directory.queryOptions({ enabled }));
export const useTeam = (enabled: boolean) => useQuery(orpc.team.list.queryOptions({ enabled }));
export const useCustomers = (enabled: boolean) => useQuery(orpc.customers.list.queryOptions({ enabled }));
export const useCalendar = (input: Parameters<typeof orpc.calendar.list.queryOptions>[0]['input'], enabled: boolean) => useQuery(orpc.calendar.list.queryOptions({ input, enabled }));
export const useReports = (enabled: boolean, customerId?: string) => useQuery(orpc.reports.list.queryOptions({ input: { customerId }, enabled }));
export const useProposals = (enabled: boolean) => useQuery(orpc.proposals.status.queryOptions({ enabled }));
export function useRefresh() {
  const query = useQueryClient();
  return () => query.invalidateQueries();
}
