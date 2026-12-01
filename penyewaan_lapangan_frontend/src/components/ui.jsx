import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import { STATUS } from '../lib/booking';

export function Logo({ light = false, to = '/' }) {
  return (
    <Link to={to} className={`logo${light ? ' light' : ''}`}>
      <span className="logo-mark">L /</span>
      <span>LAPANGIN</span>
    </Link>
  );
}

export const Badge = ({ tone = 'gray', children }) => <span className={`badge badge-${tone}`}>{children}</span>;

export function StatusBadge({ status }) {
  const s = STATUS[status] || { label: status, tone: 'gray' };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export function PageHead({ crumb, title, sub, actions }) {
  return (
    <>
      {crumb && <div className="crumb">{crumb}</div>}
      <div className="page-head">
        <div>
          <h1 className="page-title">{title}</h1>
          {sub && <p className="page-sub">{sub}</p>}
        </div>
        {actions && <div className="row no-print">{actions}</div>}
      </div>
    </>
  );
}

export function Field({ label, error, hint, children, className = '' }) {
  return (
    <div className={`field ${className}`}>
      {label && <label>{label}</label>}
      {children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children}
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="modal-x" onClick={onClose} aria-label="Tutup"><Icon name="x" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

// Dialog konfirmasi dengan dua tombol (Kembali / aksi)
export function ConfirmModal({ title, sub, onClose, onConfirm, confirmLabel, tone = 'primary', busy, children }) {
  return (
    <Modal title={title} onClose={onClose}>
      {sub && <p className="modal-sub">{sub}</p>}
      {children}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Kembali</button>
        <button className={`btn btn-${tone}`} onClick={onConfirm} disabled={busy}>{confirmLabel}</button>
      </div>
    </Modal>
  );
}

// Pagination. Saat backend siap, `page` & `size` dikirim sebagai LIMIT/OFFSET.
export function usePaged(list, size = 6) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(list.length / size));
  const cur = Math.min(page, pages);
  const items = useMemo(() => list.slice((cur - 1) * size, cur * size), [list, cur, size]);
  return { items, page: cur, setPage, pages, total: list.length, size };
}

function pageList(cur, pages) {
  if (pages <= 6) return Array.from({ length: pages }, (_, i) => i + 1);
  const set = new Set([1, 2, cur - 1, cur, cur + 1, pages]);
  const arr = [...set].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const out = [];
  arr.forEach((n, i) => { if (i && n - arr[i - 1] > 1) out.push('…'); out.push(n); });
  return out;
}

export function Pager({ p, label }) {
  const from = p.total ? (p.page - 1) * p.size + 1 : 0;
  const to = Math.min(p.page * p.size, p.total);
  return (
    <div className="pager-row">
      <span>Menampilkan {from}–{to} dari {p.total} {label}</span>
      <div className="pager">
        <button disabled={p.page <= 1} onClick={() => p.setPage(p.page - 1)} aria-label="Halaman sebelumnya"><Icon name="arrow-left" size={14} /></button>
        {pageList(p.page, p.pages).map((n, i) =>
          n === '…' ? <span key={`e${i}`}>…</span> : (
            <button key={n} className={n === p.page ? 'active' : ''} onClick={() => p.setPage(n)} aria-current={n === p.page ? 'page' : undefined}>{n}</button>
          ))}
        <button disabled={p.page >= p.pages} onClick={() => p.setPage(p.page + 1)} aria-label="Halaman berikutnya"><Icon name="arrow-right" size={14} /></button>
      </div>
    </div>
  );
}

// Toast
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((text, tone = 'ok') => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, text, tone }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 3600);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toast-host" role="status" aria-live="polite">
        {items.map((t) => <div key={t.id} className={`toast ${t.tone === 'error' ? 'error' : ''}`}>{t.text}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}
