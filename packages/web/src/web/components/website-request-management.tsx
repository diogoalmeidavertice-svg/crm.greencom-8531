import { useState } from 'react';
import { ChevronRight, Trash2, UserPlus } from 'lucide-react';
import { Link } from 'wouter';
import { roleLabels, websiteRequestStatuses, type Person, type WebsiteRequestStatus } from '../../shared/crm';
import { useWebsiteForCustomer, useWebsiteWorkflowActions, type WebsiteWorkflow } from '../queries/website-inbox';
import { ErrorNote, Loading, Modal, errMessage } from './crm-ui';
import { websiteInboxLabel, websiteInboxPath } from '../lib/website-inbox';

type Props = { people: Person[]; notify: (message: string) => void; onRemoved?: () => void; onReassigned?: () => void };
export function CustomerWebsiteRequest({ customerId, people, onReassigned }: { customerId: string; people: Person[]; onReassigned: () => void }) {
  const query = useWebsiteForCustomer(customerId);
  const [message, notify] = useState('');
  if (query.isPending) return <Loading label="A verificar pedidos do site…"/>;
  if (query.isError) return <ErrorNote message="Não foi possível verificar o pedido do site associado."/>;
  return <>
    {query.data && <section className="website-customer-workflow" aria-label={`Pedido associado — ${websiteInboxLabel}`}>
      <div className="website-workflow-heading"><strong>{websiteInboxLabel}</strong><Link className="text-button" href={`${websiteInboxPath}/${query.data.id}`}>Abrir pedido do site <ChevronRight size={15}/></Link></div>
      <WebsiteRequestManagement key={query.data.id} row={query.data} people={people} notify={notify} onReassigned={onReassigned} inCustomer/>
    </section>}
    {message && <output className="mini-note">{message}</output>}
  </>;
}

export function WebsiteRequestManagement({ row, people, notify, onRemoved, onReassigned, inCustomer = false }: Props & { row: WebsiteWorkflow; inCustomer?: boolean }) {
  const { status, assign, remove } = useWebsiteWorkflowActions();
  const [choice, setChoice] = useState<WebsiteRequestStatus>();
  const [dialog, setDialog] = useState<'assign' | 'remove'>();
  const [owner, setOwner] = useState('');
  const busy = status.isPending || assign.isPending || remove.isPending;
  const deleting = !!row.deletionStartedAt;
  const close = () => { if (!busy) setDialog(undefined); };
  const responsible = people.find(person => person.id === row.ownerId)?.name;
  return <>
    {!deleting && <section className="panel"><div className="panel-head"><div><h2>Seguimento</h2><p>Estado do pedido do site, independente do estado da ficha. Não envia emails.</p></div></div>
      <form className="proposal-status-form" onSubmit={event => {
        event.preventDefault();
        if (choice && choice !== row.status) status.mutate({ id: row.id, status: choice }, { onSuccess: () => {
          setChoice(undefined); notify('Estado do pedido atualizado.');
        } });
      }}>
        <div className="filters"><select aria-label="Estado do pedido do site" value={choice ?? row.status} disabled={busy} onChange={e => setChoice(e.target.value as WebsiteRequestStatus)}>{websiteRequestStatuses.map(value => <option key={value}>{value}</option>)}</select><button className="button primary" disabled={busy || !choice || choice === row.status}>{status.isPending ? 'A guardar…' : 'Guardar estado'}</button></div>
        {status.isError && <ErrorNote message={errMessage(status.error)}/>}
      </form>
    </section>}
    <section className="panel"><div className="panel-head"><div><h2>Gestão do pedido</h2><p>{deleting ? 'A eliminação não foi concluída. Volte a tentar para remover o pedido e os anexos.' : row.customerId ? `Ficha associada${responsible ? ` · Responsável: ${responsible}` : ' · Sem responsável'}` : 'Crie uma ficha em Clientes e escolha quem fica responsável.'}</p></div></div>
      <div className="filters">
        {!deleting && <button type="button" className="button primary" disabled={busy} onClick={() => { assign.reset(); setOwner(row.ownerId ?? ''); setDialog('assign'); }}><UserPlus size={16}/> Atribuir cliente</button>}
        {!inCustomer && row.customerId && <Link href="/clientes" className="button secondary">Ir para Clientes <ChevronRight size={16}/></Link>}
        <button type="button" className="button danger" disabled={busy} onClick={() => { remove.reset(); setDialog('remove'); }}><Trash2 size={16}/> {deleting ? 'Concluir eliminação' : 'Eliminar pedido'}</button>
      </div>
    </section>
    {dialog === 'assign' && <Modal title="Atribuir cliente" subtitle={row.customerId ? 'Altere o responsável da ficha associada. Não será criada outra ficha.' : 'Será criada uma nova ficha em Clientes, sem procurar fichas existentes.'} onClose={close}>
      <form onSubmit={event => {
        event.preventDefault();
        if (owner) assign.mutate({ id: row.id, ownerId: owner }, { onSuccess: result => {
          setDialog(undefined); onReassigned?.(); notify(result.created ? 'Cliente criado e atribuído ao responsável.' : 'Responsável da ficha atualizado.');
        } });
      }}>
        <label>Responsável pela ficha<select required value={owner} disabled={busy} onChange={e => setOwner(e.target.value)}><option value="">Escolher responsável</option>{people.map(person => <option key={person.id} value={person.id}>{person.name} — {roleLabels[person.role]}</option>)}</select></label>
        {assign.isError && <ErrorNote message={errMessage(assign.error)}/>}
        <div className="modal-actions"><button type="button" className="button secondary" disabled={busy} onClick={close}>Cancelar</button><button className="button primary" disabled={!owner || busy || owner === row.ownerId}>{assign.isPending ? 'A atribuir…' : 'Confirmar atribuição'}</button></div>
      </form>
    </Modal>}
    {dialog === 'remove' && <Modal title="Eliminar pedido?" subtitle="O pedido do site e os respetivos anexos serão eliminados. A ficha em Clientes, se existir, não será apagada." onClose={close}>
      {remove.isError && <ErrorNote message={errMessage(remove.error)}/>}
      <div className="modal-actions"><button type="button" className="button secondary" disabled={busy} onClick={close}>Cancelar</button><button type="button" className="button danger" disabled={busy} onClick={() => {
        void remove.mutateAsync({ id: row.id }).then(() => {
          notify('Pedido do site eliminado.'); onRemoved?.();
        }, () => {});
      }}>{remove.isPending ? 'A eliminar…' : 'Confirmar eliminação'}</button></div>
    </Modal>}
  </>;
}
