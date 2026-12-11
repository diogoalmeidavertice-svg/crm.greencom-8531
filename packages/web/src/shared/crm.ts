export const statuses = ['Em espera', 'Em tratamento', 'Adjudicado', 'Não Adjudicado'] as const;
export const services = ['Eletricidade', 'Gás', 'Solar'] as const;
export const roles = ['admin', 'sales', 'call'] as const;
export type Role = typeof roles[number];
export const roleLabels: Record<Role, string> = { admin: 'Administrador', sales: 'Comercial', call: 'Call Center' };
export type Person = { id: string; name: string; username: string | null; role: Role; customerCount?: number };
export type Customer = { id: string; name: string; nif: string; phone: string; email: string; address: string; services: string[]; consumption: string; power: string; supplier: string; notes: string; status: string; ownerId: string | null; authorId: string | null; editable: boolean; createdAt: string };
export type CalendarEvent = { id: string; title: string; date: string; time: string; notes: string; ownerId: string; customerId: string | null; customerName: string | null; editable: boolean };
export type Report = { id: string; customerId: string; customerName: string; authorId: string; authorName: string; note: string; status: string; createdAt: string };

export const proposalInboxPath = '/pedidos-de-propostas';
export const proposalStatuses = ['Pendente', 'Em preparação', 'Enviada', 'Cancelada'] as const;
export const proposalInboxStatuses = [...proposalStatuses, 'Atribuído'] as const;
export type ProposalStatus = typeof proposalInboxStatuses[number];
export type ProposalIntake = { sourceId: string; name: string; nif: string; phone: string; email: string; address: string; services: string[]; consumption: string; power: string; supplier: string };

export const websiteRequestStatuses = proposalStatuses;
export type WebsiteRequestStatus = typeof websiteRequestStatuses[number];
