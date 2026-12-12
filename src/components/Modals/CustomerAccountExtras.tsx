import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { supabase } from '../../services/supabase';
import { Heart, Share2, CreditCard, UserRound, Languages, Package, Save, Pencil, ShieldCheck, Clock, Camera } from 'lucide-react';

interface Props { onOpenOrders?: () => void; }

export const CustomerAccountExtras: React.FC<Props> = ({ onOpenOrders }) => {
  const {
    user, setUser, allProducts, wishlistIds, toggleWishlist, customerOrders,
    language, setLanguage, showNotification
  } = useApp();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<'activity' | 'orders' | 'payments' | 'settings'>('activity');
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [sharedIds, setSharedIds] = useState<string[]>([]);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [avatarBusy, setAvatarBusy] = useState(false);

  useEffect(() => {
    if (tab !== 'activity') return;
    let active = true;
    void (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) return;
        const [activityResponse, profileResponse, sharedResponse] = await Promise.all([
          fetch('/api/customer/activity', { headers: { Authorization: `Bearer ${token}` } }),
          fetch('/api/customer/profile', { headers: { Authorization: `Bearer ${token}` } }),
          fetch('/api/customer/shared-products', { headers: { Authorization: `Bearer ${token}` } })
        ]);
        const activityResult = await activityResponse.json() as { items?: Array<{ product_id: string }> };
        const profileResult = await profileResponse.json() as { profile?: { avatar_url?: string | null } | null };
        const sharedResult = await sharedResponse.json() as { items?: Array<{ product_id: string }> };
        if (active && activityResponse.ok && Array.isArray(activityResult.items)) setRecentIds(activityResult.items.map((item) => item.product_id));
        if (active && profileResponse.ok && profileResult.profile?.avatar_url) setAvatarUrl(profileResult.profile.avatar_url);
        if (active && sharedResponse.ok && Array.isArray(sharedResult.items)) setSharedIds(sharedResult.items.map((item) => item.product_id));
      } catch { /* recent activity is optional when offline */ }
    })();
    return () => { active = false; };
  }, [tab, user.id]);

  if (!user) return null;

  const savedProducts = allProducts.filter((product) => wishlistIds.includes(product.id));
  const saveName = async () => {
    if (!name.trim() || !supabase) return;
    setSaving(true);
    try {
      const { data, error } = await supabase.auth.updateUser({ data: { full_name: name.trim() } });
      if (error) throw error;
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error('Your sign-in session expired. Please sign in again.');
      const profileResponse = await fetch('/api/customer/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ fullName: name.trim(), phone: user.phone, preferredLanguage: language })
      });
      const profileResult = await profileResponse.json() as { error?: string };
      if (!profileResponse.ok) throw new Error(profileResult.error || 'Profile could not be saved.');
      setUser({ ...user, name: data.user.user_metadata?.full_name || name.trim() });
      setEditing(false);
      showNotification('Profile updated successfully.');
    } catch (error) {
      showNotification(error instanceof Error ? error.message : 'Profile could not be updated.');
    } finally { setSaving(false); }
  };

  const uploadAvatar = async (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      showNotification('Choose a JPG, PNG or WebP photo under 5 MB.');
      return;
    }
    setAvatarBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error('Sign in again to update your photo.');
      const prepared = await fetch('/api/customer/avatar-upload-url', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ contentType: file.type, size: file.size })
      });
      const details = await prepared.json() as { uploadUrl?: string; publicUrl?: string; error?: string };
      if (!prepared.ok || !details.uploadUrl || !details.publicUrl) throw new Error(details.error || 'Photo upload could not start.');
      const uploaded = await fetch(details.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
      if (!uploaded.ok) throw new Error('Profile photo upload failed.');
      const saved = await fetch('/api/customer/profile', {
        method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ fullName: user.name, phone: user.phone, avatarUrl: details.publicUrl, preferredLanguage: language })
      });
      const savedResult = await saved.json() as { error?: string };
      if (!saved.ok) throw new Error(savedResult.error || 'Profile photo could not be saved.');
      setAvatarUrl(details.publicUrl);
      showNotification('Profile photo updated.');
    } catch (error) {
      showNotification(error instanceof Error ? error.message : 'Profile photo could not be updated.');
    } finally { setAvatarBusy(false); }
  };

  const savePreferredLanguage = async (nextLanguage: typeof language) => {
    setLanguage(nextLanguage);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      const response = await fetch('/api/customer/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ fullName: user.name, phone: user.phone, preferredLanguage: nextLanguage })
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || 'Language preference could not be saved.');
    } catch (error) {
      showNotification(error instanceof Error ? error.message : 'Language preference could not be saved.');
    }
  };

  const shareProduct = async (product: typeof allProducts[number]) => {
    const recordShare = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) return;
        await fetch('/api/customer/shared-products', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ productId: product.id })
        });
        setSharedIds((current) => [product.id, ...current.filter((id) => id !== product.id)]);
      } catch { /* sharing itself must remain available */ }
    };
    const url = new URL(window.location.href);
    url.searchParams.set('product', product.id);
    const shareData = { title: product.name, text: 'Explore this product at AK MALA', url: url.toString() };
    try {
      if (navigator.share) await navigator.share(shareData);
      else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareData.url);
        showNotification('Product link copied.');
      } else { showNotification('Sharing is not supported on this device.'); return; }
      await recordShare();
    } catch (error) {
      if (error instanceof Error && error.name !== 'AbortError') showNotification('Could not share this product.');
    }
  };

  return (
    <section className="space-y-3">
      <div className="rounded-2xl border border-amber-400/20 bg-white/[0.04] p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="rounded-xl bg-amber-400/10 p-2 text-amber-200"><UserRound className="h-5 w-5" /></span>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-gray-400">Customer profile</p>
              <p className="truncate text-sm font-bold text-white">{user.name}</p>
            </div>
          </div>
          <button type="button" onClick={() => setEditing((value) => !value)} className="flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-2 text-[11px] text-amber-200"><Pencil className="h-3 w-3" /> Edit</button>
        </div>
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 overflow-hidden rounded-full border border-amber-400/40 bg-black/30">
            {avatarUrl ? <img src={avatarUrl} alt="Profile" className="h-full w-full object-cover" /> : <UserRound className="m-3 h-6 w-6 text-amber-200" />}
          </div>
          <label className="cursor-pointer rounded-lg border border-white/15 px-2.5 py-2 text-[11px] text-amber-200">
            <Camera className="mr-1 inline h-3 w-3" /> {avatarBusy ? 'Uploading…' : 'Profile photo'}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={avatarBusy} onChange={(event) => { void uploadAvatar(event.target.files?.[0]); event.target.value = ''; }} />
          </label>
        </div>
        {editing && <div className="mt-3 flex gap-2">
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} aria-label="Full name" className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white" />
          <button type="button" disabled={saving || !name.trim()} onClick={() => void saveName()} className="flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-black disabled:opacity-50"><Save className="h-3 w-3" /> Save</button>
        </div>}
        <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-gray-300">
          <div className="rounded-lg bg-black/20 p-2"><span className="block text-gray-500">Email</span><span className="break-all">{user.email || 'Not connected'}</span></div>
          <div className="rounded-lg bg-black/20 p-2"><span className="block text-gray-500">Phone</span><span>{user.phone || 'Not connected'}</span></div>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1 rounded-xl bg-black/30 p-1">
        <button type="button" onClick={() => setTab('activity')} className={`rounded-lg py-2 text-[10px] font-bold ${tab === 'activity' ? 'bg-amber-400 text-black' : 'text-gray-300'}`}><Heart className="mx-auto mb-1 h-4 w-4" /> Activity</button>
        <button type="button" onClick={() => setTab('orders')} className={`rounded-lg py-2 text-[10px] font-bold ${tab === 'orders' ? 'bg-amber-400 text-black' : 'text-gray-300'}`}><Package className="mx-auto mb-1 h-4 w-4" /> Orders</button>
        <button type="button" onClick={() => setTab('payments')} className={`rounded-lg py-2 text-[10px] font-bold ${tab === 'payments' ? 'bg-amber-400 text-black' : 'text-gray-300'}`}><CreditCard className="mx-auto mb-1 h-4 w-4" /> Payments</button>
        <button type="button" onClick={() => setTab('settings')} className={`rounded-lg py-2 text-[10px] font-bold ${tab === 'settings' ? 'bg-amber-400 text-black' : 'text-gray-300'}`}><Languages className="mx-auto mb-1 h-4 w-4" /> Settings</button>
      </div>

      {tab === 'orders' && <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-white">Your orders ({customerOrders.length})</h4>
          <button type="button" onClick={onOpenOrders} className="text-[11px] text-amber-200">Full order details</button>
        </div>
        {customerOrders.length ? customerOrders.map((order) => (
          <article key={order.id} className="rounded-xl border border-white/10 bg-black/20 p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-white">{order.orderNumber}</p>
                <p className="mt-1 text-[10px] text-gray-400">{new Date(order.createdAt).toLocaleString('en-IN')}</p>
              </div>
              <strong className="shrink-0 text-sm text-amber-200">₹{order.total.toLocaleString('en-IN')}</strong>
            </div>
            <div className="mt-2 flex flex-wrap gap-2 text-[10px]">
              <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-emerald-200">Order: {order.orderStatus || 'Processing'}</span>
              <span className="rounded-full bg-white/5 px-2 py-1 text-gray-300">Payment: {order.paymentStatus || 'Pending'}</span>
            </div>
          </article>
        )) : <p className="rounded-xl bg-black/20 p-4 text-center text-xs text-gray-400">No orders yet. Your confirmed orders will appear here.</p>}
      </div>}

      {tab === 'activity' && <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-white">Wishlist ({savedProducts.length})</h4>
          <button type="button" onClick={onOpenOrders} className="flex items-center gap-1 text-[11px] text-amber-200"><Package className="h-3 w-3" /> My orders</button>
        </div>
        <div className="mt-4 space-y-2">
          <h4 className="flex items-center gap-1.5 text-xs font-bold text-white"><Share2 className="h-3.5 w-3.5 text-amber-200" /> Recently shared</h4>
          {sharedIds.length ? sharedIds.map((id) => allProducts.find((product) => product.id === id)).filter((product): product is typeof allProducts[number] => Boolean(product)).slice(0, 6).map((product) => (
            <div key={product.id} className="flex items-center gap-2 rounded-xl border border-white/10 p-2">
              <img src={product.image} alt={product.name} className="h-10 w-10 rounded-lg object-cover" />
              <span className="min-w-0 flex-1 truncate text-xs text-gray-200">{product.name}</span>
            </div>
          )) : <p className="text-[11px] text-gray-500">Products you share will appear here.</p>}
        </div>
        <div className="mt-4 space-y-2">
          <h4 className="flex items-center gap-1.5 text-xs font-bold text-white"><Clock className="h-3.5 w-3.5 text-amber-200" /> Recently viewed</h4>
          {recentIds.length ? recentIds.map((id) => allProducts.find((product) => product.id === id)).filter((product): product is typeof allProducts[number] => Boolean(product)).slice(0, 8).map((product) => (
            <div key={product.id} className="flex items-center gap-2 rounded-xl border border-white/10 p-2">
              <img src={product.image} alt={product.name} className="h-10 w-10 rounded-lg object-cover" />
              <span className="min-w-0 flex-1 truncate text-xs text-gray-200">{product.name}</span>
              <button type="button" onClick={() => void shareProduct(product)} className="rounded-lg p-2 text-gray-300" aria-label={`Share ${product.name}`}><Share2 className="h-4 w-4" /></button>
            </div>
          )) : <p className="text-[11px] text-gray-500">Recently viewed products will appear here.</p>}
        </div>
        {savedProducts.length ? savedProducts.map((product) => <div key={product.id} className="flex items-center gap-2 rounded-xl border border-white/10 p-2">
          <img src={product.image} alt={product.name} className="h-12 w-12 rounded-lg object-cover" />
          <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-white">{product.name}</p><p className="text-xs text-amber-200">₹{product.price}</p></div>
          <button type="button" onClick={() => void shareProduct(product)} aria-label={`Share ${product.name}`} className="rounded-lg p-2 text-gray-300"><Share2 className="h-4 w-4" /></button>
          <button type="button" onClick={() => toggleWishlist(product.id)} aria-label={`Remove ${product.name} from wishlist`} className="rounded-lg p-2 text-rose-300"><Heart className="h-4 w-4 fill-current" /></button>
        </div>) : <p className="rounded-xl bg-black/20 p-4 text-center text-xs text-gray-400">Your wishlist is empty. Save products with the heart icon while shopping.</p>}
      </div>}

      {tab === 'payments' && <div className="space-y-2">
        <h4 className="text-xs font-bold text-white">Payment & refund history</h4>
        {customerOrders.length ? customerOrders.map((order) => <div key={order.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 p-3 text-xs">
          <div><p className="font-semibold text-white">{order.orderNumber}</p><p className="mt-1 text-gray-400">{new Date(order.createdAt).toLocaleDateString('en-IN')}</p><p className="mt-1 text-gray-400">Payment: {order.paymentStatus}</p></div>
          <strong className="text-amber-200">₹{order.total.toLocaleString('en-IN')}</strong>
        </div>) : <p className="rounded-xl bg-black/20 p-4 text-center text-xs text-gray-400">Your payment history will appear after your first order.</p>}
        <p className="text-[10px] text-gray-500">Refund status is shown when it is provided by the order system. AK MALA does not store full card or UPI credentials here.</p>
      </div>}

      {tab === 'settings' && <div className="space-y-3 rounded-xl border border-white/10 p-3">
        <label className="block text-xs font-semibold text-white">Preferred language</label>
        <select value={language} onChange={(event) => void savePreferredLanguage(event.target.value as typeof language)} className="w-full rounded-lg border border-white/15 bg-[#101827] p-2.5 text-xs text-white">
          <option value="en">English</option><option value="hi">हिन्दी</option><option value="mr">मराठी</option><option value="gu">ગુજરાતી</option>
        </select>
        <div className="flex gap-2 rounded-lg bg-emerald-500/10 p-3 text-[11px] text-emerald-200"><ShieldCheck className="h-4 w-4 shrink-0" /><span>Your account is protected by verified sign-in. You can sign out securely below.</span></div>
        <button type="button" onClick={async () => {
          if (!window.confirm('Sign out of AK MALA on all devices?')) return;
          const { error } = await supabase.auth.signOut({ scope: 'global' });
          if (error) showNotification(error.message);
          else showNotification('Signed out from all devices.');
        }} className="w-full rounded-lg border border-white/15 px-3 py-2.5 text-xs font-semibold text-gray-200">Sign out all devices</button>
        <button type="button" onClick={async () => {
          if (!window.confirm('Submit an account deletion request? Your orders may need to be retained for legal and accounting records.')) return;
          try {
            const { data } = await supabase.auth.getSession();
            const token = data.session?.access_token;
            if (!token) throw new Error('Sign in again to request account deletion.');
            const response = await fetch('/api/customer/account-deletion-request', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
            const result = await response.json() as { error?: string };
            if (!response.ok) throw new Error(result.error || 'Request could not be submitted.');
            showNotification('Account deletion request submitted for review.');
          } catch (error) { showNotification(error instanceof Error ? error.message : 'Request could not be submitted.'); }
        }} className="w-full rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2.5 text-xs font-semibold text-red-200">Request account deletion</button>
        <p className="text-[10px] leading-5 text-gray-400">Deletion is reviewed by the store owner. Transaction records may be retained where legally required; the account is not deleted immediately.</p>
      </div>}
    </section>
  );
};
