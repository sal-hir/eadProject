import React, { useCallback, useEffect, useRef, useState } from 'react';
import { merchantApi, authError } from '../../api/client';
import { Button, DataTable, EmptyState, ErrorState, Input, LoadingSkeleton, Modal, PageHeader, Pagination, Select, Textarea, Toast } from '../../components/ui';
import { StatusBadge } from '../../components/StatusBadge';

const base = '/merchants/operations';
const pageSize = 20;
const date = value => value ? new Date(value).toLocaleString() : '—';
const blankOrder = () => ({ merchantOrderId: '', pickupName: '', pickupPhone: '', pickupAddress: '', pickupDistrict: '', recipientName: '', recipientPhone: '', recipientAddress: '', recipientDistrict: '', description: '', weightKg: '1', lengthCm: '10', widthCm: '10', heightCm: '10', serviceType: 'STANDARD', notes: '' });

export function MerchantOperations({ section = 'all' }) {
  const [orders, setOrders] = useState({ orders: [], total: 0 });
  const [page, setPage] = useState(0), [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [settings, setSettings] = useState(null), [url, setUrl] = useState(''), [enabled, setEnabled] = useState(false);
  const [logs, setLogs] = useState({ deliveries: [], total: 0 }), [logPage, setLogPage] = useState(0);
  const [detail, setDetail] = useState(null), [delivery, setDelivery] = useState(null);
  const [secret, setSecret] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
  const [order, setOrder] = useState(blankOrder), [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const revision = useRef(0);

  const load = useCallback(async () => {
    const current = ++revision.current;
    setLoading(true); setError('');
    try {
      const [o, s, l] = await Promise.all([
        section !== 'webhooks' ? merchantApi.get(`${base}/orders`, { params: { page, size: pageSize, status: filter } }) : Promise.resolve(null),
        section !== 'orders' ? merchantApi.get(`${base}/webhook`) : Promise.resolve(null),
        section !== 'orders' ? merchantApi.get(`${base}/webhook/deliveries`, { params: { page: logPage, size: pageSize } }) : Promise.resolve(null),
      ]);
      if (current !== revision.current) return;
      if (o) setOrders(o.data.data);
      if (s) { setSettings(s.data.data); setUrl(s.data.data.url); setEnabled(s.data.data.enabled); }
      if (l) setLogs(l.data.data);
    } catch (e) { if (current === revision.current) setError(authError(e, 'Could not load merchant data')); }
    finally { if (current === revision.current) setLoading(false); }
  }, [page, filter, logPage, section]);

  useEffect(() => { load(); return () => { revision.current++; }; }, [load]);
  const action = async work => {
    setBusy(true); setError(''); setMessage('');
    try { await work(); } catch (e) { setError(authError(e, 'Operation failed')); }
    finally { setBusy(false); }
  };
  const refreshLogs = async () => setLogs((await merchantApi.get(`${base}/webhook/deliveries`, { params: { page: logPage, size: pageSize } })).data.data);

  const submitOrder = async event => {
    event.preventDefault();
    await action(async () => {
      const payload = {
        merchantOrderId: order.merchantOrderId.trim(),
        pickup: { name: order.pickupName.trim(), phone: order.pickupPhone.trim(), address: order.pickupAddress.trim(), district: order.pickupDistrict.trim() },
        recipient: { name: order.recipientName.trim(), phone: order.recipientPhone.trim(), address: order.recipientAddress.trim(), district: order.recipientDistrict.trim() },
        parcel: { description: order.description.trim(), weightKg: Number(order.weightKg), lengthCm: Number(order.lengthCm), widthCm: Number(order.widthCm), heightCm: Number(order.heightCm) },
        serviceType: order.serviceType, notes: order.notes.trim() || null,
      };
      await merchantApi.post(`${base}/orders`, payload, { headers: { 'Idempotency-Key': idempotencyKey } });
      setOrder(blankOrder()); setIdempotencyKey(crypto.randomUUID()); setPage(0); setFilter('');
      setMessage('Order submitted. It is pending parcel booking.');
      setOrders((await merchantApi.get(`${base}/orders`, { params: { page: 0, size: pageSize } })).data.data);
    });
  };

  const field = (key, label, props = {}) => <Input label={label} required={props.required !== false} type={props.type || 'text'} min={props.min} max={props.max} step={props.step} maxLength={props.maxLength} pattern={props.pattern} title={props.title} hint={props.hint} value={order[key]} onChange={e => setOrder(current => ({ ...current, [key]: e.target.value }))} />;
  const title = section === 'orders' ? 'Orders' : section === 'webhooks' ? 'Webhooks' : 'Orders and integrations';
  const description = section === 'orders'
    ? 'Create delivery requests and review the orders submitted for your business.'
    : section === 'webhooks'
      ? 'Configure status notifications for your shop and review webhook delivery attempts.'
      : 'Manage your delivery orders and shop integrations.';

  return <section className="mx-auto max-w-6xl space-y-5 p-6">
    <PageHeader title={title} description={description} actions={<Button variant="secondary" onClick={load} disabled={loading || busy}>Refresh {section === 'orders' ? 'orders' : section === 'webhooks' ? 'webhooks' : 'all'}</Button>} />
    {error && <ErrorState message={error} onRetry={load} />}
    {message && <Toast message={message} onDismiss={() => setMessage('')} />}
    {loading ? <LoadingSkeleton label={`Loading ${title.toLowerCase()}...`} /> : section !== 'orders' && !settings ? null : <div className="space-y-6">
      {section !== 'webhooks' && <section aria-label="Merchant orders" className="space-y-4">
        <details className="ui-card group p-5">
          <summary className="cursor-pointer font-semibold text-slate-900">Create delivery order</summary>
          <form className="mt-5 space-y-6" onSubmit={submitOrder}>
            <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">Submitted orders are accepted as pending booking. Parcel creation and tracking are not connected yet.</p>
            <div className="grid gap-4 sm:grid-cols-2">{field('merchantOrderId', 'Your order reference', { maxLength: 100, pattern: '[A-Za-z0-9][A-Za-z0-9._-]{0,99}', title: 'Start with a letter or number; use only letters, numbers, dots, underscores or hyphens.', hint: 'No spaces. Example: CUSTOMER-FOOD-001.' })}</div>
            <fieldset className="ui-card grid gap-4 p-4 sm:grid-cols-2"><legend className="px-1 font-semibold">Pickup details</legend>{field('pickupName', 'Contact name')}{field('pickupPhone', 'Contact phone', { type: 'tel', maxLength: 30 })}{field('pickupAddress', 'Pickup address', { maxLength: 500 })}{field('pickupDistrict', 'Pickup district', { maxLength: 120 })}</fieldset>
            <fieldset className="ui-card grid gap-4 p-4 sm:grid-cols-2"><legend className="px-1 font-semibold">Recipient details</legend>{field('recipientName', 'Recipient name')}{field('recipientPhone', 'Recipient phone', { type: 'tel', maxLength: 30 })}{field('recipientAddress', 'Drop-off address', { maxLength: 500 })}{field('recipientDistrict', 'Drop-off district', { maxLength: 120 })}</fieldset>
            <fieldset className="ui-card grid gap-4 p-4 sm:grid-cols-2"><legend className="px-1 font-semibold">Parcel details</legend>{field('description', 'Parcel description', { maxLength: 500 })}{field('weightKg', 'Weight (kg)', { type: 'number', min: '0.001', max: '1000', step: '0.001' })}{field('lengthCm', 'Length (cm)', { type: 'number', min: '0.1', max: '500', step: '0.1' })}{field('widthCm', 'Width (cm)', { type: 'number', min: '0.1', max: '500', step: '0.1' })}{field('heightCm', 'Height (cm)', { type: 'number', min: '0.1', max: '500', step: '0.1' })}<Select label="Service type" value={order.serviceType} onChange={e => setOrder(current => ({ ...current, serviceType: e.target.value }))}><option value="STANDARD">Standard</option><option value="EXPRESS">Express</option></Select><Textarea label="Delivery notes (optional)" maxLength={1000} value={order.notes} onChange={e => setOrder(current => ({ ...current, notes: e.target.value }))} /></fieldset>
            <Button type="submit" busy={busy} disabled={loading}>Submit order</Button>
          </form>
        </details>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><Select label="Order status" value={filter} onChange={e => { setFilter(e.target.value); setPage(0); }}><option value="">All statuses</option><option value="PENDING_BOOKING">Pending booking</option></Select><p className="text-sm text-slate-500">Accepted orders are waiting for parcel booking.</p></div>
        {orders.orders.length ? <DataTable caption="Merchant orders" rows={orders.orders} columns={[
          { key: 'merchantOrderId', label: 'Order reference' },
          { key: 'status', label: 'Status', render: item => <StatusBadge status={item.status} /> },
          { key: 'createdAt', label: 'Created', render: item => date(item.createdAt) },
          { key: 'trackingNumber', label: 'Tracking number', render: item => item.trackingNumber || 'Awaiting booking' },
          { key: 'details', label: 'Details', render: item => <Button variant="ghost" disabled={busy} onClick={() => action(async () => setDetail((await merchantApi.get(`${base}/orders/${item.id}`)).data.data))}>View</Button> },
        ]} /> : <EmptyState title="No orders yet" description="Create a delivery order above, or connect your shop backend using the Merchant Orders API." />}
        <Pagination page={page} pages={Math.max(1, Math.ceil(orders.total / pageSize))} onPageChange={setPage} disabled={busy} />
      </section>}

      {section !== 'orders' && settings && <>
        <section aria-label="Webhook settings" className="space-y-4">
          <form className="ui-card space-y-4 p-5" onSubmit={e => { e.preventDefault(); action(async () => {
            setSecret(''); const result = (await merchantApi.put(`${base}/webhook`, { url, enabled })).data.data;
            setSettings(result.settings); setSecret(result.signingSecret || ''); setMessage('Webhook settings saved.'); await refreshLogs();
          }); }}>
            <PageHeader title="Webhook settings" description="Send signed order and delivery events to your shop's HTTPS endpoint." />
            <Input label="Webhook URL" type="url" required maxLength={2000} placeholder="https://shop.example/webhooks/swiftdrop" value={url} onChange={e => setUrl(e.target.value)} />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} />Enable webhook delivery</label>
            <p className="text-sm text-slate-500">Public HTTPS endpoints on port 443 only. Changing the URL, disabling delivery or rotating the secret cancels queued deliveries.</p>
            <div className="flex flex-wrap gap-3"><Button type="submit" busy={busy}>Save webhook settings</Button><Button type="button" variant="secondary" disabled={busy || !settings.configured} onClick={() => {
              if (!window.confirm('Rotate the signing secret? Update your receiver; queued deliveries will be cancelled.')) return;
              action(async () => { setSecret(''); const result = (await merchantApi.post(`${base}/webhook/rotate`)).data.data; setSecret(result.signingSecret); setSettings(result.settings); await refreshLogs(); });
            }}>Rotate signing secret</Button><Button type="button" variant="secondary" disabled={busy || !settings.configured || !settings.enabled} onClick={() => action(async () => {
              await merchantApi.post(`${base}/webhook/test`); setMessage('Test webhook queued.'); await refreshLogs();
            })}>Send test webhook</Button></div>
          </form>
          {secret && <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 space-y-3"><h2 className="font-semibold">Save your signing secret</h2><p className="text-sm">This secret is shown once. Store it securely in your webhook receiver.</p><code className="block break-all">{secret}</code><div className="flex flex-wrap gap-3"><Button variant="secondary" onClick={() => action(async () => { await navigator.clipboard.writeText(secret); setMessage('Signing secret copied.'); })}>Copy signing secret</Button><Button variant="ghost" onClick={() => setSecret('')}>Dismiss</Button></div></div>}
        </section>
        <section aria-label="Webhook delivery history" className="space-y-4"><PageHeader title="Delivery history" description="Review attempts and retry state for webhook events." />
          {logs.deliveries.length ? <DataTable caption="Webhook delivery history" rows={logs.deliveries} columns={[
            { key: 'eventType', label: 'Event' }, { key: 'state', label: 'State' }, { key: 'attempts', label: 'Attempts' },
            { key: 'nextAttemptAt', label: 'Next attempt / lease expiry', render: item => date(item.nextAttemptAt) },
            { key: 'history', label: 'History', render: item => <Button variant="ghost" disabled={busy} onClick={() => action(async () => setDelivery((await merchantApi.get(`${base}/webhook/deliveries/${item.id}`)).data.data))}>View attempts</Button> },
          ]} /> : <EmptyState title="No webhook deliveries yet" description="Accepted order events and test webhooks will appear here." />}
          <Pagination page={logPage} pages={Math.max(1, Math.ceil(logs.total / pageSize))} onPageChange={setLogPage} disabled={busy} />
        </section>
      </>}
    </div>}

    <Modal open={!!detail} onClose={() => setDetail(null)} title="Order details">{detail && <div className="space-y-4 text-sm"><div className="flex flex-wrap items-center justify-between gap-3"><p className="font-semibold">{detail.merchantOrderId}</p><StatusBadge status={detail.status} /></div><p>Created: {date(detail.createdAt)}</p><p>Tracking: {detail.trackingNumber || 'Awaiting booking'}</p><div className="ui-card space-y-2 p-4"><h3 className="font-semibold">Pickup</h3><p>{detail.request.pickup.name} · {detail.request.pickup.phone}</p><p>{detail.request.pickup.address}, {detail.request.pickup.district}</p></div><div className="ui-card space-y-2 p-4"><h3 className="font-semibold">Recipient</h3><p>{detail.request.recipient.name} · {detail.request.recipient.phone}</p><p>{detail.request.recipient.address}, {detail.request.recipient.district}</p></div><p>{detail.request.parcel.description} · {detail.request.parcel.weightKg} kg · {detail.request.serviceType}</p>{detail.request.notes && <p>Notes: {detail.request.notes}</p>}</div>}</Modal>
    <Modal open={!!delivery} onClose={() => setDelivery(null)} title="Webhook delivery attempts">{delivery && <div className="space-y-4 text-sm"><p>State: {delivery.delivery.state}</p>{delivery.attempts.length ? <ol className="list-inside list-decimal space-y-2">{delivery.attempts.map(attempt => <li key={attempt.attemptNumber}>Attempt {attempt.attemptNumber}: {attempt.responseStatus ?? 'No HTTP response'} · {attempt.outcome} · {date(attempt.createdAt)}</li>)}</ol> : <p>No attempts yet. Delivery is queued.</p>}</div>}</Modal>
  </section>;
}
