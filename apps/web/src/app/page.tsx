import { fetchApiReadiness } from '@/lib/api';
import { getAppEnvironment, getAppVersion, getDefaultTimezone } from '@/lib/env';
import { formatDateTime } from '@/lib/format';

/**
 * Phase 0 bootstrap stranica.
 *
 * Namena je iskljucivo da potvrdi da same-origin routing radi i da su
 * kriticne zavisnosti dostupne.
 *
 * Pravi App Shell, Dashboard i CRM ekrani dolaze od M2, prema
 * 07-UI-UX-SPECIFICATION.md.
 */

export const dynamic = 'force-dynamic';

const STATE_LABEL: Record<string, string> = {
  up: 'Dostupno',
  down: 'Nedostupno',
  disabled: 'Iskljuceno',
};

export default async function HomePage(): Promise<React.ReactElement> {
  const readiness = await fetchApiReadiness();
  const timezone = getDefaultTimezone();

  return (
    <main
      style={{
        maxWidth: '760px',
        margin: '0 auto',
        padding: 'var(--space-xl) var(--space-md)',
      }}
    >
      <header style={{ marginBottom: 'var(--space-xl)' }}>
        <h1 style={{ margin: 0, fontSize: '20px' }}>IT011 Portal</h1>
        <p style={{ margin: '4px 0 0', color: 'var(--text-muted)' }}>
          Phase 0 — Project Bootstrap. Poslovni moduli još nisu implementirani.
        </p>
      </header>

      <section style={cardStyle}>
        <h2 style={headingStyle}>Okruženje</h2>
        <dl style={listStyle}>
          <Row label="Environment" value={getAppEnvironment()} />
          <Row label="Verzija" value={getAppVersion()} />
          <Row label="Timezone" value={timezone} />
          <Row label="Vreme servera" value={formatDateTime(new Date(), timezone)} />
        </dl>
      </section>

      <section style={cardStyle}>
        <h2 style={headingStyle}>Stanje API-ja</h2>
        {readiness === null ? (
          <p style={{ margin: 0, color: 'var(--danger)' }}>
            API trenutno nije dostupan. Proveriti da li servis radi.
          </p>
        ) : (
          <dl style={listStyle}>
            <Row
              label="Readiness"
              value={readiness.status === 'ok' ? 'Spreman' : 'Degradiran'}
              tone={readiness.status === 'ok' ? 'success' : 'danger'}
            />
            {Object.entries(readiness.checks).map(([name, check]) => (
              <Row
                key={name}
                label={name}
                value={STATE_LABEL[check.state] ?? check.state}
                tone={check.state === 'up' ? 'success' : 'danger'}
              />
            ))}
          </dl>
        )}
      </section>
    </main>
  );
}

const cardStyle: React.CSSProperties = {
  background: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-md)',
  padding: 'var(--space-lg)',
  marginBottom: 'var(--space-md)',
};

const headingStyle: React.CSSProperties = {
  margin: '0 0 var(--space-md)',
  fontSize: '14px',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  color: 'var(--text-muted)',
};

const listStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(140px, 200px) 1fr',
  gap: 'var(--space-sm) var(--space-md)',
  margin: 0,
};

function Row({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'success' | 'danger';
}): React.ReactElement {
  const color =
    tone === 'success' ? 'var(--success)' : tone === 'danger' ? 'var(--danger)' : 'var(--text)';

  return (
    <>
      <dt style={{ color: 'var(--text-muted)' }}>{label}</dt>
      <dd style={{ margin: 0, color, fontFamily: 'var(--font-mono)' }}>{value}</dd>
    </>
  );
}
