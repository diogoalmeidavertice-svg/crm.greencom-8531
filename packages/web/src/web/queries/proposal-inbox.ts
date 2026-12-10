import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { orpc } from '../lib/api';

export const useProposalInbox = () => useQuery(orpc.proposalInbox.list.queryOptions({ retry: false }));
export const useProposalDetail = (id: string) => useQuery(orpc.proposalInbox.detail.queryOptions({ input: { id }, retry: false }));
export function useProposalStatus() {
  const query = useQueryClient();
  return useMutation(orpc.proposalInbox.setStatus.mutationOptions({
    onSuccess: () => query.invalidateQueries({ queryKey: orpc.proposalInbox.key() }),
  }));
}

export function useAssignProposal() {
  const query = useQueryClient();
  return useMutation(orpc.proposalInbox.assign.mutationOptions({ onSuccess: async () => {
    await Promise.all([
      query.invalidateQueries({ queryKey: orpc.proposalInbox.key() }),
      query.invalidateQueries({ queryKey: orpc.customers.key() }),
      query.invalidateQueries({ queryKey: orpc.team.key() }),
    ]);
  }}));
}
export function useRemoveProposal() {
  const query = useQueryClient();
  return useMutation(orpc.proposalInbox.remove.mutationOptions({
    onSettled: () => query.invalidateQueries({ queryKey: orpc.proposalInbox.list.key() }),
  }));
}
