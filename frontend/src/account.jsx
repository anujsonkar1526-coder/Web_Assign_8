import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, UserRound } from 'lucide-react';
import { api, Brand, read, save } from './shared.jsx';

export default function Account() {
  const params = new URLSearchParams(location.search);
  const next = ['bag', 'orders'].includes(params.get('next')) ? params.get('next') : '';
  const [register, setRegister] = useState(params.get('mode') === 'register');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const session = await api(register ? '/customer/register' : '/customer/login', {
        method: 'POST',
        data: Object.fromEntries(fields),
      });
      save('account', session);
      location.assign(next ? '/?panel=' + next : '/');
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return <>
    <header className="topbar"><div className="topbar-content"><Brand /><nav><a className="back-link" href="/"><ArrowLeft size={16} /> Back to menu</a></nav></div></header>
    <main className="account-page container">
      <section className="account-art"><img src="/food/hero.webp" alt="" /><h1>Good food.<br />In a flash.</h1></section>
      <section className="account-form" aria-labelledby="account-title">
        <div className="spark-icon"><UserRound size={23} /></div>
        <h2 id="account-title">{register ? 'Create your account' : 'Customer sign-in'}</h2>
        <p className="muted">{register ? 'Save your Zing orders to one account.' : 'Sign in to order and track your deliveries.'}</p>
        <form className="stack" onSubmit={submit} key={register ? 'register' : 'login'}>
          {register && <label>Full name<input name="name" autoComplete="name" minLength={2} maxLength={80} required /></label>}
          <label>Email address<input type="email" name="email" autoComplete="username" maxLength={254} required /></label>
          <label>Password<input type="password" name="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={8} maxLength={128} required />{register && <small>Use at least 8 characters.</small>}</label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="dark-button" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <ArrowRight size={16} /></button>
        </form>
        <div className="account-switch">{register ? 'Already have an account?' : 'New to Zing?'} <button onClick={() => { setRegister(!register); setError(''); }} disabled={busy}>{register ? 'Sign in' : 'Create an account'}</button></div>
        {read('customer', '') && <a className="legacy-orders" href="/?panel=guest-orders">View past guest orders on this device</a>}
      </section>
    </main>
  </>;
}
