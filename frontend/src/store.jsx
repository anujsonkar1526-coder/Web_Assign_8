import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, Bike, Check, ChevronDown, Clock3, MapPin, Minus, Plus, ReceiptText, Search, ShoppingBag, Sparkles, Star, Tag, UserRound, Utensils, X, Zap } from 'lucide-react';
import { api, Brand, Dialog, DishImage, money, orderCode, photo, read, save, time } from './shared.jsx';
import LocationForm, { mapUrl } from './location.jsx';
import { Bill, CouponPicker, couponSavings } from './promotions.jsx';

const categoryImages = ['bowl', 'burger', 'pizza2', 'biryani', 'salad', 'roll', 'fries', 'coffee', 'brownie'];
const categoryColors = ['#eee9ff', '#ffead7', '#fbe1d6', '#fff0c8', '#e5efdd', '#f7e2e9', '#ffefc9', '#ede4fa', '#f0ddd4'];
const samples = ['Spicy veg under ₹150', 'High-protein lunch', 'Something chocolatey'];
const emptyMenu = { menu: [], categories: [], states: [], steps: [] };

export default function Store() {
  const [data, setData] = useState(emptyMenu);
  const [loadError, setLoadError] = useState('');
  const [category, setCategory] = useState(0);
  const [veg, setVeg] = useState(false);
  const [search, setSearch] = useState('');
  const [session, setSession] = useState(() => read('account', null));
  const [destination, setDestination] = useState(() => read('destination', null));
  const resumePanel = useRef('');
  const [accountError, setAccountError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const [basket, setBasket] = useState(() => read('bag', {}));
  const [panel, setPanel] = useState(() => {
    const requested = new URLSearchParams(location.search).get('panel');
    return ['bag', 'orders', 'guest-orders'].includes(requested) ? requested : '';
  });
  const [orders, setOrders] = useState([]);
  const [orderError, setOrderError] = useState('');
  const [orderLoading, setOrderLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState(null);
  const [criteria, setCriteria] = useState([]);
  const [finderError, setFinderError] = useState('');
  const [finding, setFinding] = useState(false);
  const finderRequest = useRef();
  const [recipient, setRecipient] = useState(() => session?.customer.name || '');
  const [address, setAddress] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [couponCode, setCouponCode] = useState(() => read('coupon', ''));
  const [quote, setQuote] = useState(null);
  const [quoteVersion, setQuoteVersion] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const lastCheckout = useRef();
  const menuRef = useRef();

  const loadMenu = useCallback(async () => {
    try { setData(await api('/menu')); setLoadError(''); }
    catch (error) { setLoadError(error.message); }
  }, []);
  useEffect(() => { loadMenu(); }, [loadMenu]);
  useEffect(() => { save('bag', basket); }, [basket]);
  useEffect(() => { save('coupon', couponCode); }, [couponCode]);
  const quoteKey = JSON.stringify([basket, couponCode, quoteVersion]);
  useEffect(() => {
    if (panel !== 'bag' || !Object.keys(basket).length) return;
    const controller = new AbortController();
    const items = Object.entries(basket).map(([id, qty]) => ({ id, qty }));
    api('/quote', { method: 'POST', data: { items, couponCode }, signal: controller.signal })
      .then(bill => { if (!controller.signal.aborted) setQuote({ key: quoteKey, bill }); })
      .catch(error => { if (!controller.signal.aborted) setQuote({ key: quoteKey, error: error.message }); });
    return () => controller.abort();
  }, [panel, basket, couponCode, quoteKey]);
  useEffect(() => { save('destination', destination); }, [destination]);
  useEffect(() => {
    if (new URLSearchParams(location.search).has('panel')) history.replaceState(null, '', location.pathname + location.hash);
  }, []);

  const clearSession = useCallback(() => {
    save('account', null);
    setSession(null);
    setOrders([]);
    setRecipient('');
    setAddress('');
  }, []);

  useEffect(() => {
    if (!session?.token) return;
    const controller = new AbortController();
    api('/customer/me', { account: session.token, signal: controller.signal }).catch(error => {
      if (!controller.signal.aborted && error.status === 401) clearSession();
    });
    return () => controller.abort();
  }, [session, clearSession]);

  function chooseLocation(resume = '') {
    loadMenu();
    resumePanel.current = resume;
    setPanel('location');
  }

  async function signOut() {
    setSigningOut(true);
    setAccountError('');
    try {
      await api('/customer/logout', { method: 'POST', account: session.token });
      clearSession();
      setPanel('');
    } catch (error) {
      setAccountError(error.message);
    } finally { setSigningOut(false); }
  }

  const loadOrders = useCallback(async (signal, guest) => {
    try {
      const result = await api('/orders', { customer: guest, account: guest ? null : session?.token, signal });
      if (!signal?.aborted) { setOrders(result); setOrderError(''); }
    } catch (error) {
      if (!signal?.aborted) { setOrderError(error.message); if (error.status === 401 && !guest) clearSession(); }
    } finally {
      if (!signal?.aborted) setOrderLoading(false);
    }
  }, [session, clearSession]);
  useEffect(() => {
    const guest = panel === 'guest-orders';
    if (!guest && (panel !== 'orders' || !session)) return;
    if (guest && !read('customer', '')) return;
    const controller = new AbortController();
    setOrders([]);
    setOrderError('');
    setOrderLoading(true);
    loadOrders(controller.signal, guest);
    const interval = setInterval(() => loadOrders(controller.signal, guest), 3500);
    return () => { clearInterval(interval); controller.abort(); };
  }, [panel, loadOrders, session]);

  const cart = Object.entries(basket).map(([id, qty]) => ({ id, qty, dish: data.menu.find(dish => dish.id === id) }));
  const bagCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = cart.reduce((sum, { dish, qty }) => sum + (dish?.price || 0) * qty, 0);
  const unavailable = cart.some(({ dish }) => !dish?.available);
  const currentQuote = quote?.key === quoteKey ? quote : null;
  const bill = currentQuote?.bill;
  const charges = data.charges;
  const coupons = data.coupons || [];
  const radius = data.delivery?.enabled ? data.delivery.radiusKm : null;
  const missingPin = radius !== null && !destination?.pin;

  function change(id, delta) {
    setBasket(current => {
      const next = { ...current };
      const qty = Math.min(10, (next[id] || 0) + delta);
      if (qty <= 0) delete next[id]; else next[id] = qty;
      return next;
    });
    setCheckoutError('');
  }
  function resetFinder() {
    finderRequest.current?.abort();
    setFinding(false); setMatches(null); setCriteria([]); setFinderError('');
  }
  async function find(value) {
    const trimmed = value.trim();
    if (!trimmed) return;
    resetFinder();
    const controller = new AbortController();
    finderRequest.current = controller;
    setQuery(value); setFinding(true);
    try {
      const result = await api('/recommend', { method: 'POST', data: { query: trimmed }, signal: controller.signal });
      if (controller.signal.aborted) return;
      setCategory(0); setSearch(''); setVeg(false);
      setMatches(result.ids); setCriteria(result.criteria);
      menuRef.current?.scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
      if (!controller.signal.aborted) setFinderError(error.message);
    } finally {
      if (!controller.signal.aborted) setFinding(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (submitting || unavailable || !cart.length || !session || !destination || missingPin || !bill || bill.couponError) return;
    const payload = { location: destination, recipient, address, expectedTotal: bill.total, couponCode: bill.couponCode, items: cart.map(({ id, qty }) => ({ id, qty })) };
    const fingerprint = JSON.stringify(payload);
    if (lastCheckout.current?.fingerprint !== fingerprint) {
      lastCheckout.current = { fingerprint, requestId: crypto.randomUUID() };
    }
    setSubmitting(true); setCheckoutError('');
    try {
      const order = await api('/orders', { method: 'POST', account: session.token, data: { ...payload, requestId: lastCheckout.current.requestId } });
      setOrders(current => [order, ...current.filter(item => item.id !== order.id)]);
      setBasket({}); setCouponCode(''); lastCheckout.current = null; setPanel('orders');
    } catch (error) {
      setCheckoutError(error.message);
      if (error.status === 409) {
        setQuoteVersion(version => version + 1);
        await loadMenu();
      }
      if (error.status === 401) clearSession();
    } finally { setSubmitting(false); }
  }

  const source = matches ? matches.map(id => data.menu.find(dish => dish.id === id)).filter(Boolean) : data.menu;
  const visible = source.filter(dish => (!category || dish.cat === category) && (!veg || dish.veg) &&
    (dish.name + ' ' + dish.tags).toLowerCase().includes(search.toLowerCase().trim()));

  const close = () => { if (!submitting) setPanel(panel === 'location' ? resumePanel.current : ''); };
  return <>
    <header className="topbar"><div className="topbar-content">
      <Brand />
      <button className="location" onClick={() => chooseLocation()}><span className="location-icon"><MapPin size={19} /></span><span><small>DELIVERING TO</small><strong>{destination?.city || 'Set location'} <ChevronDown size={14} /></strong></span></button>
      <nav aria-label="Main navigation">
        <a className="nav-menu" href="#menu">Menu</a>
        <button className="nav-orders" aria-label="My orders" onClick={() => { if (session) setPanel('orders'); else location.assign('/login?next=orders'); }}><ReceiptText size={18} /><span>My orders</span></button>
        {session ? <button className="nav-account" aria-label="My account" onClick={() => setPanel('account')}><UserRound size={18} /><span>{session.customer.name.split(' ')[0]}</span></button>
          : <a className="nav-account" href="/login" aria-label="Customer sign-in"><UserRound size={18} /><span>Sign in</span></a>}
        <button className="bag-button" aria-label={'Bag ' + bagCount} onClick={() => { loadMenu(); setQuoteVersion(version => version + 1); setPanel('bag'); }}><ShoppingBag size={17} /><span>Bag</span><b>{bagCount}</b></button>
      </nav>
    </div></header>
    <main className="container">
      <section className="hero" aria-labelledby="hero-title">
        <img className="hero-photo" src={photo('hero')} alt="" fetchPriority="high" />
        <div className="hero-shade" />
        <div className="hero-content">
          <span className="hero-kicker"><Zap size={13} fill="currentColor" /> THE NEIGHBOURHOOD KITCHEN</span>
          <h1 id="hero-title">Good food.<br /><em>In a flash.</em></h1>
          <p>Fresh off the stove, straight to your door.<br className="desktop" /> {radius === null ? 'Explore demo ordering across India.' : 'Demo delivery within ' + radius + ' km of the kitchen.'}</p>
          <a className="lime-button" href="#menu">Explore the menu <ArrowDown size={16} /></a>
        </div>
        <div className="hero-caption"><Clock3 size={16} /><span><b>8–16 min</b><small>Kitchen prep</small></span></div>
      </section>
      {charges && <div className="promo-strip" aria-label="Delivery and coupon offers">
        <span className="promo-delivery"><Bike size={18} /> {charges.deliveryFee === 0 || charges.freeDeliveryMin === 0 ? 'Free delivery' : 'Free delivery on ' + money(charges.freeDeliveryMin) + '+ food orders'}</span>
        {coupons.slice(0, 2).map(coupon => <span key={coupon.code} className="promo-code"><Tag size={15} /> <b>{coupon.code}</b> {couponSavings(coupon)}</span>)}
      </div>}
      <section className="finder" aria-labelledby="finder-title">
        <div className="finder-intro"><div className="spark-icon"><Sparkles size={23} /></div><div><h2 id="finder-title">What are you craving?</h2><p>Tell the AI meal finder what sounds good.</p></div></div>
        <div className="finder-inputs"><form onSubmit={event => { event.preventDefault(); find(query); }}>
          <input aria-label="Describe your craving" maxLength={240} placeholder="Try “something spicy under ₹150”" value={query} onChange={event => setQuery(event.target.value)} required />
          <button className="dark-button" type="submit" disabled={finding || !data.menu.length}>{finding ? 'Finding…' : 'Find my food'} <ArrowRight size={16} /></button>
        </form>
        <div className="samples">{samples.map(sample => <button key={sample} disabled={!data.menu.length} onClick={() => find(sample)}>{sample}</button>)}</div>
        {finderError && <p className="error" role="alert">{finderError}</p>}</div>
      </section>
      <section className="categories" aria-labelledby="category-title">
        <h2 id="category-title">Explore the menu</h2>
        <div className="category-row">{data.categories.map((name, index) => <button key={name} className={category === index && !matches ? 'category selected' : 'category'} aria-pressed={category === index && !matches} onClick={() => { setCategory(index); resetFinder(); setSearch(''); menuRef.current?.scrollIntoView({ behavior: 'smooth' }); }}>
          <span className="category-image" style={{ background: categoryColors[index] }}>{index === 0 ? <Utensils size={28} strokeWidth={2.2} /> : <img src={photo(categoryImages[index])} alt="" />}</span><span>{index === 0 ? 'All dishes' : name}</span>
        </button>)}</div>
      </section>
      <section id="menu" ref={menuRef} className="menu-section" aria-labelledby="menu-title">
        <div className="menu-heading"><div><h2 id="menu-title">{matches ? 'Picked for your craving' : category ? data.categories[category] : 'Kitchen favourites'}</h2><p>{matches ? criteria.join(' · ') || 'Matches from the Zing menu' : 'Made fresh in your neighbourhood kitchen.'}</p></div>
          <div className="filters">{matches && <button className="outline" onClick={resetFinder}>Clear picks <X size={15} /></button>}
            <label className="search"><Search size={17} /><input aria-label="Search the menu" placeholder="Search dishes" value={search} onChange={event => setSearch(event.target.value)} /></label>
            <button className="outline" aria-pressed={veg} onClick={() => setVeg(!veg)}><span className="diet veg" /> Veg only</button>
          </div>
        </div>
        {loadError ? <div className="empty"><p className="error">{loadError}</p><button className="outline" onClick={loadMenu}>Retry menu</button></div>
          : !data.menu.length ? <div className="empty" role="status">Loading the kitchen menu…</div>
          : !visible.length ? <div className="empty"><Utensils size={32} /><h3>No dishes match</h3><p>Try a different search or clear your filters.</p><button className="outline" onClick={() => { setCategory(0); setVeg(false); setSearch(''); resetFinder(); }}>Show all dishes</button></div>
          : <div className="dish-grid">{visible.map(dish => <article className="dish" key={dish.id}>
            <div className="dish-photo"><DishImage dish={dish} alt={dish.name} loading="lazy" /><span className="dish-time"><Clock3 size={13} /> {dish.time} min prep</span></div>
            <div className="dish-details"><div className="dish-meta"><span><span className={'diet ' + (dish.veg ? 'veg' : 'nonveg')} />{dish.veg ? 'Veg' : 'Non-veg'}</span>{dish.rating != null && <span><Star size={13} fill="currentColor" /> {dish.rating.toFixed(1)}</span>}</div>
              <h3>{dish.name}</h3><p>{dish.desc}</p>
              <div className="dish-bottom"><strong>{money(dish.price)}</strong>
                {!dish.available ? <span className="sold-out">Sold out</span> : basket[dish.id] ? <Quantity item={dish.name} qty={basket[dish.id]} update={delta => change(dish.id, delta)} /> : <button className="add" onClick={() => change(dish.id, 1)} aria-label={'Add ' + dish.name}>Add <Plus size={16} /></button>}
              </div>
            </div>
          </article>)}</div>}
      </section>
    </main>
    <footer><div className="container footer-content"><Brand /><p>{radius === null ? 'Demo delivery across India' : 'Demo delivery within ' + radius + ' km'}</p><a href="/admin">Kitchen dashboard <ArrowUpRight size={15} /></a></div></footer>
    {panel === 'location' && <Dialog title="Delivery location" onClose={close} layout="map-dialog">
      <LocationForm value={destination} states={data.states || []} coverage={data.delivery} onSave={value => { setDestination(value); setCheckoutError(''); close(); }} />
      {loadError && <p className="error" role="alert">{loadError} <button className="outline" onClick={loadMenu}>Retry</button></p>}
    </Dialog>}
    {panel === 'account' && session && <Dialog title="My account" onClose={close}>
      <div className="stack"><b>{session.customer.name}</b><p className="muted">{session.customer.email}</p>
        <button className="outline" onClick={() => setPanel('orders')}>My orders <ArrowRight size={16} /></button>
        {read('customer', '') && <button className="outline" onClick={() => setPanel('guest-orders')}>Past guest orders on this device</button>}
        <button className="dark-button" onClick={signOut} disabled={signingOut}>{signingOut ? 'Signing out…' : 'Sign out'}</button>
        {accountError && <p className="error" role="alert">{accountError}</p>}
      </div>
    </Dialog>}
    {panel === 'bag' && <Dialog title="Your bag" onClose={close} drawer>
      {!cart.length ? <div className="empty"><ShoppingBag size={36} /><h3>Your bag is empty</h3><p>Add something from the menu to get started.</p><button className="dark-button" onClick={close}>Browse menu</button></div> :
        <><div className="cart-items">{cart.map(({ id, dish, qty }) => <div className="cart-row" key={id}><DishImage dish={dish} /><div><b>{dish?.name || 'Menu item'}</b><small>{dish?.available ? money(dish.price * qty) : 'Unavailable'}</small></div><Quantity item={dish?.name || 'item'} qty={qty} canAdd={dish?.available} update={delta => change(id, delta)} /></div>)}</div>
          <CouponPicker coupons={coupons} subtotal={bill?.subtotal ?? subtotal} selected={couponCode} bill={bill}
            apply={code => { setCouponCode(code); setCheckoutError(''); setQuoteVersion(version => version + 1); }} />
          {bill ? <>
            <Bill {...bill} />
            {charges && bill.fee > 0 && bill.subtotal < charges.freeDeliveryMin &&
              <p className="muted">Add {money(charges.freeDeliveryMin - bill.subtotal)} in food for free delivery.</p>}
          </> : currentQuote?.error ? <div className="quote-error">
            <p className="error" role="alert">{currentQuote.error}</p>
            <button className="outline" onClick={() => { loadMenu(); setQuoteVersion(version => version + 1); }}>Refresh bill</button>
          </div> : <p className="muted" role="status">Calculating your bill…</p>}
          {!session ? <div className="stack">
            <p className="muted">Sign in to place your order. Your bag will be saved.</p>
            <a className="lime-button wide" href="/login?next=bag">Sign in to checkout <ArrowRight size={18} /></a>
          </div> : <form className="stack" onSubmit={submit}><h3><Bike size={20} /> Delivery details</h3>
            <button className="outline delivery-button" type="button" onClick={() => chooseLocation('bag')}><MapPin size={17} />
              {destination ? destination.city + ', ' + destination.state + ' ' + destination.postcode : 'Set delivery location'} <ChevronDown size={15} />
            </button>
            {radius !== null && <p className="muted">Delivery within {radius} km of the kitchen.{missingPin && ' Add a map pin to continue.'}</p>}
            <label>Name<input required minLength={2} maxLength={80} autoComplete="name" value={recipient} onChange={event => setRecipient(event.target.value)} /></label>
            <label>Delivery address<textarea required minLength={8} maxLength={320} autoComplete="street-address" placeholder="Flat or house number, street and landmark" value={address} onChange={event => setAddress(event.target.value)} /></label>
            <p className="muted">Demo order · No payment collected</p>
            {unavailable && <p className="error">Remove unavailable items to continue.</p>}
            {checkoutError && <p className="error" role="alert">{checkoutError}</p>}
            <button type="submit" className="lime-button wide" disabled={submitting || unavailable || !destination || missingPin || !bill || Boolean(bill.couponError)}>{submitting ? 'Placing order…' : bill ? 'Place order · ' + money(bill.total) : 'Place order'} <ArrowRight size={18} /></button>
          </form>}</>}
    </Dialog>}
    {(panel === 'orders' || panel === 'guest-orders') && <Dialog title={panel === 'orders' ? 'My orders' : 'Past guest orders'} onClose={close} drawer>
      {panel === 'orders' && !session ? <a className="dark-button" href="/login?next=orders">Sign in to view your orders</a> : <>
      {orderError && <p className="error" role="alert">{orderError}</p>}
      {!orders.length && (orderLoading ? <p role="status" className="muted">Loading orders…</p> : !orderError && <div className="empty"><ReceiptText size={36} /><h3>No orders yet</h3><p>Your orders and delivery updates will appear here.</p><button className="dark-button" onClick={close}>Browse menu</button></div>)}
      {orders.map(order => <article className="tracking" key={order.id}><div className="tracking-head"><div><h3>{orderCode(order.id)}</h3><small>{time(order.created_at)}</small></div><strong>{money(order.total)}</strong></div>
        <p>{order.items.map(item => item.qty + '× ' + item.name).join(', ')}</p><p className="muted">{order.area}{order.delivery_location?.postcode && ' ' + order.delivery_location.postcode}{order.status < 4 && ' · Kitchen prep ' + order.eta + ' min'}</p>
        {order.delivery_location?.pin && <a className="order-map-link" href={mapUrl(order.delivery_location.pin)} target="_blank" rel="noreferrer"><MapPin size={15} /> View delivery pin</a>}
        {Boolean(order.packing_fee || order.coupon_code) && <details><summary>Bill details</summary>
          <Bill subtotal={order.subtotal} fee={order.fee} packingFee={order.packing_fee} discount={order.discount} couponCode={order.coupon_code} total={order.total} />
        </details>}
        <ol aria-label="Delivery progress">{data.steps.map((step, i) => <li key={step} className={i <= order.status ? 'done' : ''} aria-current={i === order.status ? 'step' : undefined}><span>{i <= order.status && <Check size={13} />}</span>{step}</li>)}</ol>
      </article>)}
      </>}
    </Dialog>}
  </>;
}

function Quantity({ item, qty, canAdd = true, update }) {
  return <div className="quantity"><button onClick={() => update(-1)} aria-label={'Remove one ' + item}><Minus size={15} /></button><span>{qty}</span><button onClick={() => update(1)} disabled={!canAdd || qty >= 10} aria-label={'Add one ' + item}><Plus size={15} /></button></div>;
}
