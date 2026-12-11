import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { orpc } from '../lib/api';

export type WebsiteInboxCursor = { id: string; receivedAt: string };
export const useWebsiteInbox = (before?: WebsiteInboxCursor) => useQuery(orpc.websiteInbox.list.queryOptions({ input: { before }, retry: false }));
export const useWebsiteDetail = (id: string) => useQuery(orpc.websiteInbox.detail.queryOptions({ input: { id }, retry: false }));
export const useWebsiteDownload = () => useMutation(orpc.websiteInbox.download.mutationOptions({ gcTime: 0 }));
export const useWebsiteForCustomer = (customerId: string) => useQuery(orpc.websiteInbox.forCustomer.queryOptions({ input: { customerId }, retry: false }));
export type WebsiteWorkflow = NonNullable<ReturnType<typeof useWebsiteForCustomer>['data']>;

export function useWebsiteWorkflowActions() {
  const query = useQueryClient();
  const inbox = () => query.invalidateQueries({ queryKey: orpc.websiteInbox.key() });
  const portfolio = () => Promise.all([
    query.invalidateQueries({ queryKey: orpc.customers.key() }),
    query.invalidateQueries({ queryKey: orpc.team.key() }),
  ]);
  return {
    status: useMutation(orpc.websiteInbox.setStatus.mutationOptions({ onSettled: inbox })),
    assign: useMutation(orpc.websiteInbox.assign.mutationOptions({ onSettled: () => Promise.all([inbox(), portfolio()]) })),
    remove: useMutation(orpc.websiteInbox.remove.mutationOptions({ onSettled: inbox })),
  };
}
