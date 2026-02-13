import { FormEvent, useMemo, useState } from 'react';

const API_BASE = 'http://localhost:4000/v1';

type AuthState = {
  token: string;
  userId: string;
  email: string;
  organizationId?: string | null;
};

export function App() {
  const [email, setEmail] = useState('');
  const [magicToken, setMagicToken] = useState('');
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [organizationId, setOrganizationId] = useState('');
  const [log, setLog] = useState<string>('Ready');

  const isAuthenticated = useMemo(() => Boolean(auth?.token), [auth]);

  async function requestMagicLink(event: FormEvent) {
    event.preventDefault();
    const response = await fetch(`${API_BASE}/auth/request-magic-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });

    const payload = await response.json();
    if (!response.ok) {
      setLog(`Error: ${JSON.stringify(payload)}`);
      return;
    }

    setMagicToken(payload.devToken);
    setLog('Magic link created. Use token below to sign in.');
  }

  async function verifyMagicLink(event: FormEvent) {
    event.preventDefault();
    const response = await fetch(`${API_BASE}/auth/verify-magic-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, token: magicToken })
    });

    const payload = await response.json();
    if (!response.ok) {
      setLog(`Error: ${JSON.stringify(payload)}`);
      return;
    }

    setAuth({
      token: payload.accessToken,
      userId: payload.user.id,
      email: payload.user.email,
      organizationId: payload.user.organizationId
    });

    if (payload.user.organizationId) {
      setOrganizationId(payload.user.organizationId);
    }

    setLog('Login complete');
  }

  async function createOrganization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);

    const response = await fetch(`${API_BASE}/onboarding/organization`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: data.get('name'),
        slug: data.get('slug'),
        ownerEmail: email
      })
    });

    const payload = await response.json();
    if (!response.ok) {
      setLog(`Error: ${JSON.stringify(payload)}`);
      return;
    }

    setOrganizationId(payload.organization.id);
    setLog(`Organization created: ${payload.organization.name}`);
  }

  async function createCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth) {
      setLog('Please login first');
      return;
    }

    const data = new FormData(event.currentTarget);
    const response = await fetch(`${API_BASE}/courses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${auth.token}`
      },
      body: JSON.stringify({
        organizationId,
        code: data.get('code'),
        title: data.get('title'),
        term: data.get('term')
      })
    });

    const payload = await response.json();
    if (!response.ok) {
      setLog(`Error: ${JSON.stringify(payload)}`);
      return;
    }

    setLog(`Course created: ${payload.course.code}`);
  }

  return (
    <main className="page">
      <h1>Teach App Phase 0 Foundation</h1>
      <p className="muted">Email auth, organization onboarding, and course creation are wired for local testing.</p>

      <section>
        <h2>1) Login (Dev Magic Link)</h2>
        <form onSubmit={requestMagicLink} className="row">
          <input
            type="email"
            placeholder="instructor@school.edu"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <button type="submit">Request Link</button>
        </form>
        <form onSubmit={verifyMagicLink} className="row">
          <input
            type="text"
            placeholder="paste token"
            value={magicToken}
            onChange={(event) => setMagicToken(event.target.value)}
            required
          />
          <button type="submit">Verify Token</button>
        </form>
      </section>

      <section>
        <h2>2) Create Organization</h2>
        <form onSubmit={createOrganization} className="column">
          <input name="name" placeholder="Example University" required />
          <input name="slug" placeholder="example-university" required />
          <button type="submit">Create Organization</button>
        </form>
      </section>

      <section>
        <h2>3) Create Course</h2>
        <p className="muted">Authenticated: {isAuthenticated ? 'yes' : 'no'} | Org: {organizationId || 'none'}</p>
        <form onSubmit={createCourse} className="column">
          <input name="code" placeholder="MATH-101" required />
          <input name="title" placeholder="Calculus I" required />
          <input name="term" placeholder="Spring 2026" />
          <button type="submit" disabled={!isAuthenticated || !organizationId}>
            Create Course
          </button>
        </form>
      </section>

      <section>
        <h2>Log</h2>
        <pre>{log}</pre>
      </section>
    </main>
  );
}
