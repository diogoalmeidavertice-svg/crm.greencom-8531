import { useState } from 'react';
import { ArrowUpRight, FileText, Send } from 'lucide-react';
import { services, statuses, type Customer, type Person } from '../../shared/crm';
import { client } from '../lib/api';
import { str, useAction } from '../lib/action';
import { demoReports } from '../lib/demo';
import { formatDay } from '../lib/format';
import { useProposals, useReports } from '../queries/crm';
import { Empty, ErrorNote, Loading, Modal, ReadOnly, Status } from './crm-ui';
import { CustomerWebsiteRequest } from './website-request-management';

export function CustomerDialog({ customer, actor, people, demo, onClose, onDone }: {customer?: Customer; actor: Person; people: Person[]; demo: boolean; onClose: () => void; onDone: (message: string) => void}) {
  const [tab, setTab] = useState('info');
  const [ownerDraft, setOwnerDraft] = useState<string>();
  const action = useAction(onDone);
  const readOnly = !!customer && !customer.editable;
  const canHistory = customer && (!readOnly || demo);
  const reports = useReports(!demo && !!canHistory && tab === 'history', customer?.id);
  const canPropose = !demo && !!customer?.editable && actor.role !== 'call';
  const proposals = useProposals(canPropose);
  const [remove, setRemove] = useState(false);
  const [confirmRequest, setConfirmRequest] = useState(false);
  const [sent, setSent] = useState('');
  const history = demo ? demoReports.filter(report => report.customerId === customer?.id) : reports.data ?? [];
  const allowOwner = actor.role === 'admin' || (!customer && actor.role === 'call');
  const ownerList = actor.role === 'call' ? people.filter(p => p.role !== 'call' || p.id === actor.id) : people;
  return <Modal title={customer?.name ?? 'Novo cliente'} subtitle={customer ? 'Ficha de cliente' : 'Adicione uma ficha à carteira comercial.'} onClose={onClose} wide>
    {readOnly && <ReadOnly />}
    {customer && canHistory && <fieldset className="tabs" aria-label="Secções da ficha"><button aria-pressed={tab === 'info'} onClick={() => setTab('info')}>Dados da ficha</button><button aria-pressed={tab === 'history'} onClick={() => setTab('history')}>Histórico de reports</button></fieldset>}
    {tab === 'history' ? <div className="history-list">
      {!demo && reports.isLoading ? <Loading label="A carregar histórico…"/> : !demo && reports.isError ? <ErrorNote message="Não foi possível carregar o histórico."/> : history.length ? history.map(report => <article className="history-entry" key={report.id}><div><strong>{report.authorName}</strong><Status value={report.status}/></div><small>{formatDay(new Date(report.createdAt), {dateStyle: 'medium', timeStyle: 'short'})}</small><p>{report.note}</p></article>) : <Empty icon={<FileText size={21}/>} title="Sem reports" description="Os contactos registados para este cliente aparecem aqui."/>}
    </div> : <form onSubmit={event => {
      event.preventDefault(); if (readOnly) return;
      const data = new FormData(event.currentTarget);
      void action.run(() => client.customers.save({ id: customer?.id, name: str(data, 'name'), nif: str(data, 'nif'), phone: str(data, 'phone'), email: str(data, 'email'), address: str(data, 'address'), services: data.getAll('services') as typeof services[number][], consumption: str(data, 'consumption'), power: str(data, 'power'), supplier: str(data, 'supplier'), status: str(data, 'status') as typeof statuses[number], notes: str(data, 'notes'), ownerId: allowOwner ? str(data, 'ownerId') || null : customer?.ownerId ?? actor.id }), customer ? 'Ficha atualizada.' : 'Cliente criado.');
    }}>
      <fieldset disabled={readOnly || action.busy} className="form-grid">
        <label className="full">Nome / Empresa<input name="name" aria-label="Nome / Empresa" required minLength={2} maxLength={160} defaultValue={customer?.name} /></label>
        <label>NIF<input name="nif" aria-label="NIF" inputMode="numeric" pattern="[0-9]{9}" maxLength={9} defaultValue={customer?.nif}/></label>
        <label>Telefone<input type="tel" name="phone" aria-label="Telefone" maxLength={250} defaultValue={customer?.phone}/></label>
        <label>Email<input type="email" name="email" aria-label="Email" maxLength={250} defaultValue={customer?.email}/></label>
        <label>Morada<input name="address" aria-label="Morada" maxLength={250} defaultValue={customer?.address}/></label>
        <div className="full services-fields"><span>Serviços</span><div>{services.map(service => <label key={service}><input type="checkbox" name="services" aria-label={service} value={service} defaultChecked={customer?.services.includes(service)} />{service}</label>)}</div></div>
        <label>Consumo<input name="consumption" aria-label="Consumo" maxLength={250} defaultValue={customer?.consumption}/></label>
        <label>Potência<input name="power" aria-label="Potência" maxLength={250} defaultValue={customer?.power}/></label>
        <label>Fornecedor atual<input name="supplier" aria-label="Fornecedor atual" maxLength={250} defaultValue={customer?.supplier}/></label>
        <label>Estado<select name="status" aria-label="Estado" defaultValue={customer?.status}>{statuses.map(state => <option key={state}>{state}</option>)}</select></label>
        {allowOwner ? <label className="full">Responsável<select name="ownerId" aria-label="Responsável" value={ownerDraft ?? customer?.ownerId ?? (actor.role === 'call' ? actor.id : '')} onChange={event => setOwnerDraft(event.target.value)}>{actor.role === 'admin' && <option value="">Sem responsável</option>}{ownerList.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}</select></label> : <label className="full">Responsável<input aria-label="Responsável" value={people.find(p => p.id === (customer?.ownerId ?? actor.id))?.name ?? 'Sem responsável'} readOnly /></label>}
        <label className="full">Notas<textarea name="notes" aria-label="Notas" maxLength={6000} rows={3} defaultValue={customer?.notes}/></label>
      </fieldset>
      {action.error && <ErrorNote message={action.error} />}
      <div className="modal-actions wrap">
        {customer && !demo && actor.role === 'admin' && <button className="button danger push" type="button" disabled={action.busy} onClick={() => {setRemove(!remove); setConfirmRequest(false);}}>Apagar ficha</button>}
        {canPropose && <button className="button secondary" type="button" disabled={!proposals.data?.enabled || action.busy} title={proposals.data?.enabled ? undefined : 'Integração de propostas não configurada'} onClick={() => {setConfirmRequest(!confirmRequest); setRemove(false);}}><Send size={15}/>{proposals.isLoading ? 'A verificar…' : 'Pedir propostas'}</button>}
        <button className="button secondary" type="button" onClick={onClose}>Fechar</button>
        {!readOnly && <button className="button primary" disabled={action.busy}>{action.busy ? 'A processar…' : 'Guardar ficha'}</button>}
      </div>
      {canPropose && !proposals.isLoading && !proposals.data?.enabled && <div className="fine-print">A integração de propostas não está configurada.</div>}
    </form>}
    {tab === 'info' && remove && customer && <div className="confirm-row"><span>Apagar a ficha e os respetivos reports? Os eventos mantêm-se.</span><button className="button danger" disabled={action.busy} onClick={() => void action.run(() => client.customers.remove({ id: customer.id }), 'Ficha apagada.')}>Confirmar</button></div>}
    {tab === 'info' && confirmRequest && customer && <div className="confirm-row neutral"><span>Enviar os dados guardados desta ficha para o CRM de propostas?</span><button className="button primary" disabled={action.busy} onClick={() => void action.run(async () => { const response = await client.proposals.request({ id: customer.id }); setSent(response.url); setConfirmRequest(false); window.open(response.url, '_blank', 'noopener,noreferrer'); })}>Enviar</button></div>}
    {tab === 'info' && customer && !demo && actor.role === 'admin' && <CustomerWebsiteRequest customerId={customer.id} people={people} onReassigned={() => setOwnerDraft(undefined)}/>}
    {sent && <div className="mini-note"><a className="text-button" href={sent} target="_blank" rel="noreferrer">Abrir pedido <ArrowUpRight size={15}/></a></div>}
  </Modal>;
}
