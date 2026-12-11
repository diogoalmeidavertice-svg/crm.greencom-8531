import { useState } from 'react';
import { ArrowLeft, ChevronRight, Download, Globe, LockKeyhole } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import type { Person } from '../../shared/crm';
import { WebsiteRequestManagement } from '../components/website-request-management';
import { Avatar, Empty, ErrorNote, Loading, errMessage } from '../components/crm-ui';
import { formatDay } from '../lib/format';
import { useWebsiteDetail, useWebsiteDownload, useWebsiteInbox, type WebsiteInboxCursor } from '../queries/website-inbox';

export const websiteAnalysisPath = '/analise-web-site';
export const websiteAnalysisLabel = 'Análise Web Site';
const formatDate = (value: string) => formatDay(new Date(value), { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Lisbon' });
const formatSize = (bytes: number) => bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toLocaleString('pt-PT', { maximumFractionDigits: 1 })} MB` : `${Math.ceil(bytes / 1024)} KB`;

type Actions = { people: Person[]; notify: (message: string) => void };

export default function WebsiteAnalysis({ requestId, people, notify }: { requestId?: string } & Actions) {
  return requestId ? <RequestDetail key={requestId} id={requestId} people={people} notify={notify}/> : <RequestList/>;
}

function RequestList() {
  const [pages, setPages] = useState<WebsiteInboxCursor[]>([]);
  const query = useWebsiteInbox(pages.at(-1));
  const next = query.data?.next;
  return <>
    <header className="page-head"><div><div className="eyebrow"><i/> FORMULÁRIO DO SITE</div><h1>{websiteAnalysisLabel}</h1><p>Pedidos recebidos através de «Vamos Conversar» no site da Greencom.</p></div></header>
    <section className="panel" aria-label="Pedidos do site">
      <div className="panel-head"><div><h2>Caixa de entrada</h2><p>Acesso reservado a administradores</p></div><span className="small-icon"><Globe size={18}/></span></div>
      {query.isPending ? <Loading label="A carregar pedidos…"/> : query.isError ? <div className="filters"><ErrorNote message="Não foi possível carregar os pedidos do site."/><button className="button secondary" type="button" disabled={query.isFetching} onClick={() => void query.refetch()}>Tentar novamente</button></div> : !query.data.items.length ? <Empty icon={<Globe size={22}/>} title="Ainda não há pedidos" description="Os pedidos enviados através do formulário do site aparecem aqui."/> :
        <div className="table-scroll"><table aria-label="Pedidos do formulário do site"><thead><tr><th>Nome</th><th>Serviço</th><th>Recebido em</th><th>Seguimento</th><th>Pedido</th></tr></thead><tbody>{query.data.items.map(row => <tr key={row.id}>
          <td><div className="person-cell"><Avatar name={row.name}/><strong>{row.name}</strong></div></td><td>{row.service}</td><td><time dateTime={row.receivedAt}>{formatDate(row.receivedAt)}</time></td><td>{row.deletionStartedAt ? <span className="status status-3">Eliminação pendente</span> : <><span>{row.status}</span>{row.customerId && <span className="status status-4 website-linked">Ficha associada</span>}</>}</td><td><Link className="text-button" href={`${websiteAnalysisPath}/${row.id}`} aria-label={`Abrir pedido de ${row.name}`}>Abrir <ChevronRight size={15}/></Link></td>
        </tr>)}</tbody></table></div>}
      {(pages.length > 0 || next) && <div className="pagination"><span>Página {pages.length + 1}</span><div><button className="button secondary" type="button" disabled={!pages.length} onClick={() => setPages(prev => prev.slice(0, -1))}>Anterior</button><button className="button secondary" type="button" disabled={!next} onClick={() => next && setPages(prev => [...prev, next])}>Seguinte</button></div></div>}
    </section>
  </>;
}

function RequestDetail({ id, people, notify }: { id: string } & Actions) {
  const [, navigate] = useLocation();
  const query = useWebsiteDetail(id);
  const download = useWebsiteDownload();
  const row = query.data;
  const downloadFile = (attachmentId: string) => download.mutate({ id, attachmentId }, { onSuccess: ({ url }) => {
    const link = document.createElement('a');
    link.href = url;
    link.rel = 'noreferrer';
    link.click();
    download.reset();
  } });
  return <>
    <div><Link className="text-button" href={websiteAnalysisPath}><ArrowLeft size={16}/> Voltar aos pedidos do site</Link></div>
    <header className="page-head"><div><div className="eyebrow"><i/> PEDIDO DO SITE</div><h1>{row?.name ?? 'Detalhe do pedido'}</h1><p>{row ? <>Recebido em <time dateTime={row.receivedAt}>{formatDate(row.receivedAt)}</time></> : 'Formulário «Vamos Conversar»'}</p></div></header>
    {query.isPending ? <Loading label="A carregar pedido…"/> : query.isError ? <ErrorNote message={errMessage(query.error)}/> : row && <>
      {!row.deletionStartedAt && <>
      <section className="panel"><div className="panel-head"><div><h2>Dados recebidos</h2><p>Informação enviada no formulário do site</p></div><span className="small-icon"><LockKeyhole size={17}/></span></div>
        <dl className="proposal-fields">{[
          ['Perfil', row.customerType], ['Email', row.email], ['Telefone', row.phone], ['Serviço', row.service], ['Autorização para responder ao pedido', `Registada em ${formatDate(row.consentAt)}`],
        ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}<div style={{ gridColumn: '1 / -1' }}><dt>Mensagem</dt><dd>{row.message}</dd></div></dl>
      </section>
      <section className="panel"><div className="panel-head"><div><h2>Anexos</h2><p>{row.attachments.length ? 'Ficheiros privados enviados com o pedido' : 'Este pedido não inclui anexos.'}</p></div></div>
        {row.attachments.length > 0 && <ul className="report-list">{row.attachments.map(file => <li key={file.id} className="report-card"><button type="button" className="text-button" style={{ overflowWrap: 'anywhere', textAlign: 'left' }} disabled={download.isPending} onClick={() => downloadFile(file.id)}><Download size={16}/><span>{download.isPending && download.variables.attachmentId === file.id ? 'A preparar descarga…' : `Descarregar ${file.name} · ${formatSize(file.size)}`}</span></button></li>)}</ul>}
        {download.isError && <ErrorNote message="Não foi possível descarregar o anexo. Tente novamente."/>}
      </section>
      </>}
      <WebsiteRequestManagement row={row} people={people} notify={notify} onRemoved={() => navigate(websiteAnalysisPath)}/>
    </>}
  </>;
}
