import { useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Plus, Search, UsersRound } from 'lucide-react';
import { services, statuses, type Customer, type Person } from '../../shared/crm';
import { Avatar, Empty, ErrorNote, Loading, Status } from '../components/crm-ui';
import { CustomerDialog } from '../components/customer-dialog';
import { searchKey } from '../lib/format';
import { client } from '../lib/api';
import { useAction } from '../lib/action';

export default function Customers({ actor, customers, people, demo, notify, loading, failed }: {actor: Person; customers: Customer[]; people: Person[]; demo: boolean; notify: (text:string) => void; loading: boolean; failed: boolean}) {
  const [search, setSearch] = useState(''); const [status, setStatus] = useState(''); const [service, setService] = useState('');
  const [page, setPage] = useState(1); const [selection, setSelection] = useState<string[]>([]); const [owner, setOwner] = useState('');
  const [modal, setModal] = useState<string | null>(null);
  const openedCustomer = customers.find(row => row.id === modal);
  const action = useAction(text => { setSelection([]); notify(text); });
  const filtered = customers.filter(row => [row.name, row.nif, row.phone, row.email].some(text => searchKey(text).includes(searchKey(search))) && (!status || row.status === status) && (!service || row.services.includes(service)));
  const pages = Math.max(1, Math.ceil(filtered.length / 20)); const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * 20, current * 20);
  const admin = actor.role === 'admin' && !demo;
  const all = visible.length > 0 && visible.every(c => selection.includes(c.id));
  const clearPage = () => { setPage(1); setSelection([]); };
  return <>
    <header className="page-head"><div><div className="eyebrow"><i/> GESTÃO COMERCIAL</div><h1>Clientes</h1><p>Consulte e acompanhe a carteira comercial.</p></div><button className="button primary" onClick={() => demo ? notify('Inicie sessão para criar fichas de cliente.') : setModal('new')}><Plus size={18}/> Novo cliente</button></header>
    <section className="panel"><div className="panel-head"><div><h2>Carteira de clientes</h2><p>{filtered.length} {filtered.length === 1 ? 'ficha' : 'fichas'}</p></div><span className="small-icon"><UsersRound size={18}/></span></div>
      <div className="filters"><label className="search"><Search size={18}/><input aria-label="Pesquisar clientes" placeholder="Pesquisar por nome, NIF, telefone ou email" value={search} onChange={e => { setSearch(e.target.value); clearPage(); }}/></label><select aria-label="Filtrar por estado" value={status} onChange={e => {setStatus(e.target.value); clearPage();}}><option value="">Todos os estados</option>{statuses.map(s => <option key={s}>{s}</option>)}</select><select aria-label="Filtrar por serviço" value={service} onChange={e => {setService(e.target.value); clearPage();}}><option value="">Todos os serviços</option>{services.map(s => <option key={s}>{s}</option>)}</select></div>
      {admin && selection.length > 0 && <div className="bulk"><strong>{selection.length} {selection.length === 1 ? 'ficha selecionada' : 'fichas selecionadas'}</strong><select aria-label="Novo responsável" value={owner} onChange={e => setOwner(e.target.value)}><option value="">Escolher responsável</option><option value="none">Sem responsável</option>{people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><button className="button primary" disabled={!owner || action.busy} onClick={() => void action.run(() => client.customers.assign({ ids: selection, ownerId: owner === 'none' ? null : owner }), 'Atribuição atualizada.')}>{action.busy ? 'A guardar…' : 'Atribuir'}</button><button className="text-button" onClick={() => setSelection([])}>Limpar seleção</button></div>}
      {action.error && <ErrorNote message={action.error}/>}
      {loading ? <Loading label="A carregar clientes…"/> : failed ? <ErrorNote message="Não foi possível carregar os clientes."/> : visible.length ? <><div className="table-scroll"><table><thead><tr>{admin && <th className="check-col"><input type="checkbox" aria-label="Selecionar todas as fichas desta página" checked={all} onChange={() => setSelection(all ? selection.filter(id => !visible.some(c => c.id === id)) : [...new Set([...selection, ...visible.map(c => c.id)])])}/></th>}<th>Cliente</th><th>Serviços</th><th>Estado</th><th>Responsável</th><th><span className="sr-only">Ações</span></th></tr></thead><tbody>{visible.map(c => <tr key={c.id}>
        {admin && <td className="check-col"><input type="checkbox" aria-label={`Selecionar ${c.name}`} checked={selection.includes(c.id)} onChange={() => setSelection(selection.includes(c.id) ? selection.filter(id => id !== c.id) : [...selection, c.id])}/></td>}
        <td><button className="person-cell" onClick={() => setModal(c.id)}><Avatar name={c.name}/><span><strong>{c.name}</strong>{(c.email || c.nif) && <small>{c.email || `NIF ${c.nif}`}</small>}</span></button></td><td>{c.services.join(', ') || '—'}</td><td><Status value={c.status}/></td><td>{people.find(p => p.id === c.ownerId)?.name ?? 'Sem responsável'}</td><td><button className="icon-btn plain" aria-label={`Abrir ficha de ${c.name}`} onClick={() => setModal(c.id)}><ArrowUpRight size={17}/></button></td>
      </tr>)}</tbody></table></div><div className="pagination"><span>{(current - 1) * 20 + 1}–{Math.min(current * 20, filtered.length)} de {filtered.length}</span><div><button className="icon-btn" aria-label="Página anterior" disabled={current <= 1} onClick={() => setPage(current - 1)}><ChevronLeft size={17}/></button><span>Página {current} / {pages}</span><button className="icon-btn" aria-label="Página seguinte" disabled={current >= pages} onClick={() => setPage(current + 1)}><ChevronRight size={17}/></button></div></div></> : <Empty icon={<UsersRound size={23}/>} title={customers.length ? 'Sem resultados' : 'Ainda não há clientes'} description={customers.length ? 'Experimente alterar a pesquisa ou os filtros.' : 'Crie a primeira ficha para começar a organizar a carteira.'}/>}
    </section>
    {(modal === 'new' || openedCustomer) && <CustomerDialog key={modal} customer={openedCustomer} actor={actor} people={people} demo={demo} onClose={() => setModal(null)} onDone={message => {setModal(null); notify(message);}}/>}
  </>;
}
