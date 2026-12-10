import type { CalendarEvent, Customer, Person, Report } from '../../shared/crm';
import { isoDay } from './format';

export const demoPeople: Person[] = [
  { id: 'demo-admin', name: 'Marta Silva', role: 'admin', username: 'marta.silva', customerCount: 2 },
  { id: 'demo-sales', name: 'Diogo Santos', role: 'sales', username: 'diogo.santos', customerCount: 2 },
  { id: 'demo-call', name: 'Inês Costa', role: 'call', username: 'ines.costa', customerCount: 1 },
];
const examples = [
  ['Atelier Horizonte', 'Eletricidade', 'Em tratamento', 'demo-admin'], ['Casa do Vale', 'Solar', 'Em espera', 'demo-sales'], ['Oficina do Atlântico', 'Eletricidade', 'Adjudicado', 'demo-sales'], ['Pátio das Oliveiras', 'Gás', 'Em tratamento', 'demo-call'], ['Estúdio Cedro', 'Solar', 'Não Adjudicado', 'demo-admin'],
];
export const demoCustomers: Customer[] = examples.map(([name, service, status, ownerId], index) => ({ id: `demo-${index}`, name, nif: '', phone: '', email: '', address: '', services: [service], consumption: '', power: '', supplier: '', notes: 'Ficha fictícia para explorar a organização da carteira comercial.', status, ownerId, authorId: 'demo-admin', editable: false, createdAt: '2026-01-01' }));
export function demoEvents(): CalendarEvent[] {
  const now = new Date();
  const templates = [
    [-8, 'Revisão de carteira', '11:30', 3], [-4, 'Primeiro contacto', '15:00', 4], [-2, 'Reunião de equipa', '09:30', 0], [0, 'Contacto de seguimento', '10:00', 0], [1, 'Visita técnica', '11:30', 1], [4, 'Revisão de proposta', '14:00', 2], [7, 'Validação de consumos', '09:00', 3], [10, 'Ponto de situação', '15:30', 1],
  ] as const;
  return templates.map(([delta, title, time, index], i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + delta);
    const client = demoCustomers[index];
    return { id: `event-${i}`, date: isoDay(date), title, time, notes: 'Evento de demonstração. Não corresponde a um compromisso real.', ownerId: client.ownerId!, customerId: client.id, customerName: client.name, editable: false };
  });
}
export const demoReports: Report[] = demoCustomers.slice(0, 3).map((customer, i) => ({ id: `report-${i}`, customerId: customer.id, customerName: customer.name, authorId: demoPeople[i].id, authorName: demoPeople[i].name, note: ['Foram confirmados os dados do contrato. Aguardar o envio da última fatura.', 'Cliente interessado em avaliar uma instalação solar. Agendar visita técnica.', 'Condições comerciais confirmadas com o cliente.'][i], status: customer.status, createdAt: new Date(Date.now() - i * 86400000).toISOString() }));
