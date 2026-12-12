import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { supabase } from '../../services/supabase';
import { Heart, Share2, CreditCard, UserRound, Languages, Package, Save, Pencil, ShieldCheck } from 'lucide-react';

interface Props { onOpenOrders?: () => void; }

export const CustomerAccountExtras: React.FC<Props> = ({ onOpenOrders }) => {
  const {
    user, setUser, allProducts, wishlistIds, toggleWishlist, customerOrders,
    language, setLanguage, showNotification
  } = useApp();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<'activity' | 'payments' | 'settings'>('activity');

  if (!user) return null;

  const savedProducts = allProducts.filter((product) => wishlistIds.includes(product.id));
  const saveName = async () => {
    if (!name.trim() || !supabase) return;
    setSaving(true);
    try {
      const { data, error } = await supabase.auth.updateUser({ data: { full_name: name.trim() } });
      if (error) throw error;
      setUser({ ...user, name: data.user.user_metadata?.full_name || name.trim() });
      setEditing(false);
      showNotification('Profile name updated.');
    } catch (error) {
      showNotification(error instanceof Error ? error.message : 'Profile could not be updated.');
    } finally { setSaving(false); }
  };

  const shareProduct = async (product: typeof allProducts[number]) => {
    const url = new URL(window.location.href);
    url.searchParams.set('product', product.id);
    const shareData = { title: product.name, text: 'Explore this product at AK MALA', url: url.toString() };
    try {
      if (navigator.share) await navigator.share(shareData);
      else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareData.url);
        showNotification('Product link copied.');
      } else showNotification('Sharing is not supported on this device.');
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
        {editing && <div className="mt-3 flex gap-2">
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} aria-label="Full name" className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white" />
          <button type="button" disabled={saving || !name.trim()} onClick={() => void saveName()} className="flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-black disabled:opacity-50"><Save className="h-3 w-3" /> Save</button>
        </div>}
        <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-gray-300">
          <div className="rounded-lg bg-black/20 p-2"><span className="block text-gray-500">Email</span><span className="break-all">{user.email || 'Not connected'}</span></div>
          <div className="rounded-lg bg-black/20 p-2"><span className="block text-gray-500">Phone</span><span>{user.phone || 'Not connected'}</span></div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/30 p-1">
        <button type="button" onClick={() => setTab('activity')} className={`rounded-lg py-2 text-[10px] font-bold ${tab === 'activity' ? 'bg-amber-400 text-black' : 'text-gray-300'}`}><Heart className="mx-auto mb-1 h-4 w-4" /> Activity</button>
        <button type="button" onClick={() => setTab('payments')} className={`rounded-lg py-2 text-[10px] font-bold ${tab === 'payments' ? 'bg-amber-400 text-black' : 'text-gray-300'}`}><CreditCard className="mx-auto mb-1 h-4 w-4" /> Payments</button>
        <button type="button" onClick={() => setTab('settings')} className={`rounded-lg py-2 text-[10px] font-bold ${tab === 'settings' ? 'bg-amber-400 text-black' : 'text-gray-300'}`}><Languages className="mx-auto mb-1 h-4 w-4" /> Settings</button>
      </div>

      {tab === 'activity' && <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-white">Wishlist ({savedProducts.length})</h4>
          <button type="button" onClick={onOpenOrders} className="flex items-center gap-1 text-[11px] text-amber-200"><Package className="h-3 w-3" /> My orders</button>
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
        <select value={language} onChange={(event) => setLanguage(event.target.value as typeof language)} className="w-full rounded-lg border border-white/15 bg-[#101827] p-2.5 text-xs text-white">
          <option value="en">English</option><option value="hi">हिन्दी</option><option value="mr">मराठी</option><option value="gu">ગુજરાતી</option>
        </select>
        <div className="flex gap-2 rounded-lg bg-emerald-500/10 p-3 text-[11px] text-emerald-200"><ShieldCheck className="h-4 w-4 shrink-0" /><span>Your account is protected by verified sign-in. You can sign out securely below.</span></div>
        <p className="text-[10px] leading-5 text-gray-400">For account deletion or personal-data requests, contact AK MALA support so the account and related order records can be handled safely.</p>
      </div>}
    </section>
  );
};
