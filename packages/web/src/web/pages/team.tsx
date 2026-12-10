import { useState } from 'react';
import { ArrowRightLeft, KeyRound, Plus, Trash2, UsersRound } from 'lucide-react';
import { roles, roleLabels, type Person, type Role } from '../../shared/crm';
import { Avatar, Empty, ErrorNote, Loading, Modal } from '../components/crm-ui';
import { useTeam } from '../queries/crm';
import { demoPeople } from '../lib/demo';
import { str, useAction } from '../lib/action';
import { client } from '../lib/api';

type Panel = { kind: 'new' } | {kind: 'reset' | 'transfer' | 'remove'; person: Person};
const names = { new: 'Novo utilizador', reset: 'Repor palavra-passe', transfer: 'Transferir carteira', remove: 'Remover utilizador' };
function TeamDialog({ panel, people, onClose, onDone }: { panel: Panel; people: Person[]; onClose: () => void; onDone: (text:string) => void }) {
  const action = useAction(onDone);
  return <Modal title={names[panel.kind]} subtitle={panel.kind === 'new' ? 'Crie uma conta e atribua um perfil.' : panel.person.name} onClose={onClose}>
    <form onSubmit={event => {
      event.preventDefault(); const data = new FormData(event.currentTarget);
      const password = String(data.get('password') ?? '');
      switch (panel.kind) {
        case 'new': void action.run(() => client.team.create({ name: str(data, 'name'), username: str(data, 'username'), role: str(data, 'role') as Role, password }), 'Utilizador criado.'); break;
        case 'reset': void action.run(() => client.team.reset({ id: panel.person.id, password }), 'Palavra-passe reposta.'); break;
        case 'remove': void action.run(() => client.team.remove({ id: panel.person.id }), 'Utilizador removido.'); break;
        case 'transfer': void action.run(() => client.team.transfer({ from: panel.person.id, to: str(data, 'to') }), 'Carteira transferida.'); break;
      }
    }}>
      <fieldset className="form-grid" disabled={action.busy}>
        {panel.kind === 'new' && <><label className="full">Nome completo<input name="name" aria-label="Nome completo" required minLength={2} maxLength={120}/></label><label className="full">Utilizador<input name="username" aria-label="Utilizador" required minLength={3} maxLength={32} pattern="[A-Za-z0-9_.]+" autoCapitalize="none"/><small>Letras, números, ponto ou sublinhado.</small></label><label className="full">Perfil<select name="role" aria-label="Perfil" defaultValue="sales">{roles.map(role => <option key={role} value={role}>{roleLabels[role]}</option>)}</select></label></>}
        {(panel.kind === 'reset' || panel.kind === 'new') && <label className="full">{panel.kind === 'reset' ? 'Nova palavra-passe' : 'Palavra-passe'}<input type="password" name="password" aria-label={panel.kind === 'reset' ? 'Nova palavra-passe' : 'Palavra-passe'} minLength={10} maxLength={128} required autoComplete="new-password"/><small>Mínimo de 10 caracteres.{panel.kind === 'reset' ? ' As sessões existentes serão terminadas.' : ''}</small></label>}
        {panel.kind === 'transfer' && <><p className="full muted">Muda o responsável das fichas. Os eventos e a autoria dos reports mantêm-se.</p><label className="full">Novo responsável<select name="to" aria-label="Novo responsável" required defaultValue=""><option value="">Selecione um utilizador</option>{people.filter(p => p.id !== panel.person.id).map(p => <option key={p.id} value={p.id}>{p.name} · {roleLabels[p.role]}</option>)}</select></label></>}
        {panel.kind === 'remove' && <p className="full muted">Esta ação é definitiva. As fichas ficam sem responsável e os eventos da conta são apagados. Os reports mantêm-se.</p>}
      </fieldset>
      {action.error && <ErrorNote message={action.error}/>}
      <div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Cancelar</button><button className={`button ${panel.kind === 'remove' ? 'danger' : 'primary'}`} disabled={action.busy}>{action.busy ? 'A processar…' : panel.kind === 'new' ? 'Criar conta' : 'Confirmar'}</button></div>
    </form>
  </Modal>;
}

export default function Team({actor, demo, notify}: {actor: Person; demo: boolean; notify: (text: string) => void;}) {
  const query = useTeam(!demo && actor.role === 'admin');
  const people = demo ? demoPeople : query.data ?? [];
  const [panel, setPanel] = useState<Panel | null>(null);
  const open = (next: Panel) => demo ? notify('Inicie sessão como administrador para gerir contas.') : setPanel(next);
  return <>
    <header className="page-head"><div><div className="eyebrow"><i/> ADMINISTRAÇÃO</div><h1>Utilizadores</h1><p>Gira as contas, os perfis e as carteiras da equipa.</p></div><button className="button primary" onClick={() => open({kind: 'new'})}><Plus size={18}/> Novo utilizador</button></header>
    <section className="panel"><div className="panel-head"><div><h2>Equipa comercial</h2><p>{people.length} {people.length === 1 ? 'conta' : 'contas'}</p></div><span className="small-icon"><UsersRound size={18}/></span></div>
      {!demo && query.isLoading ? <Loading label="A carregar utilizadores…"/> : !demo && query.isError ? <ErrorNote message="Não foi possível carregar os utilizadores."/> : people.length ? <div className="table-scroll"><table><thead><tr><th>Utilizador</th><th>Perfil</th><th>Fichas atribuídas</th><th>Ações</th></tr></thead><tbody>{people.map(p => <tr key={p.id}>
        <td><div className="person-cell"><Avatar name={p.name}/><span><strong>{p.name}{p.id === actor.id ? ' (a sua conta)' : ''}</strong><small>{p.username}</small></span></div></td><td><span className="role-pill">{roleLabels[p.role]}</span></td><td>{p.customerCount ?? 0}</td><td><div className="row-actions">
          <button className="icon-btn plain" aria-label={`Repor palavra-passe de ${p.name}`} title="Repor palavra-passe" onClick={() => open({kind: 'reset', person: p})}><KeyRound size={17}/></button><button className="icon-btn plain" aria-label={`Transferir carteira de ${p.name}`} title="Transferir carteira" onClick={() => open({kind: 'transfer', person: p})}><ArrowRightLeft size={17}/></button>{p.id !== actor.id && <button className="icon-btn plain" aria-label={`Remover ${p.name}`} title="Remover conta" onClick={() => open({kind: 'remove', person: p})}><Trash2 size={17}/></button>}
        </div></td></tr>)}</tbody></table></div> : <Empty icon={<UsersRound size={22}/>} title="Sem utilizadores" description="As contas da equipa aparecem aqui."/>}
    </section>
    {panel && <TeamDialog panel={panel} people={people} onClose={() => setPanel(null)} onDone={text => {setPanel(null); notify(text);}}/>}
  </>;
}
