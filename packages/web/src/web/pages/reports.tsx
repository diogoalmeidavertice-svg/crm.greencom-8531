import { useState } from 'react';
import { FileText, Plus, Search } from 'lucide-react';
import { statuses, type Customer } from '../../shared/crm';
import { Empty, ErrorNote, Loading, Modal, Status } from '../components/crm-ui';
import { useReports } from '../queries/crm';
import { demoReports } from '../lib/demo';
import { formatDay, searchKey } from '../lib/format';
import { str, useAction } from '../lib/action';
import { client } from '../lib/api';

export default function Reports({ customers, demo, notify }: {customers: Customer[]; demo: boolean; notify: (text:string) => void}) {
  const query = useReports(!demo);
  const [open, setOpen] = useState(false); const [customer, setCustomer] = useState(''); const [search, setSearch] = useState(''); const [status, setStatus] = useState('');
  const rows = (demo ? demoReports : query.data ?? []).filter(r => (!status || r.status === status) && [r.note, r.customerName, r.authorName].some(s => searchKey(s).includes(searchKey(search))));
  const available = customers.filter(c => c.editable);
  const action = useAction(message => {setOpen(false); notify(message);});
  return <>
    <header className="page-head"><div><div className="eyebrow"><i/> GESTÃO COMERCIAL</div><h1>Reports</h1><p>Registe contactos, seguimentos e alterações de estado.</p></div><button className="button primary" onClick={() => {if(demo) return notify('Inicie sessão para registar reports.'); if (!available.length) return notify('É necessária uma ficha que possa editar para criar um report.'); setCustomer('');setOpen(true);}}><Plus size={18}/> Novo report</button></header>
    <section className="panel"><div className="panel-head"><div><h2>Histórico de contactos</h2><p>Até 200 reports recentes</p></div><span className="small-icon"><FileText size={18}/></span></div>
      <div className="filters"><label className="search"><Search size={18}/><input placeholder="Pesquisar por cliente, autor ou seguimento" aria-label="Pesquisar reports" value={search} onChange={e => setSearch(e.target.value)}/></label><select aria-label="Filtrar reports por estado" value={status} onChange={e => setStatus(e.target.value)}><option value="">Todos os estados</option>{statuses.map(s => <option key={s}>{s}</option>)}</select></div>
      {!demo && query.isLoading ? <Loading label="A carregar reports…"/> : !demo && query.isError ? <ErrorNote message="Não foi possível carregar os reports."/> : rows.length ? <div className="report-list">{rows.map(report => <article className="report-card" key={report.id}><div className="report-title"><span className="small-icon"><FileText size={17}/></span><div><strong>{report.customerName}</strong><small>{report.authorName} · {formatDay(new Date(report.createdAt), { dateStyle: 'medium', timeStyle: 'short' })}</small></div><Status value={report.status}/></div><p>{report.note}</p></article>)}</div> : <Empty icon={<FileText size={22}/>} title={search || status ? 'Sem resultados' : 'Ainda não há reports'} description={search || status ? 'Experimente alterar a pesquisa ou o estado.' : 'Registe um contacto para iniciar o histórico.'}/>}
    </section>
    {open && <Modal title="Novo report" subtitle="O estado escolhido é aplicado à ficha do cliente." onClose={() => setOpen(false)}>
      <form onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); void action.run(() => client.reports.create({customerId: customer, status: str(data, 'status') as typeof statuses[number], note: str(data, 'note')}), 'Report registado e ficha atualizada.'); }}>
        <fieldset className="form-grid" disabled={action.busy}>
          <label className="full">Cliente<select aria-label="Cliente" required value={customer} onChange={e => setCustomer(e.target.value)}><option value="">Selecione uma ficha</option>{available.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
          <label className="full">Estado<select key={customer} name="status" aria-label="Estado" defaultValue={available.find(c => c.id === customer)?.status}>{statuses.map(s => <option key={s}>{s}</option>)}</select></label>
          <label className="full">Seguimento<textarea name="note" aria-label="Seguimento" required minLength={2} maxLength={6000} rows={5} placeholder="Descreva o contacto e os próximos passos."/></label>
        </fieldset>{action.error && <ErrorNote message={action.error}/>}<div className="modal-actions"><button type="button" className="button secondary" onClick={() => setOpen(false)}>Cancelar</button><button disabled={action.busy} className="button primary">{action.busy ? 'A guardar…' : 'Registar report'}</button></div>
      </form>
    </Modal>}
  </>;
}
