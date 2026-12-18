import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Bike, CircleCheck, ClipboardList, IndianRupee, LogOut, MapPin, Plus, RefreshCw, Tag, Utensils } from 'lucide-react';
import { api, Brand, Dialog, DishImage, money, orderCode, time } from './shared.jsx';
import { mapUrl } from './location.jsx';
import { DeliverySettings, DishForm } from './kitchen-settings.jsx';
import { Bill, PricingSettings } from './promotions.jsx';

const sessionKey = 'zing:admin';
const labels = { all: 'All orders', active: 'In progress', delivered: 'Delivered' };

export default function Admin() {
  const [token, setToken] = useState(() => sessionStorage.getItem(sessionKey) || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const [tab, setTab] = useState('orders');
  const [filter, setFilter] = useState('all');
  const [pricingVersion, setPricingVersion] = useState(0);
  const [orders, setOrders] = useState(null);
  const [stats, setStats] = useState({ active: 0, delivered: 0, revenue: 0 });
  const [catalogue, setCatalogue] = useState({ menu: [], steps: [], categories: [], menuPhotos: [] });
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState('');
  const [menuError, setMenuError] = useState('');

  const logout = useCallback(() => {
    sessionStorage.removeItem(sessionKey);
    setToken(''); setOrders(null); setCreating(false);
  }, []);

  const refresh = useCallback(async signal => {
    try {
      const result = await api('/admin/orders', { admin: token, signal });
      if (!signal?.aborted) { setOrders(result.orders); setStats(result.stats); }
    } catch (failure) {
      if (signal?.aborted) return;
      setError(failure.message);
      if (failure.status === 401) logout();
    }
  }, [token, logout]);

  const refreshMenu = useCallback(async signal => {
    try {
      const result = await api('/menu', { signal });
      if (!signal?.aborted) { setCatalogue(result); setMenuError(''); }
    } catch (failure) {
      if (!signal?.aborted) setMenuError(failure.message);
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    refresh(controller.signal); refreshMenu(controller.signal);
    const id = setInterval(() => refresh(controller.signal), 5000);
    return () => { clearInterval(id); controller.abort(); };
  }, [token, refresh, refreshMenu]);

  async function login(event) {
    event.preventDefault(); setWorking(true); setError('');
    try {
      const result = await api('/admin/login', { method: 'POST', data: { email, password } });
      sessionStorage.setItem(sessionKey, result.token); setPassword(''); setToken(result.token);
    } catch (failure) { setError(failure.message); }
    finally { setWorking(false); }
  }

  async function advance(order) {
    setPending(order.id); setError('');
    try {
      await api('/admin/orders/' + order.id, { method: 'PATCH', admin: token, data: { status: order.status + 1 } });
      await refresh();
    } catch (failure) {
      setError(failure.message);
      if (failure.status === 401) logout();
      if (failure.status === 409) await refresh();
    } finally { setPending(''); }
  }

  async function updateDish(id, values) {
    const update = await api('/admin/menu/' + id, { method: 'PATCH', admin: token, data: values });
    setCatalogue(current => ({ ...current, menu: current.menu.map(item => item.id === id ? { ...item, ...update } : item) }));
  }

  async function addDish(data) {
    const dish = await api('/admin/menu', { method: 'POST', admin: token, data });
    setCatalogue(current => ({ ...current, menu: [dish, ...current.menu.filter(item => item.id !== dish.id)] }));
  }

  async function saveDelivery(data) {
    const delivery = await api('/admin/delivery', { method: 'PATCH', admin: token, data });
    setCatalogue(current => ({ ...current, delivery }));
    return delivery;
  }

  const visible = orders?.filter(order => filter === 'all' || (filter === 'active' ? order.status < 4 : order.status === 4));
  return <><header className="topbar"><div className="topbar-content"><Brand /><nav><a href="/" className="back-link" aria-label="Customer menu"><ArrowLeft size={17} /> <span>Customer menu</span></a>{token && <button className="outline" onClick={() => { setError(''); logout(); }}><LogOut size={16} /> Sign out</button>}</nav></div></header>
    {!token ? <main className="admin-login"><div className="spark-icon"><Utensils size={23} /></div><h1>Kitchen sign-in</h1><p className="muted">Manage incoming orders and menu availability.</p><form className="stack" onSubmit={login}>
      <label>Email<input type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} required /></label>
      <label>Password<input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="dark-button" disabled={working}>{working ? 'Signing in…' : 'Sign in'} <ArrowRight size={17} /></button>
    </form></main> :
      <main className="container admin-main"><div className="admin-heading"><div><span className="admin-kicker"><Utensils size={15} /> ZING KITCHEN</span><h1>Kitchen dashboard</h1></div><button className="outline" onClick={() => { setError(''); refresh(); refreshMenu(); setPricingVersion(version => version + 1); }}><RefreshCw size={16} /> Refresh</button></div>
        <div className="stats"><Stat icon={Bike} label="Active orders" value={stats.active} /><Stat icon={CircleCheck} label="Delivered orders" value={stats.delivered} /><Stat icon={IndianRupee} label="Delivered order value" value={money(stats.revenue)} /></div>
        <div className="admin-tabs" aria-label="Kitchen views"><button aria-pressed={tab === 'orders'} onClick={() => setTab('orders')}><ClipboardList size={18} /> Orders</button><button aria-pressed={tab === 'menu'} onClick={() => { setTab('menu'); refreshMenu(); }}><Utensils size={18} /> Menu</button><button aria-pressed={tab === 'delivery'} onClick={() => { setTab('delivery'); refreshMenu(); }}><MapPin size={18} /> Delivery area</button><button aria-pressed={tab === 'pricing'} onClick={() => setTab('pricing')}><Tag size={18} /> Charges & coupons</button></div>
        {error && <p className="error" role="alert">{error}</p>}
        {tab === 'orders' ? <section>
          <div className="admin-list-title"><h2>Order queue</h2><label><span className="sr-only">Filter orders</span><select value={filter} onChange={event => setFilter(event.target.value)}>{Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label></div>
          {!visible?.length && <div className="empty admin-empty"><ClipboardList size={30} /><h3>{orders ? 'No orders in this view' : error ? 'Orders unavailable' : 'Loading orders…'}</h3>{orders && <p>New customer orders appear here automatically.</p>}</div>}
          <div className="admin-orders">{visible?.map(order => <article key={order.id} className="admin-order">
            <div className="tracking-head"><div><h3>{orderCode(order.id)}</h3><small>{time(order.created_at)}</small></div><span className="status-chip">{catalogue.steps[order.status] || 'Status ' + (order.status + 1)}</span></div>
            <p><b>{order.recipient}</b> · {order.area}</p><p className="muted">{order.address}{order.delivery_location?.postcode && ' · PIN ' + order.delivery_location.postcode}</p>
            {order.delivery_location?.pin && <a className="order-map-link" href={mapUrl(order.delivery_location.pin)} target="_blank" rel="noreferrer">View delivery pin <ArrowRight size={15} /></a>}
            <ul>{order.items.map(item => <li key={item.id}>{item.qty}× {item.name}</li>)}</ul>
            {Boolean(order.packing_fee || order.coupon_code) && <details><summary>Bill details</summary><Bill subtotal={order.subtotal} fee={order.fee} packingFee={order.packing_fee} discount={order.discount} couponCode={order.coupon_code} total={order.total} /></details>}
            <div className="admin-order-bottom"><strong>{money(order.total)}</strong>{order.status < 4 && catalogue.steps.length > 0 && <button className="dark-button" disabled={Boolean(pending)} onClick={() => advance(order)}>{pending === order.id ? 'Updating…' : 'Mark ' + catalogue.steps[order.status + 1].toLowerCase()} <ArrowRight size={15} /></button>}</div>
          </article>)}</div>
        </section> : tab === 'menu' ? <section><div className="admin-list-title"><h2>Menu</h2>
          <button className="lime-button" disabled={catalogue.categories.length < 2} onClick={() => setCreating(true)}><Plus size={18} /> Create dish</button>
        </div>
          {menuError && <p className="error" role="alert">{menuError}</p>}
          {!menuError && !catalogue.menu.length && <p role="status">Loading menu…</p>}
          <div className="menu-editor">{catalogue.menu.map(dish => <DishEditor key={dish.id + ':' + dish.price + ':' + dish.available} dish={dish} category={catalogue.categories[dish.cat]} save={updateDish} expired={logout} />)}</div>
          {creating && <Dialog title="Create menu dish" onClose={() => setCreating(false)}>
            <DishForm categories={catalogue.categories} photos={catalogue.menuPhotos || []} onCreate={addDish} onClose={() => setCreating(false)} expired={logout} />
          </Dialog>}
        </section> : tab === 'pricing' ? <section>
          <div className="admin-list-title"><h2>Charges &amp; coupons</h2></div>
          <PricingSettings key={pricingVersion} token={token} expired={logout} />
        </section> : <section>
          <div className="admin-list-title"><h2>Delivery area</h2></div>
          {menuError && <p className="error" role="alert">{menuError}</p>}
          {catalogue.delivery ? <DeliverySettings settings={catalogue.delivery} save={saveDelivery} expired={logout} /> :
            !menuError && <p role="status">Loading delivery settings…</p>}
        </section>}
      </main>}
  </>;
}
function Stat({ icon: Icon, label, value }) {
  return <article className="stat"><div className="spark-icon"><Icon size={22} /></div><div><p>{label}</p><strong>{value}</strong></div></article>;
}

function DishEditor({ dish, category, save, expired }) {
  const [price, setPrice] = useState(dish.price);
  const [available, setAvailable] = useState(dish.available);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault(); setSaving(true); setError('');
    try { await save(dish.id, { price: Number(price), available }); }
    catch (failure) { setError(failure.message); if (failure.status === 401) expired(); }
    finally { setSaving(false); }
  }
  return <form className="edit-dish" onSubmit={submit}><DishImage dish={dish} /><div><b>{dish.name}</b><small>{category}</small></div>
    <label>Price (₹)<input type="number" min="1" max="9999" aria-label={'Price for ' + dish.name} required value={price} onChange={event => setPrice(event.target.value)} /></label>
    <label className="check"><input type="checkbox" checked={available} onChange={event => setAvailable(event.target.checked)} /> Available</label>
    <button className="outline" disabled={saving || (Number(price) === dish.price && available === dish.available)}>{saving ? 'Saving…' : 'Save'}</button>
    {error && <p className="error" role="alert">{error}</p>}
  </form>;
}
