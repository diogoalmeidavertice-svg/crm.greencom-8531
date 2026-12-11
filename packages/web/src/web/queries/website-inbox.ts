import { useMutation, useQuery } from '@tanstack/react-query';
import { orpc } from '../lib/api';

export type WebsiteInboxCursor = { id: string; receivedAt: string };
export const useWebsiteInbox = (before?: WebsiteInboxCursor) => useQuery(orpc.websiteInbox.list.queryOptions({ input: { before }, retry: false }));
export const useWebsiteDetail = (id: string) => useQuery(orpc.websiteInbox.detail.queryOptions({ input: { id }, retry: false }));
export const useWebsiteDownload = () => useMutation(orpc.websiteInbox.download.mutationOptions({ gcTime: 0 }));
