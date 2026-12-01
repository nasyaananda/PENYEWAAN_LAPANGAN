import Icon from './Icon';
import { jamLabel } from '../lib/booking';

export function Legend() {
  return (
    <div className="legend">
      <span style={{ color: 'var(--green)' }}><i style={{ background: 'var(--green)' }} />Tersedia</span>
      <span style={{ color: '#b33a3a' }}><i style={{ background: '#b33a3a' }} />Terisi</span>
      <span><i style={{ background: 'var(--navy)' }} />Dipilih</span>
    </div>
  );
}

export default function SlotGrid({ slots, selected, onSelect }) {
  return (
    <div className="slot-grid">
      {slots.map((s) => {
        const picked = selected && s.jam >= selected.mulai && s.jam < selected.selesai;
        const cls = picked ? 'selected' : s.status;
        const disabled = s.status !== 'free';
        return (
          <button key={s.jam} type="button" className={`slot ${cls}`} disabled={disabled} onClick={() => onSelect(s.jam)}
            aria-pressed={picked} aria-label={`${jamLabel(s.jam)} sampai ${jamLabel(s.jam + 1)}, ${picked ? 'dipilih' : s.status === 'free' ? 'tersedia' : s.status === 'busy' ? 'terisi' : 'sudah lewat'}`}>
            <b>{jamLabel(s.jam)} – {jamLabel(s.jam + 1)}</b>
            <small>
              {picked ? <><Icon name="check" size={12} stroke={2.5} /> Dipilih</> : s.status === 'free' ? 'Tersedia' : s.status === 'busy' ? 'Terisi' : 'Lewat'}
            </small>
          </button>
        );
      })}
    </div>
  );
}
