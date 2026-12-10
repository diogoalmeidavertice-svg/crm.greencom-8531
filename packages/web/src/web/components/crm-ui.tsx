import { useEffect, useRef, type ReactNode } from 'react';
import { CircleAlert, LoaderCircle, LockKeyhole, X } from 'lucide-react';
import { initials } from '../lib/format';
import { statuses } from '../../shared/crm';

export function Logo({ light = false }: { light?: boolean }) {
  return <img className="brand-logo" src={light ? '/images/greencom-light.png' : '/images/greencom.png'} alt="Greencom Consulting" />;
}
export function Avatar({ name }: { name: string }) { return <span className="avatar" aria-hidden="true">{initials(name)}</span>; }
export function Loading({ label = 'A carregar…' }: {label?: string}) { return <output className="notice"><LoaderCircle className="spin" size={18} />{label}</output>; }
export function ErrorNote({ message }: { message: string }) { return <div className="error-note" role="alert"><CircleAlert size={17} />{message}</div>; }
export function ReadOnly() { return <div className="mini-note"><LockKeyhole size={15} /> Disponível apenas para leitura.</div>; }
export function Empty({ icon, title, description }: {icon: ReactNode; title: string; description: string}) {
  return <div className="empty"><span className="empty-icon">{icon}</span><strong>{title}</strong><p>{description}</p></div>;
}
export function Status({ value }: {value: string}) { return <span className={`status status-${statuses.findIndex(item => item === value)}`}><i />{value}</span>; }
export function Modal({ title, subtitle, onClose, children, wide = false }: {title: string; subtitle?: string; onClose: () => void; children: ReactNode; wide?: boolean}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return <dialog ref={ref} className={`modal ${wide ? 'wide' : ''}`} onCancel={event => { event.preventDefault(); onClose(); }} aria-label={title}>
    <div className="modal-inner"><header className="modal-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button type="button" className="icon-btn" aria-label="Fechar" onClick={onClose}><X size={19} /></button></header>{children}</div>
  </dialog>;
}
export const errMessage = (error: unknown) => error instanceof Error && error.message ? (error.message === 'Input validation failed' ? 'Verifique os dados introduzidos e tente novamente.' : error.message) : 'Não foi possível concluir a operação.';
