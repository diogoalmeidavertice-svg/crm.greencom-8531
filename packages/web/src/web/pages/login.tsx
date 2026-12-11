import { useState, type FormEvent } from 'react';
import { ArrowRight, CalendarDays, Eye, EyeOff, FileText, LayoutGrid, LockKeyhole, Moon, Sun, UsersRound } from 'lucide-react';
import { authClient, capturePreview } from '../lib/auth';
import { client } from '../lib/api';
import { useSetup } from '../queries/crm';
import { ErrorNote, errMessage, Logo } from '../components/crm-ui';
import { EnergyArt } from '../components/energy-art';

export default function Login({ onDemo, dark, toggleTheme }: {onDemo: () => void; dark: boolean; toggleTheme: () => void}) {
  const setup = useSetup(true);
  const [first, setFirst] = useState(false);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setBusy(true);
    const data = new FormData(event.currentTarget);
    const username = String(data.get('username')).trim().toLowerCase(), password = String(data.get('password'));
    try {
      if (first) {
        await client.access.bootstrap({ username, password, name: String(data.get('name')), code: String(data.get('code')).trim() });
        setFirst(false); void setup.refetch();
      }
      const result = await authClient.signIn.username({ username, password }, { onSuccess: capturePreview });
      if (result.error) throw new Error(result.error.status === 429 ? 'Demasiadas tentativas. Aguarde um momento e tente novamente.' : 'Utilizador ou palavra-passe inválidos.');
    } catch (e) { setError(errMessage(e)); } finally { setBusy(false); }
  }
  return <main className="login-shell">
    <section className="login-brand">
      <EnergyArt />
      <div className="login-logo"><Logo light /><span>CRM</span></div>
      <div className="brand-message"><span className="eyebrow on-forest"><i /> ÁREA DE TRABALHO COMERCIAL</span><h1>Mais energia.<br/><em>Mais ligação.</em></h1><p>Carteira de clientes, agenda e seguimento comercial num só lugar.</p></div>
      <div className="brand-links"><span><CalendarDays /> Agenda</span><span><UsersRound /> Clientes</span><span><FileText /> Reports</span></div>
    </section>
    <section className="login-side">
      <div className="login-top"><span><LockKeyhole size={13} /> ÁREA RESERVADA</span><button className="icon-btn" aria-label={dark ? 'Ativar modo claro' : 'Ativar modo escuro'} onClick={toggleTheme}>{dark ? <Sun size={18}/> : <Moon size={17}/>}</button></div>
      <div className="login-formbox">
        <span className="login-icon"><LayoutGrid size={23} strokeWidth={1.65}/></span>
        <p className="eyebrow login-label">GREENCOM CRM</p>
        <h2>{first ? 'Configurar acesso' : 'Bem-vindo de volta'}</h2>
        <p className="login-desc">{first ? 'Crie a primeira conta de administrador do CRM.' : 'Inicie sessão para aceder ao seu espaço de trabalho.'}</p>
        <form onSubmit={submit} className="login-form" key={String(first)}>
          {first && <label>Nome completo<input required name="name" aria-label="Nome completo" placeholder="O seu nome" minLength={2} maxLength={120} autoComplete="name"/></label>}
          <label>Utilizador<input required name="username" aria-label="Utilizador" placeholder="O seu nome de utilizador" autoComplete="username" autoCapitalize="none" maxLength={32}/></label>
          <label>Palavra-passe<div className="pass"><input required name="password" aria-label="Palavra-passe" type={show ? 'text' : 'password'} placeholder="A sua palavra-passe" autoComplete={first ? 'new-password' : 'current-password'} minLength={first ? 10 : undefined} maxLength={128}/><button type="button" aria-label={show ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'} onClick={() => setShow(!show)}>{show ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></label>
          {first && <label>Código de configuração<input required type="password" name="code" aria-label="Código de configuração" autoComplete="off" placeholder="Código definido no ambiente privado" /></label>}
          {error && <ErrorNote message={error} />}
          <button className="button primary login-button" disabled={busy}>{busy ? 'A processar…' : first ? 'Criar administrador' : 'Iniciar sessão'}<ArrowRight size={17}/></button>
        </form>
        {first || setup.data?.needsSetup ? <button className="text-button setup-link" onClick={() => {setFirst(!first); setError('');}}>{first ? 'Voltar ao início de sessão' : 'Configurar primeiro administrador'}</button> : null}
        {setup.isError && <ErrorNote message="Não foi possível consultar a configuração do CRM."/>}
        {!first && <div className="demo-link"><span>Prefere explorar primeiro?</span><button className="text-button" onClick={onDemo}>Ver demonstração <ArrowRight size={14}/></button></div>}
      </div>
      <footer className="login-footer"><span>© {new Date().getFullYear()} Greencom Consulting</span><a href="https://www.greencom.pt/" target="_blank" rel="noreferrer">greencom.pt ↗</a></footer>
    </section>
  </main>;
}
