import type { CalendarEvent, Customer, Person } from '../../shared/crm';
import { client } from '../lib/api';
import { str, useAction } from '../lib/action';
import { ErrorNote, Modal, ReadOnly } from './crm-ui';
import { useState } from 'react';

export function EventDialog({ event, date, actor, people, customers, onClose, onDone }: {event?: CalendarEvent; date: string; actor: Person; people: Person[]; customers: Customer[]; onClose: () => void; onDone: (message: string) => void}) {
  const action = useAction(onDone);
  const readOnly = !!event && !event.editable;
  const [remove, setRemove] = useState(false);
  return <Modal title={readOnly ? 'Detalhes do evento' : event ? 'Editar evento' : 'Novo evento'} subtitle="Organize um compromisso na agenda comercial." onClose={onClose}>
    {readOnly && <ReadOnly />}
    <form onSubmit={e => {
      e.preventDefault(); if (readOnly) return;
      const data = new FormData(e.currentTarget);
      void action.run(() => client.calendar.save({ id: event?.id, title: str(data, 'title'), date: str(data, 'date'), time: str(data, 'time'), notes: str(data, 'notes'), ownerId: actor.role === 'sales' ? actor.id : str(data, 'ownerId'), customerId: str(data, 'customerId') || null }), event ? 'Evento atualizado.' : 'Evento criado.');
    }}>
      <fieldset disabled={readOnly || action.busy} className="form-grid">
        <label className="full">Título<input name="title" aria-label="Título" placeholder="Ex.: Contacto de seguimento" defaultValue={event?.title} required maxLength={140} /></label>
        <label>Data<input name="date" aria-label="Data" type="date" defaultValue={event?.date ?? date} required /></label>
        <label>Hora <small>Opcional</small><input name="time" aria-label="Hora" type="time" defaultValue={event?.time}/></label>
        {actor.role !== 'sales' && <label>Responsável<select name="ownerId" aria-label="Responsável" defaultValue={event?.ownerId ?? actor.id} required>{people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
        <label>Cliente <small>Opcional</small><select name="customerId" aria-label="Cliente" defaultValue={event?.customerId ?? ''}><option value="">Sem cliente associado</option>{customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="full">Notas <small>Opcional</small><textarea name="notes" aria-label="Notas" defaultValue={event?.notes} maxLength={5000} rows={3}/></label>
      </fieldset>
      {action.error && <ErrorNote message={action.error} />}
      <div className="modal-actions">
        {!readOnly && event && <button type="button" className="button danger push" disabled={action.busy} onClick={() => setRemove(!remove)}>Apagar evento</button>}
        <button type="button" className="button secondary" onClick={onClose}>Fechar</button>
        {!readOnly && <button className="button primary" disabled={action.busy}>{action.busy ? 'A guardar…' : 'Guardar evento'}</button>}
      </div>
    </form>
    {remove && event && <div className="confirm-row"><span>Apagar este evento definitivamente?</span><button type="button" className="button danger" disabled={action.busy} onClick={() => void action.run(() => client.calendar.remove({ id: event.id }), 'Evento apagado.')}>Confirmar</button></div>}
  </Modal>;
}
