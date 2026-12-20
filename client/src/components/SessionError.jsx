import { useAuth } from '../context/AuthContext';

export default function SessionError() {
  const { refreshSession } = useAuth();
  return <main className="auth-status"><div className="session-error" role="alert"><h1>We can’t reach ReCircuit right now.</h1><p>Check that the server is running and connected to MongoDB, then try again.</p><button className="button button-primary" type="button" onClick={refreshSession}>Try again</button></div></main>;
}
