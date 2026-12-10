import { useState } from 'react';
import { ArrowLeft, ChevronRight, Download, Inbox, LockKeyhole, Search, Trash2, UserPlus } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { proposalInboxPath, proposalInboxStatuses, proposalStatuses, roleLabels, type Person, type ProposalStatus } from '../../shared/crm';
import { Avatar, Empty, ErrorNote, errMessage, Loading, Modal } from '../components/crm-ui';
import { client } from '../lib/api';
import { formatDay, searchKey } from '../lib/format';
import { useAssignProposal, useProposalDetail, useProposalInbox, useProposalStatus, useRemoveProposal } from '../queries/proposal-inbox';

const formatReceived = (value: string) => formatDay(new Date(value), { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Lisbon' });
const badge = (status: ProposalStatus) => <span className={`status status-${proposalInboxStatuses.indexOf(status)}`}><i/>{status}</span>;

export default function ProposalInbox({ requestId, people, notify }: { requestId?: string; people: Person[]; notify: (text: string) => void }) {
  return requestId ? <ProposalDetail key={requestId} id={requestId} people={people} notify={notify}/> : <InboxList/>;
}
function InboxList() {
  const query = useProposalInbox();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const requests = query.data ?? [];
  const rows = requests.filter(row => (!status || row.status === status) && [row.name, row.sourceId].some(value => searchKey(value).includes(searchKey(search))));
  const offset = Math.min(page, Math.max(0, Math.ceil(rows.length / 20) - 1));
  return <>
    <header className="page-head"><div><div className="eyebrow"><i/> INTEGRAÇÃO EXTERNA</div><h1>Pedidos de propostas</h1><p>Receba e acompanhe os pedidos enviados pelo RZEnergy CRM.</p></div></header>
    <section className="panel">
      <div className="panel-head"><div><h2>Caixa de entrada</h2><p>{query.isSuccess ? `${requests.filter(row => row.status === 'Pendente').length} pendentes · ` : ''}Acesso reservado a administradores</p></div><span className="small-icon"><Inbox size={18}/></span></div>
      <div className="filters">
        <label className="search"><Search size={18}/><input aria-label="Pesquisar pedidos" placeholder="Pesquisar por cliente ou referência de origem" value={search} onChange={e => {setSearch(e.target.value); setPage(0);}}/></label>
        <select aria-label="Filtrar pedidos por estado" value={status} onChange={e => {setStatus(e.target.value); setPage(0);}}><option value="">Todos os estados</option>{proposalInboxStatuses.map(value => <option key={value}>{value}</option>)}</select>
      </div>
      {query.isPending ? <Loading label="A carregar pedidos…"/> : query.isError ? <ErrorNote message="Não foi possível carregar os pedidos."/> : !rows.length ? <Empty icon={<Inbox size={22}/>} title={search || status ? 'Sem resultados' : 'Ainda não há pedidos'} description={search || status ? 'Altere a pesquisa ou o filtro de estado.' : 'Os pedidos enviados pelo RZEnergy CRM aparecem aqui.'}/> : <>
        <div className="table-scroll"><table aria-label="Pedidos recebidos"><thead><tr><th>Cliente / Referência de origem</th><th>Recebido em</th><th>Estado</th><th>Pedido</th></tr></thead><tbody>{rows.slice(offset * 20, (offset + 1) * 20).map(row => <tr key={row.id}>
          <td><div className="person-cell"><Avatar name={row.name}/><span><strong>{row.name}</strong><small>{row.sourceId}</small></span></div></td><td><time dateTime={row.receivedAt}>{formatReceived(row.receivedAt)}</time></td><td>{row.deletionStartedAt ? <span className="status status-3">Eliminação pendente</span> : badge(row.status)}</td><td><Link className="text-button" href={`${proposalInboxPath}/${row.id}`} aria-label={`Abrir pedido de ${row.name}`}>Abrir <ChevronRight size={15}/></Link></td>
        </tr>)}</tbody></table></div>
        {rows.length > 20 && <div className="pagination"><span>{offset * 20 + 1}–{Math.min((offset + 1) * 20, rows.length)} de {rows.length}</span><div><button className="button secondary" disabled={!offset} onClick={() => setPage(offset - 1)}>Anterior</button><button className="button secondary" disabled={(offset + 1) * 20 >= rows.length} onClick={() => setPage(offset + 1)}>Seguinte</button></div></div>}
      </>}
    </section>
  </>;
}
function ProposalDetail({ id, people, notify }: { id: string; people: Person[]; notify: (text: string) => void }) {
  const query = useProposalDetail(id);
  const mutation = useProposalStatus();
  const assign = useAssignProposal();
  const remove = useRemoveProposal();
  const [, navigate] = useLocation();
  const [dialog, setDialog] = useState<'assign' | 'remove'>();
  const [owner, setOwner] = useState('');
  const closeDialog = () => { if (!assign.isPending && !remove.isPending) setDialog(undefined); };
  const [choice, setChoice] = useState<typeof proposalStatuses[number]>();
  const row = query.data;
  const [downloading, setDownloading] = useState(false);
  const [attachmentError, setAttachmentError] = useState('');
  const download = async (attachmentId: string) => {
    setDownloading(true);
    setAttachmentError('');
    try {
      const { url } = await client.proposalInbox.downloadPdf({ id, attachmentId });
      const link = document.createElement('a');
      link.href = url;
      link.rel = 'noreferrer';
      link.click();
    } catch (error) { setAttachmentError(errMessage(error)); }
    finally { setDownloading(false); }
  };
  return <>
    <div><Link className="text-button" href={proposalInboxPath}><ArrowLeft size={16}/> Voltar aos pedidos</Link></div>
    <header className="page-head"><div><div className="eyebrow"><i/> PEDIDO DE PROPOSTA</div><h1>{row?.name ?? 'Detalhe do pedido'}</h1><p>{row ? <>RZEnergy CRM · Recebido em <time dateTime={row.receivedAt}>{formatReceived(row.receivedAt)}</time></> : 'Pedido recebido por integração externa.'}</p></div>{row && (row.deletionStartedAt || remove.isError ? <span className="status status-3">Eliminação pendente</span> : badge(row.status))}</header>
    {query.isPending ? <Loading label="A carregar pedido…"/> : query.isError ? <ErrorNote message={errMessage(query.error)}/> : row && <>
      <section className="panel"><div className="panel-head"><div><h2>Dados recebidos</h2><p>Informação enviada pelo CRM de origem</p></div><span className="small-icon"><LockKeyhole size={17}/></span></div>
        <dl className="proposal-fields">{([
          ['Referência de origem', row.sourceId], ['NIF', row.details.nif], ['Telefone', row.details.phone], ['Email', row.details.email], ['Morada', row.details.address], ['Serviços', row.details.services.join(', ')], ['Consumo', row.details.consumption], ['Potência', row.details.power], ['Fornecedor atual', row.details.supplier],
        ] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}</dl>
      </section>
      {!row.deletionStartedAt && !remove.isError && !!row.attachments.length && <section className="panel">
        <div className="panel-head"><div><h2>Anexos PDF</h2><p>Documentos recebidos com este pedido</p></div></div>
        <ul>{row.attachments.map(file => <li key={file.id}><button type="button" className="text-button" disabled={downloading}
          onClick={() => void download(file.id)}><Download size={16}/> Descarregar {file.name}</button></li>)}</ul>
        {attachmentError && <ErrorNote message={attachmentError}/>}
      </section>}
      {!row.deletionStartedAt && !remove.isError && row.status !== 'Atribuído' && <section className="panel"><div className="panel-head"><div><h2>Seguimento</h2><p>Alterar o estado não envia uma proposta nem modifica a ficha original.</p></div></div>
        <form className="proposal-status-form" onSubmit={e => {e.preventDefault(); if (choice && choice !== row.status) mutation.mutate({ id, status: choice }, { onSuccess: () => {setChoice(undefined); notify('Estado do pedido atualizado.');} });}}>
          <div className="filters"><select aria-label="Estado do pedido" value={choice ?? row.status} disabled={mutation.isPending} onChange={e => setChoice(e.target.value as typeof proposalStatuses[number])}>{proposalStatuses.map(value => <option key={value}>{value}</option>)}</select><button className="button primary" disabled={!choice || choice === row.status || mutation.isPending}>{mutation.isPending ? 'A guardar…' : 'Guardar estado'}</button></div>
          {mutation.isError && <ErrorNote message={errMessage(mutation.error)}/>}
        </form>
      </section>}
      <section className="panel"><div className="panel-head"><div><h2>Gestão do pedido</h2><p>{row.deletionStartedAt || remove.isError ? 'A eliminação não foi concluída. Volte a tentar para remover o pedido e os PDFs.' : row.status === 'Atribuído' ? (row.customerId ? 'O pedido fica aqui como histórico. Pode gerir o responsável em Clientes.' : 'A ficha associada já não está disponível em Clientes.') : 'Escolha quem fica responsável pela ficha em Clientes.'}</p></div></div>
        <div className="filters">
          {!row.deletionStartedAt && !remove.isError && row.status !== 'Atribuído' && <button className="button primary" onClick={() => {assign.reset(); setOwner(''); setDialog('assign');}}><UserPlus size={16}/> Atribuir cliente</button>}
          {row.status === 'Atribuído' && row.customerId && <Link href="/clientes" className="button secondary">Ir para Clientes <ChevronRight size={16}/></Link>}
          <button className="button danger" onClick={() => setDialog('remove')}><Trash2 size={16}/> {row.deletionStartedAt || remove.isError ? 'Concluir eliminação' : 'Eliminar pedido'}</button>
        </div>
      </section>
      {dialog === 'assign' && <Modal title="Atribuir cliente" subtitle="Se o NIF já existir em Clientes, a ficha é reutilizada sem alterar os seus dados. O responsável será atualizado." onClose={closeDialog}>
        <form onSubmit={e => {e.preventDefault(); if (owner) assign.mutate({ id, ownerId: owner }, { onSuccess: result => {
          setDialog(undefined); notify(result.reused ? 'Ficha existente atribuída ao responsável.' : 'Cliente criado e atribuído ao responsável.');
        }});}}>
          <label>Responsável<select aria-label="Responsável" required value={owner} disabled={assign.isPending} onChange={e => setOwner(e.target.value)}><option value="">Escolher responsável</option>{people.map(person => <option key={person.id} value={person.id}>{person.name} — {roleLabels[person.role]}</option>)}</select></label>
          {assign.isError && <ErrorNote message={errMessage(assign.error)}/>}
          <div className="modal-actions"><button type="button" className="button secondary" disabled={assign.isPending} onClick={closeDialog}>Cancelar</button><button className="button primary" disabled={!owner || assign.isPending}>{assign.isPending ? 'A atribuir…' : 'Confirmar atribuição'}</button></div>
        </form>
      </Modal>}
      {dialog === 'remove' && <Modal title="Eliminar pedido?" subtitle="O pedido e os respetivos PDFs serão eliminados. A ficha em Clientes, se existir, não será apagada." onClose={closeDialog}>
        {remove.isError && <ErrorNote message={errMessage(remove.error)}/>}
        <div className="modal-actions"><button className="button secondary" disabled={remove.isPending} onClick={closeDialog}>Cancelar</button><button className="button danger" disabled={remove.isPending} onClick={() => remove.mutate({ id }, { onSuccess: () => {
          navigate(proposalInboxPath); notify('Pedido eliminado.');
        } })}>{remove.isPending ? 'A eliminar…' : 'Confirmar eliminação'}</button></div>
      </Modal>}
    </>}
  </>;
}
