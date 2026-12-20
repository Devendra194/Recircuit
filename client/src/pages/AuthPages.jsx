import SessionError from '../components/SessionError';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const registrationFields = [
  ['fullName', 'Full name', 'text', 'name'], ['email', 'Email address', 'email', 'email'],
  ['college', 'College', 'text', 'organization'], ['department', 'Department', 'text', 'organization-title'],
  ['academicYear', 'Academic year', 'text', 'off'], ['city', 'City', 'text', 'address-level2'],
];
export function AuthPage({ signup = false }) {
  const { user, loading, sessionError, login, register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  if (loading) return <main className="auth-status">Checking your session…</main>;
  if (sessionError) return <SessionError/>;
  if (user) return <Navigate to="/marketplace" replace />;
  const fields = signup ? registrationFields : [registrationFields[1]];
  const change = (event) => setValues({ ...values, [event.target.name]: event.target.value });
  async function submit(event) {
    event.preventDefault(); setError('');
    if (signup && values.password !== values.confirmPassword) return setError('Passwords do not match.');
    setSubmitting(true);
    try { if (signup) { const { confirmPassword, ...data } = values; await register(data); } else await login(values); navigate('/marketplace', { replace: true }); }
    catch (err) { setError(err.response?.data?.error || 'Unable to connect. Please try again.'); }
    finally { setSubmitting(false); }
  }
  return <main className="auth-page"><div className="auth-card"><span className="eyebrow"><span />{signup ? 'JOIN THE COMMUNITY' : 'WELCOME BACK'}</span><h1>{signup ? 'Make your next idea possible.' : 'Good to see you again.'}</h1><p>{signup ? 'Create your student account and give good hardware a new life.' : 'Log in to connect with your student hardware community.'}</p><form onSubmit={submit}><div className="form-grid">{fields.map(([name, label, type, autoComplete]) => <label key={name} className={!signup ? 'full-field' : ''}>{label}<input name={name} type={type} autoComplete={autoComplete} required value={values[name] || ''} onChange={change}/></label>)}<label className={signup ? '' : 'full-field'}>Password<div className="password-input"><input name="password" type={showPassword ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 8 : undefined} required value={values.password || ''} onChange={change}/><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></label>{signup && <label>Confirm password<input name="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={8} required value={values.confirmPassword || ''} onChange={change}/></label>}</div>{signup && <p className="form-hint">Use at least 8 characters for your password.</p>}{error && <p className="form-error" role="alert">{error}</p>}<button className="button button-primary auth-submit" disabled={submitting} type="submit">{submitting ? 'Please wait…' : signup ? 'Create account' : 'Log in'} <ArrowRight size={17}/></button></form><div className="auth-switch">{signup ? 'Already have an account?' : 'New to ReCircuit?'} <Link to={signup ? '/login' : '/signup'}>{signup ? 'Log in' : 'Sign up'}</Link></div></div></main>;
}
export function ProtectedProfile() {
  const { user, loading, sessionError } = useAuth();
  if (loading) return <main className="auth-status">Checking your session…</main>;
  if (sessionError) return <SessionError/>;
  if (!user) return <Navigate to="/login" replace />;
  return <main className="auth-page"><div className="auth-card profile-card"><div className="profile-icon"><UserRound size={26}/></div><span className="eyebrow"><span />STUDENT PROFILE</span><h1>{user.fullName}</h1><p>Your ReCircuit community details.</p><dl>{[['Email', user.email], ['College', user.college], ['Department', user.department], ['Academic year', user.academicYear], ['City', user.city]].map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></div></main>;
}
