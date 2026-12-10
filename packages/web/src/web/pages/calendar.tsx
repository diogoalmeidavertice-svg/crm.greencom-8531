import { useMemo, useState } from 'react';
import { ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Clock3, Plus } from 'lucide-react';
import type { CalendarEvent, Customer, Person } from '../../shared/crm';
import { useCalendar } from '../queries/crm';
import { dateFrom, formatDay, isoDay, upper, week } from '../lib/format';
import { demoEvents } from '../lib/demo';
import { Empty, ErrorNote, Loading } from '../components/crm-ui';
import { EnergyArt } from '../components/energy-art';
import { EventDialog } from '../components/event-dialog';

type Props = {actor: Person; people: Person[]; customers: Customer[]; demo: boolean; notify: (message: string) => void};
export default function Calendar({ actor, people, customers, demo, notify }: Props) {
  const today = new Date(); const now = isoDay(today);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [owner, setOwner] = useState('');
  const [modal, setModal] = useState<{ date: string; event?: CalendarEvent } | null>(null);
  const dates = useMemo(() => {
    const weekday = (month.getDay() + 6) % 7;
    return Array.from({ length: Math.ceil((weekday + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7) * 7 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - weekday + i));
  }, [month]);
  const start = isoDay(dates[0]); const end = isoDay(dates[dates.length - 1]);
  const calendar = useCalendar({ start, end, today: now, ownerId: owner || undefined }, !demo);
  const mock = demo ? demoEvents().filter(event => !owner || event.ownerId === owner) : [];
  const monthly = demo ? mock.filter(event => event.date >= start && event.date <= end) : calendar.data?.monthly ?? [];
  const upcoming = demo ? mock.filter(event => event.date >= now).slice(0, 8) : calendar.data?.upcoming ?? [];
  const dateTitle = upper(formatDay(month, { month: 'long', year: 'numeric' }));
  const newEvent = (date: string) => demo ? notify('Inicie sessão para criar eventos na área de trabalho.') : setModal({ date });
  const shift = (delta: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));
  return <>
    <header className="page-head"><div><div className="eyebrow"><i/> GESTÃO COMERCIAL</div><h1>Calendário</h1><p>Organize a atividade comercial e os próximos compromissos.</p></div><button className="button primary" onClick={() => newEvent(now)}><Plus size={18}/> Novo evento</button></header>
    <section className="calendar-banner"><EnergyArt /><div><span className="eyebrow on-forest"><i/> AGENDA COMERCIAL</span><h2>{upper(formatDay(today, { weekday: 'long', day: 'numeric', month: 'long' }))}</h2><p>{actor.role === 'sales' ? 'Acompanhe a sua agenda.' : 'Acompanhe a sua agenda e a da equipa.'}</p></div><aside><CalendarDays size={22}/><strong>{monthly.filter(event => event.date.startsWith(isoDay(month).slice(0, 7))).length}</strong><span>eventos neste mês</span></aside></section>
    {!demo && calendar.isError && <ErrorNote message="Não foi possível carregar o calendário. Atualize a página para tentar de novo." />}
    {!demo && calendar.isLoading && <Loading label="A carregar calendário…" />}
    <div className="calendar-layout">
      <section className="panel calendar-panel" aria-label="Calendário mensal">
        <div className="panel-head calendar-head"><div><h2>{dateTitle}</h2><p>Vista mensal</p></div><div className="calendar-controls"><button className="button secondary today-btn" onClick={() => setMonth(new Date(today.getFullYear(), today.getMonth(), 1))}>Hoje</button><div className="calendar-arrows"><button className="icon-btn" aria-label="Mês anterior" onClick={() => shift(-1)}><ChevronLeft size={18}/></button><button className="icon-btn" aria-label="Mês seguinte" onClick={() => shift(1)}><ChevronRight size={18}/></button></div></div></div>
        {actor.role !== 'sales' && <div className="calendar-filter"><label>Responsável <select value={owner} onChange={e => setOwner(e.target.value)}><option value="">Toda a equipa</option>{people.map(person => <option value={person.id} key={person.id}>{person.name}</option>)}</select></label></div>}
        <div className="calendar-scroll"><div className="calendar-grid">
          {week.map(day => <div className="weekday" key={day}>{day}</div>)}
          {dates.map(date => {
            const iso = isoDay(date); const events = monthly.filter(event => event.date === iso);
            return <div className={`day-cell ${date.getMonth() !== month.getMonth() ? 'off-month' : ''} ${iso === now ? 'current-day' : ''}`} key={iso}>
              <button className="day-number" type="button" onClick={() => newEvent(iso)} aria-label={`Novo evento a ${formatDay(date, { day: 'numeric', month: 'long' })}`} aria-current={iso === now ? 'date' : undefined}>{date.getDate()}</button>
              {events.map((event, i) => <button className={`event-chip event-${i % 3}`} key={event.id} title={event.title} onClick={() => setModal({ date: iso, event })}><i/>{event.title}</button>)}
            </div>;
          })}
        </div></div>
      </section>
      <aside className="panel upcoming"><div className="panel-head"><div><h2>Próximos eventos</h2><p>A partir de hoje</p></div><span className="small-icon"><Clock3 size={17}/></span></div>
        {upcoming.length ? <div className="event-list">{upcoming.map(event => <button className="event-row" key={event.id} onClick={() => setModal({ date: event.date, event })}><span className="date-tile"><strong>{dateFrom(event.date).getDate()}</strong><small>{formatDay(dateFrom(event.date), {month: 'short'}).replace('.', '')}</small></span><span className="event-info"><b>{event.title}</b><span>{[event.time, event.customerName].filter(Boolean).join(' · ') || people.find(person => person.id === event.ownerId)?.name || 'Sem hora definida'}</span></span><ArrowUpRight size={15}/></button>)}</div> : <Empty icon={<CalendarDays size={21}/>} title="Sem eventos agendados" description="Os próximos compromissos aparecem aqui."/>}
      </aside>
    </div>
    {modal && <EventDialog {...modal} actor={actor} people={people} customers={customers} onClose={() => setModal(null)} onDone={message => { setModal(null); notify(message); }}/>} 
  </>;
}
