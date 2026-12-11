import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, ChevronRight, CircleCheck, FileText, FlaskConical, Globe, Inbox, Info, LogOut, Moon, ShieldCheck, Sun, UsersRound, X } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { proposalInboxPath, roleLabels, type Person } from '../../shared/crm';
import { authClient, clearPreview } from '../lib/auth';
import { demoCustomers, demoPeople } from '../lib/demo';
import { dateFrom, formatDay, isoDay, upper } from '../lib/format';
import { useCustomers, useDirectory, useMe } from '../queries/crm';
import { Avatar, ErrorNote, Loading, Logo } from '../components/crm-ui';
import Calendar from './calendar';
import Customers from './customers';
import Login from './login';
import Reports from './reports';
import ProposalInbox from './proposal-inbox';
import Team from './team';
import WebsiteAnalysis from './website-analysis';
import { websiteInboxLabel, websiteInboxPath } from '../lib/website-inbox';

const nav = [
  { label: 'Calendário', slug: '/calendario', icon: CalendarDays }, { label: 'Clientes', slug: '/clientes', icon: UsersRound },
  { label: 'Reports', slug: '/reports', icon: FileText },
  { label: 'Pedidos de propostas', slug: proposalInboxPath, icon: Inbox, adminOnly: true, privateOnly: true },
  { label: websiteInboxLabel, slug: websiteInboxPath, icon: Globe, adminOnly: true, privateOnly: true },
  { label: 'Utilizadores', slug: '/utilizadores', icon: ShieldCheck, adminOnly: true },
];
export default function Index() {
  const [location, navigate] = useLocation();
  const demo = location === '/demo' || location.startsWith('/demo/');
  const session = authClient.useSession();
  const me = useMe(!demo && !!session.data?.user);
  const query = useQueryClient();
  const [dark, setDark] = useState(() => localStorage.getItem('greencom-theme') === 'dark');
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; localStorage.setItem('greencom-theme', dark ? 'dark' : 'light'); }, [dark]);
  const toggleTheme = () => setDark(value => !value);
  async function signOut() {
    const response = await authClient.signOut();
    clearPreview(); query.clear();
    if (!response.error) navigate('/');
    else throw Error('Não foi possível terminar a sessão. Tente novamente.');
  }
  if (!demo && (session.isPending || me.isLoading)) return <div className="boot"><Logo light={dark}/><Loading label="A abrir Greencom CRM…"/></div>;
  if (!demo && session.data?.user && me.isError) return <div className="boot"><Logo light={dark}/><ErrorNote message="Não foi possível confirmar a sessão."/><button className="button secondary" onClick={() => void me.refetch()}>Tentar novamente</button></div>;
  const actor = demo ? demoPeople[0] : me.data;
  if (!actor) return <Login dark={dark} toggleTheme={toggleTheme} onDemo={() => navigate('/demo/calendario')}/>;
  return <Workspace key={demo ? 'demo' : actor.id} actor={actor} location={location} demo={demo} signOut={signOut} dark={dark} toggleTheme={toggleTheme} />;
}
function Workspace({ actor, location, demo, dark, toggleTheme, signOut }: { actor: Person; location: string; demo: boolean; dark: boolean; toggleTheme: () => void; signOut: () => Promise<void> }) {
  const directory = useDirectory(!demo);
  const portfolio = useCustomers(!demo);
  const people = demo ? demoPeople : [...(directory.data ?? []).filter(p => p.id !== actor.id), actor].sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  const customers = demo ? demoCustomers : portfolio.data ?? [];
  const items = nav.filter(item => (!item.adminOnly || actor.role === 'admin') && (!item.privateOnly || !demo));
  const prefix = demo ? '/demo' : '';
  const atInbox = location === prefix + proposalInboxPath || location.startsWith(`${prefix}${proposalInboxPath}/`);
  const requestId = atInbox ? location.slice((prefix + proposalInboxPath).length + 1) : '';
  const inboxDenied = atInbox && (demo || actor.role !== 'admin');
  const atWebsiteInbox = location === prefix + websiteInboxPath || location.startsWith(`${prefix}${websiteInboxPath}/`);
  const websiteRequestId = atWebsiteInbox ? location.slice((prefix + websiteInboxPath).length + 1) : '';
  const websiteDenied = atWebsiteInbox && (demo || actor.role !== 'admin');
  const current = nav.find(item => item.slug === (atInbox ? proposalInboxPath : atWebsiteInbox ? websiteInboxPath : location.slice(prefix.length)) && (atInbox || atWebsiteInbox || items.includes(item))) ?? items[0];
  const [toast, setToast] = useState('');
  const [leaving, setLeaving] = useState(false);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 5200); return () => clearTimeout(timer); }, [toast]);
  const exit = async () => { setLeaving(true); try { await signOut(); } catch { setToast('Não foi possível terminar a sessão. Tente novamente.'); } finally {setLeaving(false);} };
  return <div className="workspace">
    <aside className="sidebar">
      <Link href={prefix + '/calendario'} className="side-logo" aria-label="Greencom CRM — Calendário"><Logo light/><span>CRM</span></Link>
      <div className="side-nav"><div className="side-label">ESPAÇO DE TRABALHO</div><nav aria-label="Menu principal">{items.map(item => <Link key={item.slug} href={prefix + item.slug} aria-current={current.slug === item.slug ? 'page' : undefined} className={current.slug === item.slug ? 'active' : ''}><item.icon size={19}/><span>{item.label}</span></Link>)}</nav></div>
      <div className="side-bottom"><div className="side-user"><Avatar name={actor.name}/><span><strong>{actor.name}</strong><small>{roleLabels[actor.role]}</small></span></div>{demo ? <Link className="side-exit" href="/"><ArrowLeft size={17}/> Voltar ao acesso</Link> : <button className="side-exit" onClick={() => void exit()} disabled={leaving}><LogOut size={17}/>{leaving ? 'A sair…' : 'Sair'}</button>}</div>
    </aside>
    <main className="work-main">
      <div className="topbar"><div className="breadcrumbs"><span>Espaço de trabalho</span><ChevronRight size={14}/><strong>{current.label}</strong></div><div className="topbar-right"><span className="top-date"><CalendarDays size={15}/>{upper(formatDay(dateFrom(isoDay(new Date())), { day: 'numeric', month: 'short', year: 'numeric' }))}</span><button className="icon-btn" aria-label={dark ? 'Ativar modo claro' : 'Ativar modo escuro'} onClick={toggleTheme}>{dark ? <Sun size={17}/> : <Moon size={17}/>}</button><Avatar name={actor.name}/><span className="mobile-exit">{demo ? <Link className="icon-btn" href="/" aria-label="Voltar ao acesso"><ArrowLeft size={17} /></Link> : <button className="icon-btn" disabled={leaving} aria-label="Sair" onClick={() => void exit()}><LogOut size={17} /></button>}</span></div></div>
      <div className="work-content">
        {demo && <div className="demo-banner"><FlaskConical size={16}/><strong>Demonstração</strong><span>Dados fictícios · apenas leitura</span><Link href="/">Ir para o acesso <ChevronRight size={15}/></Link></div>}
        {!demo && directory.isError && <ErrorNote message="Não foi possível carregar a lista de responsáveis."/>}
        {inboxDenied ? <ErrorNote message="Os pedidos de propostas estão reservados a administradores."/> : current.slug === proposalInboxPath ? <ProposalInbox requestId={requestId || undefined} people={people} notify={setToast}/> : websiteDenied ? <ErrorNote message={`A área ${websiteInboxLabel} está reservada a administradores.`}/> : current.slug === websiteInboxPath ? <WebsiteAnalysis requestId={websiteRequestId || undefined} people={people} notify={setToast}/> : current.slug === '/clientes' ? <Customers actor={actor} people={people} customers={customers} demo={demo} notify={setToast} loading={!demo && portfolio.isLoading} failed={!demo && portfolio.isError}/> : current.slug === '/reports' ? <Reports customers={customers} demo={demo} notify={setToast}/> : current.slug === '/utilizadores' ? <Team actor={actor} demo={demo} notify={setToast}/> : <Calendar actor={actor} people={people} customers={customers} demo={demo} notify={setToast}/>}
      </div>
    </main>
    {toast && <output className="toast">{demo ? <Info size={20}/> : <CircleCheck size={20}/>}<span>{toast}</span><button aria-label="Fechar notificação" onClick={() => setToast('')}><X size={16}/></button></output>}
  </div>;
}
