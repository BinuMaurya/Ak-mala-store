import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { supabase } from '../../services/supabase';
import { uploadStoreMediaWithAdminToken } from '../../services/mediaStorage';
import type { MediaItem, Product, Review } from '../../types';
import {
  Activity,
  Camera,
  Check,
  Download,
  Edit2,
  Film,
  Home,
  ImagePlus,
  KeyRound,
  Layers,
  LogOut,
  MessageCircle,
  Package,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Star,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Trash2,
  Upload,
  Users,
  X
} from 'lucide-react';

interface DashboardOrder {
  id: string;
  order_number: string;
  visitor_id: string | null;
  customer_name: string;
  phone: string;
  email: string | null;
  shipping_address: { line1: string; city: string; state: string; pincode: string };
  items: Array<{ productId: string; productName: string; selectedSize: string; quantity: number; pricePerUnit: number }>;
  subtotal: number;
  discount: number;
  delivery_charge: number;
  total: number;
  payment_method: string;
  payment_status: string;
  order_status: string;
  created_at: string;
}

interface DashboardEvent {
  id: string | number;
  visitor_id: string;
  event_type: 'page_view' | 'product_view' | 'wishlist_add' | 'wishlist_remove' | 'gallery_like' | 'gallery_unlike';
  product_id?: string | null;
  page_path?: string;
  metadata?: { product_id?: string; page_path?: string } | null;
  created_at: string;
}

interface DashboardData {
  orders: DashboardOrder[];
  events: DashboardEvent[];
}

type SellerTab = 'home' | 'orders' | 'reviews' | 'catalog' | 'media' | 'store';

const orderStatuses = ['confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered'] as const;
const productCategories: Product['category'][] = [
  'rose',
  'mogra',
  'marigold',
  'orchid',
  'tulsi',
  'temple',
  'wedding',
  'festive'
];
const galleryCategories: MediaItem['category'][] = [
  'ganpati_darshan',
  'customer_photos',
  'temple_events',
  'artisan_handcraft',
  'varmala_wedding'
];
const ADMIN_SESSION_STORAGE_KEY = 'ak_mala_admin_token';

function escapeCsv(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function formatWhatsAppPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function buildWhatsAppMessage(order: DashboardOrder, stage: 'confirm' | 'shipped' | 'delivered'): string {
  const itemsText = order.items
    .map((item) => `${item.productName} (${item.selectedSize}) x${item.quantity}`)
    .join(', ');

  if (stage === 'shipped') {
    return [
      `Namaste ${order.customer_name},`,
      `Aapka *AK MALA* order *#${order.order_number}* ship ho gaya hai.`,
      `Items: ${itemsText}`,
      `Total: ₹${order.total.toLocaleString('en-IN')} (${order.payment_status.toUpperCase()})`,
      `Address: ${order.shipping_address.line1}, ${order.shipping_address.city}, ${order.shipping_address.state} - ${order.shipping_address.pincode}`
    ].join('\n');
  }

  if (stage === 'delivered') {
    return [
      `Namaste ${order.customer_name},`,
      `Aapka *AK MALA* order *#${order.order_number}* deliver ho chuka hai.`,
      `Hamare saath shopping karne ke liye dhanyawad! Koi bhi sahayata ho toh isi WhatsApp par message karein.`
    ].join('\n');
  }

  return [
    `Namaste ${order.customer_name},`,
    `Aapka *AK MALA* order *#${order.order_number}* confirm ho gaya hai.`,
    `Items: ${itemsText}`,
    `Total Amount: ₹${order.total.toLocaleString('en-IN')} (${order.payment_method.toUpperCase()} · ${order.payment_status.toUpperCase()})`,
    `Delivery Address: ${order.shipping_address.line1}, ${order.shipping_address.city}, ${order.shipping_address.state} - ${order.shipping_address.pincode}`
  ].join('\n');
}

const buildSizePricing = (sizesText: string, pricesText: string, basePrice: number): Product['availableSizes'] => {
  const priceBySize = new Map<string, number>();
  pricesText.split(',').forEach((entry) => {
    const separator = entry.lastIndexOf(':');
    if (separator < 1) return;
    const sizeKey = entry.slice(0, separator).replace(/[^0-9.]/g, '');
    const amount = Number(entry.slice(separator + 1).replace(/[^0-9.]/g, ''));
    if (sizeKey && Number.isFinite(amount) && amount >= 0) priceBySize.set(sizeKey, amount);
  });
  return sizesText.split(',').map((value) => value.trim()).filter(Boolean).map((size) => {
    const absolutePrice = priceBySize.get(size.replace(/[^0-9.]/g, ''));
    return {
      size: size as Product['availableSizes'][number]['size'],
      name: `${size} Standard`,
      extraPrice: absolutePrice === undefined ? 0 : absolutePrice - basePrice
    };
  });
};

export const AdminDashboardModal: React.FC = () => {
  const {
    isDashboardOpen,
    setIsDashboardOpen,
    setIsAdminOpen,
    adminAccessToken,
    setAdminAccessToken,
    showNotification,
    allProducts,
    addProduct,
    updateProduct,
    deleteProduct,
    siteAssets,
    updateSiteAssets,
    galleryItems,
    addGalleryItem,
    deleteGalleryItem,
    videosList,
    addVideoItem,
    deleteVideoItem
  } = useApp();

  const [activeTab, setActiveTab] = useState<SellerTab>('home');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminTotpCode, setAdminTotpCode] = useState('');
  const [adminAuthStep, setAdminAuthStep] = useState<'credentials' | 'verify' | 'enroll'>('credentials');
  const [adminFactorId, setAdminFactorId] = useState('');
  const [adminChallengeId, setAdminChallengeId] = useState('');
  const [adminQrCode, setAdminQrCode] = useState('');
  const [adminTotpSecret, setAdminTotpSecret] = useState('');
  const [localAdminToken, setLocalAdminToken] = useState<string | null>(null);
  const activeToken = adminAccessToken || localAdminToken;
  const isUnlocked = Boolean(activeToken);

  const [data, setData] = useState<DashboardData | null>(null);
  const [reviewQueue, setReviewQueue] = useState<Review[]>([]);
  const [reviewQueueLoading, setReviewQueueLoading] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [printingOrder, setPrintingOrder] = useState<DashboardOrder | null>(null);
  const [deliveryCodes, setDeliveryCodes] = useState<Record<string, string>>({});
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  // Orders filter state
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [orderSearch, setOrderSearch] = useState('');

  // Catalog / Products state (Meesho style)
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState<string>('all');
  const [showAddProductForm, setShowAddProductForm] = useState(false);
  const [uploadingProductPhoto, setUploadingProductPhoto] = useState(false);
  const [newProduct, setNewProduct] = useState({
    name: '',
    category: 'rose' as Product['category'],
    price: 499,
    originalPrice: 699,
    stockQuantity: 25,
    image: '',
    description: 'Handcrafted fresh sacred mala with royal zari finish.',
    bestForDeity: 'Ganpati Bappa & Temple',
    sku: '',
    colorsText: '',
    sizesText: '12",22",36"',
    sizePricesText: '',
    tagsText: 'New Arrival,Handcrafted',
    flowersText: 'Fresh Flowers,Gold Zari',
    hindiName: '',
    marathiName: '',
    hindiDescription: '',
    freshnessHours: 72,
    fragranceLevel: 'Divine Sacred' as Product['fragranceLevel']
  });
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [editProductDraft, setEditProductDraft] = useState<{
    name: string;
    category: Product['category'];
    price: number;
    originalPrice: number;
    stockQuantity: number;
    image: string;
    description: string;
    hindiDescription: string;
    bestForDeity: string;
    sku: string;
    colorsText: string;
    sizesText: string;
    sizePricesText: string;
    tagsText: string;
    flowersText: string;
    hindiName: string;
    marathiName: string;
    freshnessHours: number;
    fragranceLevel: Product['fragranceLevel'];
  } | null>(null);

  // Media Studio state (Add & Remove Photos / Videos)
  const [targetCollection, setTargetCollection] = useState<'gallery' | 'video'>('gallery');
  const [mediaKind, setMediaKind] = useState<'image' | 'video'>('image');
  const [mediaCategory, setMediaCategory] = useState<MediaItem['category']>('ganpati_darshan');
  const [mediaTitle, setMediaTitle] = useState('');
  const [mediaTagsText, setMediaTagsText] = useState('mala, handmade, ak mala');
  const [videoDuration, setVideoDuration] = useState('0:30');
  const [uploadedUrl, setUploadedUrl] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [mediaFilter, setMediaFilter] = useState<'all' | 'photos' | 'gallery_videos' | 'store_videos'>('all');
  const [mediaSearch, setMediaSearch] = useState('');

  // Store & Hero Murti state
  const [heroImageDraft, setHeroImageDraft] = useState(siteAssets.heroGaneshaImage);
  const [heroHeadlineDraft, setHeroHeadlineDraft] = useState(siteAssets.heroHeadline);
  const [heroHighlightDraft, setHeroHighlightDraft] = useState(siteAssets.heroHeadlineHighlight);
  const [offerEnabledDraft, setOfferEnabledDraft] = useState(siteAssets.offerEnabled);
  const [offerCodeDraft, setOfferCodeDraft] = useState(siteAssets.offerCode);
  const [offerDiscountDraft, setOfferDiscountDraft] = useState(siteAssets.offerDiscountPercent);
  const [offerBannerDraft, setOfferBannerDraft] = useState(siteAssets.offerBannerText);
  const [freeDeliveryDraft, setFreeDeliveryDraft] = useState(siteAssets.freeDeliveryThreshold);
  const [uploadingHeroPhoto, setUploadingHeroPhoto] = useState(false);

  useEffect(() => {
    setHeroImageDraft(siteAssets.heroGaneshaImage);
    setHeroHeadlineDraft(siteAssets.heroHeadline);
    setHeroHighlightDraft(siteAssets.heroHeadlineHighlight);
    setOfferEnabledDraft(siteAssets.offerEnabled);
    setOfferCodeDraft(siteAssets.offerCode);
    setOfferDiscountDraft(siteAssets.offerDiscountPercent);
    setOfferBannerDraft(siteAssets.offerBannerText);
    setFreeDeliveryDraft(siteAssets.freeDeliveryThreshold);
  }, [siteAssets]);

  useEffect(() => {
    if (!printingOrder) return;
    const timer = window.setTimeout(() => {
      window.print();
      setPrintingOrder(null);
    }, 50);
    return () => window.clearTimeout(timer);
  }, [printingOrder]);

  useEffect(() => {
    if (!isDashboardOpen || !activeToken) return;
    let cancelled = false;
    setLoading(true);
    setError('');

    void fetch('/api/admin/data', {
      headers: {
        Authorization: `Bearer ${activeToken}`,
        'x-admin-code': activeToken
      }
    })
      .then(async (response) => {
        const result = (await response.json()) as DashboardData & { error?: string };
        if (!response.ok) throw new Error(result.error || 'Owner data could not be loaded.');
        if (!cancelled) setData(result);
      })
      .catch((requestError: unknown) => {
        if (!cancelled) {
          setData(null);
          setError(requestError instanceof Error ? requestError.message : 'Owner data could not be loaded.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isDashboardOpen, activeToken]);

  useEffect(() => {
    if (!isDashboardOpen || !activeToken || activeTab !== 'reviews') return;
    let cancelled = false;
    setReviewQueueLoading(true);
    void fetch('/api/admin/reviews?status=pending', {
      headers: { Authorization: `Bearer ${activeToken}`, 'x-admin-code': activeToken }
    }).then(async (response) => {
      const result = await response.json() as { reviews?: Review[]; error?: string };
      if (!response.ok) throw new Error(result.error || 'Reviews could not be loaded.');
      if (!cancelled) setReviewQueue(result.reviews || []);
    }).catch((loadError) => {
      if (!cancelled) showNotification(loadError instanceof Error ? loadError.message : 'Reviews could not be loaded.');
    }).finally(() => {
      if (!cancelled) setReviewQueueLoading(false);
    });
    return () => { cancelled = true; };
  }, [isDashboardOpen, activeToken, activeTab, showNotification]);

  const moderateReview = async (reviewId: string, status: 'approved' | 'rejected') => {
    if (!activeToken) return;
    try {
      const response = await fetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${activeToken}`, 'x-admin-code': activeToken },
        body: JSON.stringify({ status })
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || 'Review could not be updated.');
      setReviewQueue((current) => current.filter((item) => item.id !== reviewId));
      showNotification(status === 'approved' ? 'Review published.' : 'Review rejected.');
    } catch (moderationError) {
      showNotification(moderationError instanceof Error ? moderationError.message : 'Review could not be updated.');
    }
  };

  const metrics = useMemo(() => {
    const events = data?.events || [];
    const orders = data?.orders || [];
    const productNames = new Map(allProducts.map((product) => [product.id, product.name]));
    const productActivity = new Map<string, { views: number; netWishlist: number }>();

    events.forEach((event) => {
      const eventProductId = event.product_id || event.metadata?.product_id || null;
      if (!eventProductId || !['product_view', 'wishlist_add', 'wishlist_remove'].includes(event.event_type)) return;
      const current = productActivity.get(eventProductId) || { views: 0, netWishlist: 0 };
      if (event.event_type === 'product_view') current.views += 1;
      if (event.event_type === 'wishlist_add') current.netWishlist += 1;
      if (event.event_type === 'wishlist_remove') current.netWishlist -= 1;
      productActivity.set(eventProductId, current);
    });

    orders.forEach((order) => order.items.forEach((item) => productNames.set(item.productId, item.productName)));
    const paidOrders = orders.filter((order) => order.payment_status === 'paid');

    return {
      visitors: new Set(events.map((event) => event.visitor_id)).size,
      pageViews: events.filter((event) => event.event_type === 'page_view').length,
      productViews: events.filter((event) => event.event_type === 'product_view').length,
      wishlistAdds: events.filter((event) => event.event_type === 'wishlist_add').length,
      totalOrders: orders.length,
      paidOrders: paidOrders.length,
      revenue: paidOrders.reduce((total, order) => total + order.total, 0),
      productActivity: [...productActivity.entries()]
        .map(([id, activity]) => ({ id, name: productNames.get(id) || id, ...activity }))
        .sort((left, right) => right.netWishlist - left.netWishlist || right.views - left.views)
    };
  }, [data, allProducts]);

  const filteredOrders = useMemo(() => {
    const orders = data?.orders || [];
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesStatus = orderStatusFilter === 'all' || order.order_status === orderStatusFilter;
      const matchesSearch =
        !q ||
        order.order_number.toLowerCase().includes(q) ||
        order.customer_name.toLowerCase().includes(q) ||
        order.phone.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [data, orderStatusFilter, orderSearch]);

  const filteredProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return allProducts.filter((product) => {
      const matchesCat = catalogCategoryFilter === 'all' || product.category === catalogCategoryFilter;
      const matchesSearch =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        product.tags.some((tag) => tag.toLowerCase().includes(q));
      return matchesCat && matchesSearch;
    });
  }, [allProducts, catalogSearch, catalogCategoryFilter]);

  const filteredMedia = useMemo(() => {
    const q = mediaSearch.trim().toLowerCase();
    const galleryEntries = galleryItems.map((item) => ({
      source: 'gallery' as const,
      id: item.id,
      title: item.title,
      kind: item.type,
      url: item.url,
      thumbnailUrl: item.thumbnailUrl || item.url,
      category: item.category
    }));
    const videoEntries = videosList.map((video) => ({
      source: 'video' as const,
      id: video.id,
      title: video.title,
      kind: 'video' as const,
      url: video.videoUrl || video.image,
      thumbnailUrl: video.image,
      category: video.category
    }));

    const combined =
      mediaFilter === 'photos'
        ? galleryEntries.filter((entry) => entry.kind === 'image')
        : mediaFilter === 'gallery_videos'
        ? galleryEntries.filter((entry) => entry.kind === 'video')
        : mediaFilter === 'store_videos'
        ? videoEntries
        : [...galleryEntries, ...videoEntries];

    if (!q) return combined;
    return combined.filter(
      (item) => item.title.toLowerCase().includes(q) || item.category.toLowerCase().includes(q)
    );
  }, [galleryItems, videosList, mediaFilter, mediaSearch]);

  if (!isDashboardOpen) return null;

  const unlockAdminPanel = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase) {
      setError('Supabase Auth configure nahi hai. Owner login abhi available nahi hai.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      if (adminAuthStep === 'credentials') {
        const email = adminEmail.trim().toLowerCase();
        if (!email || !adminPassword) throw new Error('Owner email aur password enter karein.');

        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password: adminPassword
        });
        if (signInError) throw signInError;

        const { data: factorData, error: factorError } = await supabase.auth.mfa.listFactors();
        if (factorError) throw factorError;

        const verifiedTotp = factorData.totp.find((factor) => factor.status === 'verified');
        if (verifiedTotp) {
          const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
            factorId: verifiedTotp.id
          });
          if (challengeError) throw challengeError;
          setAdminFactorId(verifiedTotp.id);
          setAdminChallengeId(challengeData.id);
          setAdminQrCode('');
          setAdminTotpSecret('');
          setAdminAuthStep('verify');
          setAdminPassword('');
          setError('Authenticator App se 6-digit code enter karein.');
          return;
        }

        // Remove abandoned, unverified enrollments so the owner can safely restart setup.
        for (const factor of factorData.totp) {
          if (factor.status !== 'verified') {
            const { error: removeError } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
            if (removeError) throw removeError;
          }
        }

        // Supabase may retain a factor name briefly after an abandoned enrollment.
        // Use a fresh unique label so an existing factor name cannot block owner setup.
        const enrollmentName = `AK MALA Owner Authenticator ${Date.now()}`;
        const { data: enrollment, error: enrollmentError } = await supabase.auth.mfa.enroll({
          factorType: 'totp',
          friendlyName: enrollmentName
        });
        if (enrollmentError) throw enrollmentError;

        const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
          factorId: enrollment.id
        });
        if (challengeError) throw challengeError;

        setAdminFactorId(enrollment.id);
        setAdminChallengeId(challengeData.id);
        setAdminQrCode(enrollment.totp.qr_code);
        setAdminTotpSecret(enrollment.totp.secret);
        setAdminAuthStep('enroll');
        setAdminPassword('');
        setError('QR code scan karein, phir Authenticator App ka 6-digit code enter karein.');
        return;
      }

      if (!/^\d{6}$/.test(adminTotpCode.trim())) {
        throw new Error('Authenticator App ka 6-digit code enter karein.');
      }
      if (!adminFactorId || !adminChallengeId) {
        throw new Error('MFA challenge expire ho gaya. Email aur password se dobara sign in karein.');
      }

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: adminFactorId,
        challengeId: adminChallengeId,
        code: adminTotpCode.trim()
      });
      if (verifyError) throw verifyError;

      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) throw new Error('Verified owner session nahi mila.');

      const { data: assurance, error: assuranceError } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError || assurance.currentLevel !== 'aal2') {
        throw new Error('Authenticator verification complete nahi hua. Dobara try karein.');
      }

      setLocalAdminToken(accessToken);
      setAdminAccessToken(accessToken);
      setAdminTotpCode('');
      setAdminFactorId('');
      setAdminChallengeId('');
      setAdminQrCode('');
      setAdminTotpSecret('');
      setAdminAuthStep('credentials');
      showNotification('Owner login verified with Authenticator App.');
    } catch (unlockError) {
      setError(unlockError instanceof Error ? unlockError.message : 'Owner login complete nahi ho paya.');
    } finally {
      setLoading(false);
    }
  };

  const lockAdminPanel = () => {
    setLocalAdminToken(null);
    setAdminAccessToken(null);
    setData(null);
    setAdminEmail('');
    setAdminPassword('');
    setAdminTotpCode('');
    setAdminFactorId('');
    setAdminChallengeId('');
    setAdminQrCode('');
    setAdminTotpSecret('');
    setAdminAuthStep('credentials');
    setError('');
    try { window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY); } catch { /* storage may be unavailable */ }
    void supabase?.auth.signOut();
  };

  const uploadFileToStorage = async (file: File): Promise<string> => {
    if (!activeToken) throw new Error('Admin session expired. Dobara unlock karein.');
    return uploadStoreMediaWithAdminToken(file, activeToken);
  };

  const handleMediaFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingMedia(true);
    try {
      const publicUrl = await uploadFileToStorage(file);
      setUploadedUrl(publicUrl);
      if (file.type.startsWith('image/')) {
        setThumbnailUrl(publicUrl);
        setMediaKind('image');
      } else if (file.type.startsWith('video/')) {
        setMediaKind('video');
      }
      showNotification('File upload ho gayi! Ab "Add & Save" par click karein.');
    } catch (uploadErr) {
      showNotification(uploadErr instanceof Error ? uploadErr.message : 'File upload failed.');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSaveMediaToStore = (event: React.FormEvent) => {
    event.preventDefault();
    const finalUrl = uploadedUrl.trim();
    if (!finalUrl) {
      showNotification('Pehle photo/video file upload karein ya URL paste karein.');
      return;
    }
    const title = mediaTitle.trim() || (targetCollection === 'video' ? 'New Store Video' : 'Sacred AK Mala Photo');
    const parsedTags = mediaTagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const poster = thumbnailUrl.trim() || finalUrl;

    if (targetCollection === 'video') {
      addVideoItem({
        id: `vid-${Date.now()}`,
        title,
        duration: videoDuration.trim() || '0:30',
        image: mediaKind === 'image' ? poster : siteAssets.heroGaneshaImage,
        videoUrl: finalUrl,
        category: mediaCategory
      });
    } else {
      addGalleryItem({
        title,
        type: mediaKind,
        url: finalUrl,
        thumbnailUrl: mediaKind === 'image' ? finalUrl : poster,
        category: mediaCategory,
        tags: parsedTags.length ? parsedTags : ['ak mala', 'sacred'],
        location: 'India',
        videoDuration: mediaKind === 'video' ? videoDuration.trim() || '0:30' : undefined
      });
    }

    setMediaTitle('');
    setUploadedUrl('');
    setThumbnailUrl('');
  };

  const handleAddProductPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingProductPhoto(true);
    try {
      const url = await uploadFileToStorage(file);
      setNewProduct((prev) => ({ ...prev, image: url }));
      showNotification('Product photo upload ho gayi!');
    } catch (err) {
      showNotification(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploadingProductPhoto(false);
    }
  };

  const handleQuickProductPhotoReplace = async (
    product: Product,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const url = await uploadFileToStorage(file);
      updateProduct(product.id, { image: url });
      showNotification(`${product.name} ki photo update ho gayi!`);
    } catch (err) {
      showNotification(err instanceof Error ? err.message : 'Photo replace failed.');
    }
  };

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newProduct.name.trim();
    if (!cleanName || !newProduct.price) {
      showNotification('Product ka naam aur price zaroori hai.');
      return;
    }
    const imageUrl = newProduct.image.trim() || siteAssets.heroGaneshaImage || '/ganpati_bappa_3d.jpg';
    const price = Number(newProduct.price);
    const originalPrice = Math.max(price, Number(newProduct.originalPrice) || price);
    const stockQuantity = Math.max(0, Math.floor(Number(newProduct.stockQuantity) || 0));
    const discountPercent = originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0;

    const created: Product = {
      id: `mala-${Date.now()}`,
      name: cleanName,
      hindiName: cleanName,
      marathiName: cleanName,
      category: newProduct.category,
      price,
      originalPrice,
      discountPercent,
      rating: 4.9,
      reviewsCount: 1,
      image: imageUrl,
      galleryImages: [imageUrl],
      tags: ['New Arrival', 'Handcrafted'],
      flowers: ['Fresh Flowers', 'Gold Zari'],
      description: newProduct.description.trim() || 'Handcrafted divine garland with cold-chain delivery.',
      hindiDescription: newProduct.description.trim() || 'ताज़े फूलों से बनी पवित्र माला।',
      availableSizes: [
        { size: '12"', name: '12" Standard', extraPrice: 0 },
        { size: '22"', name: '22" Temple Idol', extraPrice: 200 },
        { size: '36"', name: '36" Grand Temple', extraPrice: 500 }
      ],
      freshnessHours: 72,
      inStock: stockQuantity > 0,
      stockQuantity,
      fragranceLevel: 'Strong Sacred',
      bestForDeity: newProduct.bestForDeity.trim() || 'Ganpati Bappa',
      sku: newProduct.sku.trim() || undefined,
      colors: newProduct.colorsText.split(',').map((v) => v.trim()).filter(Boolean),
      tags: newProduct.tagsText.split(',').map((v) => v.trim()).filter(Boolean),
      flowers: newProduct.flowersText.split(',').map((v) => v.trim()).filter(Boolean),
      availableSizes: buildSizePricing(newProduct.sizesText, newProduct.sizePricesText, price),
      hindiName: newProduct.hindiName.trim() || cleanName,
      marathiName: newProduct.marathiName.trim() || cleanName,
      hindiDescription: newProduct.hindiDescription.trim() || newProduct.description.trim(),
      freshnessHours: Math.max(1, Number(newProduct.freshnessHours) || 72),
      fragranceLevel: newProduct.fragranceLevel
    };

    addProduct(created);
    setNewProduct({
      name: '',
      category: 'rose',
      price: 499,
      originalPrice: 699,
      stockQuantity: 25,
      image: '',
      description: 'Handcrafted fresh sacred mala with royal zari finish.',
      bestForDeity: 'Ganpati Bappa & Temple',
      sku: '', colorsText: '', sizesText: '12",22",36"', sizePricesText: '', tagsText: 'New Arrival,Handcrafted',
      flowersText: 'Fresh Flowers,Gold Zari', hindiName: '', marathiName: '', hindiDescription: '',
      freshnessHours: 72, fragranceLevel: 'Divine Sacred'
    });
    setShowAddProductForm(false);
  };

  const handleSaveProductEdit = (id: string) => {
    if (!editProductDraft) return;
    const price = Number(editProductDraft.price);
    const originalPrice = Math.max(price, Number(editProductDraft.originalPrice) || price);
    const stockQuantity = Math.max(0, Math.floor(Number(editProductDraft.stockQuantity) || 0));
    const discountPercent = originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0;

    updateProduct(id, {
      name: editProductDraft.name.trim() || 'Sacred Mala',
      category: editProductDraft.category,
      price,
      originalPrice,
      discountPercent,
      stockQuantity,
      inStock: stockQuantity > 0,
      image: editProductDraft.image.trim() || '/ganpati_bappa_3d.jpg',
      description: editProductDraft.description.trim(),
      hindiDescription: editProductDraft.hindiDescription.trim(),
      bestForDeity: editProductDraft.bestForDeity.trim(),
      sku: editProductDraft.sku.trim() || undefined,
      colors: editProductDraft.colorsText.split(',').map((v) => v.trim()).filter(Boolean),
      availableSizes: buildSizePricing(editProductDraft.sizesText, editProductDraft.sizePricesText, price),
      tags: editProductDraft.tagsText.split(',').map((v) => v.trim()).filter(Boolean),
      flowers: editProductDraft.flowersText.split(',').map((v) => v.trim()).filter(Boolean),
      hindiName: editProductDraft.hindiName.trim() || editProductDraft.name.trim(),
      marathiName: editProductDraft.marathiName.trim() || editProductDraft.name.trim(),
      freshnessHours: Math.max(1, Number(editProductDraft.freshnessHours) || 72),
      fragranceLevel: editProductDraft.fragranceLevel
    });
    setEditingProductId(null);
    setEditProductDraft(null);
  };

  const handleHeroPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingHeroPhoto(true);
    try {
      const url = await uploadFileToStorage(file);
      setHeroImageDraft(url);
      updateSiteAssets({ heroGaneshaImage: url });
    } catch (err) {
      showNotification(err instanceof Error ? err.message : 'Hero photo upload failed.');
    } finally {
      setUploadingHeroPhoto(false);
    }
  };

  const handleSaveStoreSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSiteAssets({
      heroGaneshaImage: heroImageDraft.trim() || '/ganpati_bappa_3d.jpg',
      heroHeadline: heroHeadlineDraft.trim() || siteAssets.heroHeadline,
      heroHeadlineHighlight: heroHighlightDraft.trim() || siteAssets.heroHeadlineHighlight,
      offerEnabled: offerEnabledDraft,
      offerCode: offerCodeDraft.trim().toUpperCase() || 'FEST15',
      offerDiscountPercent: Math.max(0, Math.min(90, Number(offerDiscountDraft) || 0)),
      offerBannerText: offerBannerDraft.trim(),
      freeDeliveryThreshold: Math.max(0, Number(freeDeliveryDraft) || 999)
    });
  };

  const openOrderOnWhatsApp = (order: DashboardOrder, stage: 'confirm' | 'shipped' | 'delivered') => {
    const phone = formatWhatsAppPhone(order.phone);
    if (!phone) {
      showNotification('Customer ka valid phone number nahi mila.');
      return;
    }
    const text = encodeURIComponent(buildWhatsAppMessage(order, stage));
    window.open(`https://wa.me/${phone}?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const updateStatus = async (order: DashboardOrder, orderStatus: string) => {
    if (!activeToken) return;
    setUpdatingOrderId(order.id);
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeToken}`,
          'x-admin-code': activeToken
        },
        body: JSON.stringify({ orderStatus })
      });
      const result = (await response.json()) as { order?: DashboardOrder; message?: string; error?: string };
      if (!response.ok || !result.order) throw new Error(result.error || 'Order status could not be updated.');
      setData((current) =>
        current && {
          ...current,
          orders: current.orders.map((item) => (item.id === order.id ? result.order! : item))
        }
      );
      if (result.message) showNotification(result.message);
    } catch (statusError) {
      showNotification(statusError instanceof Error ? statusError.message : 'Order status could not be updated.');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const confirmDelivery = async (order: DashboardOrder) => {
    if (!activeToken) return;
    setUpdatingOrderId(order.id);
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}/deliver`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeToken}`,
          'x-admin-code': activeToken
        },
        body: JSON.stringify({ code: deliveryCodes[order.id] || '' })
      });
      const result = (await response.json()) as { order?: DashboardOrder; message?: string; error?: string };
      if (!response.ok || !result.order) throw new Error(result.error || 'Delivery could not be confirmed.');
      setData((current) =>
        current && {
          ...current,
          orders: current.orders.map((item) => (item.id === order.id ? result.order! : item))
        }
      );
      setDeliveryCodes((current) => ({ ...current, [order.id]: '' }));
      showNotification(result.message || 'Delivery confirmed.');
    } catch (deliveryError) {
      showNotification(deliveryError instanceof Error ? deliveryError.message : 'Delivery could not be confirmed.');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const exportOrders = () => {
    if (!data) return;
    const rows = [
      ['Order', 'Date', 'Customer', 'Phone', 'Email', 'Address', 'Items', 'Total', 'Payment', 'Status'],
      ...data.orders.map((order) => [
        order.order_number,
        order.created_at,
        order.customer_name,
        order.phone,
        order.email || '',
        `${order.shipping_address.line1}, ${order.shipping_address.city}, ${order.shipping_address.state} ${order.shipping_address.pincode}`,
        order.items.map((item) => `${item.productName} (${item.selectedSize}) x${item.quantity}`).join('; '),
        String(order.total),
        `${order.payment_method} / ${order.payment_status}`,
        order.order_status
      ])
    ];
    const csv = rows.map((row) => row.map((value) => escapeCsv(String(value))).join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = 'ak-mala-orders.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const navItems: Array<{ id: SellerTab; label: string; badge?: number; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'home', label: 'Home Overview', icon: Home },
    { id: 'orders', label: 'Orders', badge: data?.orders.length, icon: ShoppingBag },
    { id: 'reviews', label: 'Customer Reviews', badge: reviewQueue.length, icon: Star },
    { id: 'catalog', label: 'Catalog (Add/Remove)', badge: allProducts.length, icon: Package },
    { id: 'media', label: 'Photos & Videos', badge: galleryItems.length + videosList.length, icon: ImagePlus },
    { id: 'store', label: 'Hero Murti & Offers', icon: Store }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 sm:p-4 backdrop-blur-md">
      <div className="relative my-auto flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border-2 border-[#D4AF37]/50 bg-[#080d19] shadow-2xl">
        {/* Top Seller Hub Header */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#060a14] px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-600 via-pink-500 to-amber-400 text-white shadow-lg">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-cinzel text-sm sm:text-base font-black text-white">
                  AK MALA Seller Panel
                </h3>
                <span className="rounded-full bg-fuchsia-500/20 px-2 py-0.5 text-[10px] font-bold text-fuchsia-300 border border-fuchsia-500/30">
                  Supplier Hub
                </span>
              </div>
              <p className="text-[11px] text-gray-400">
                Catalog Add/Edit/Remove · Photos & Videos · Orders · Hero Murti
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isUnlocked && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setIsDashboardOpen(false);
                    setIsAdminOpen(true);
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#E5C158] px-3 py-1.5 text-xs font-extrabold text-black shadow hover:opacity-95 cursor-pointer"
                  title="Open full 8-tab Master CMS Studio"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>Master CMS Studio</span>
                </button>
                <button
                  type="button"
                  onClick={lockAdminPanel}
                  className="flex items-center gap-1 rounded-xl border border-white/15 px-2.5 py-1.5 text-xs text-gray-300 hover:bg-white/5 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Lock</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setIsDashboardOpen(false)}
              className="rounded-xl bg-white/5 p-1.5 text-gray-400 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        {!isUnlocked ? (
          <div className="m-auto w-full max-w-sm space-y-4 p-6">
            <KeyRound className="mx-auto h-10 w-10 text-amber-300" />
            <div className="text-center space-y-1">
              <h4 className="font-cinzel text-base font-bold text-white">Secure Owner Sign In</h4>
              <p className="text-xs text-gray-300">
                Owner email/password ke baad Authenticator App verification zaroori hai.
              </p>
            </div>
            <form onSubmit={unlockAdminPanel} className="space-y-3">
              {adminAuthStep === 'credentials' ? (
                <>
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(event) => setAdminEmail(event.target.value)}
                    placeholder="Owner email"
                    autoComplete="username"
                    className="w-full rounded-xl border border-white/20 bg-black/50 p-3 text-sm text-white focus:border-amber-400 focus:outline-none"
                  />
                  <input
                    type="password"
                    required
                    value={adminPassword}
                    onChange={(event) => setAdminPassword(event.target.value)}
                    placeholder="Owner password"
                    autoComplete="current-password"
                    className="w-full rounded-xl border border-white/20 bg-black/50 p-3 text-sm text-white focus:border-amber-400 focus:outline-none"
                  />
                </>
              ) : (
                <>
                  {adminAuthStep === 'enroll' && adminQrCode && (
                    <div className="space-y-2 rounded-xl border border-amber-400/30 bg-white p-3 text-center">
                      <p className="text-xs font-bold text-gray-900">Authenticator App mein QR scan karein</p>
                      <img src={adminQrCode} alt="Owner authenticator enrollment QR code" className="mx-auto h-44 w-44 object-contain" />
                      <p className="break-all text-[10px] text-gray-700">Manual setup key: {adminTotpSecret}</p>
                    </div>
                  )}
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    value={adminTotpCode}
                    onChange={(event) => setAdminTotpCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="6-digit authenticator code"
                    autoComplete="one-time-code"
                    className="w-full rounded-xl border border-white/20 bg-black/50 p-3 text-center text-lg tracking-[0.35em] text-white focus:border-amber-400 focus:outline-none"
                  />
                </>
              )}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-gradient-to-r from-fuchsia-600 to-amber-400 p-3 text-sm font-black text-white shadow-lg disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Please wait…' : adminAuthStep === 'credentials' ? 'Continue securely' : 'Verify authenticator'}
              </button>
              {adminAuthStep !== 'credentials' && (
                <button
                  type="button"
                  onClick={() => {
                    setAdminAuthStep('credentials');
                    setAdminFactorId('');
                    setAdminChallengeId('');
                    setAdminQrCode('');
                    setAdminTotpSecret('');
                    setAdminTotpCode('');
                    setError('Sign in again to restart owner verification.');
                  }}
                  className="w-full rounded-xl border border-white/15 p-2.5 text-xs text-gray-300 hover:bg-white/5"
                >
                  Start again
                </button>
              )}
            </form>
            {error && <p role="alert" className="text-center text-xs text-red-300">{error}</p>}
          </div>
        ) : (
          <div className="flex flex-1 flex-col md:flex-row overflow-hidden">
            {/* Meesho-style Left Sidebar (Desktop) / Horizontal Nav (Mobile) */}
            <aside className="flex md:w-60 shrink-0 md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto border-b md:border-b-0 md:border-r border-white/10 bg-[#050811] p-2.5 sm:p-3">
              {navItems.map(({ id, label, badge, icon: Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`flex shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-fuchsia-600/25 via-pink-500/15 to-amber-500/15 border border-fuchsia-400/50 text-white shadow'
                        : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className={`h-4 w-4 ${active ? 'text-fuchsia-300' : 'text-gray-400'}`} />
                      <span>{label}</span>
                    </span>
                    {typeof badge === 'number' && (
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${active ? 'bg-fuchsia-500 text-white' : 'bg-white/10 text-gray-300'}`}>
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}

              <div className="mt-auto hidden md:block rounded-2xl border border-amber-500/25 bg-amber-500/5 p-3 space-y-2">
                <p className="text-[11px] font-bold text-amber-300">Purana Full Admin Studio?</p>
                <p className="text-[10px] text-gray-400 leading-relaxed">
                  1,000+ Gallery seed, Review Moderation aur Plugins ke liye Master CMS kholein.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIsDashboardOpen(false);
                    setIsAdminOpen(true);
                  }}
                  className="w-full rounded-xl bg-amber-400 py-2 text-[11px] font-black text-black hover:opacity-90 cursor-pointer"
                >
                  Open Master CMS →
                </button>
              </div>
            </aside>

            {/* Main Workspace */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
              {/* TAB 1: HOME OVERVIEW */}
              {activeTab === 'home' && (
                <>
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                    {[
                      { title: 'Total Orders', value: metrics.totalOrders, icon: ShoppingBag, accent: 'text-fuchsia-300' },
                      { title: 'Paid Revenue', value: `₹${metrics.revenue.toLocaleString('en-IN')}`, icon: Activity, accent: 'text-emerald-300' },
                      { title: 'Live Products', value: allProducts.length, icon: Package, accent: 'text-amber-300' },
                      { title: 'Photos & Videos', value: galleryItems.length + videosList.length, icon: ImagePlus, accent: 'text-pink-300' },
                      { title: 'Store Visitors', value: metrics.visitors, icon: Users, accent: 'text-sky-300' }
                    ].map(({ title, value, icon: Icon, accent }) => (
                      <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
                        <Icon className={`mb-2 h-4 w-4 ${accent}`} />
                        <p className="text-[11px] text-gray-400">{title}</p>
                        <p className="mt-1 text-lg font-black text-white">{value}</p>
                      </div>
                    ))}
                  </div>

                  {/* Meesho-style Quick Action Cards */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('catalog');
                        setShowAddProductForm(true);
                      }}
                      className="flex flex-col items-start gap-2 rounded-2xl border border-fuchsia-500/35 bg-fuchsia-500/10 p-4 text-left hover:bg-fuchsia-500/15 transition-all cursor-pointer"
                    >
                      <Plus className="h-5 w-5 text-fuchsia-300" />
                      <span className="text-xs font-extrabold text-white">Add New Product</span>
                      <span className="text-[11px] text-gray-300">Mala photo, price aur stock add karein</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('media')}
                      className="flex flex-col items-start gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-left hover:bg-amber-500/15 transition-all cursor-pointer"
                    >
                      <ImagePlus className="h-5 w-5 text-amber-300" />
                      <span className="text-xs font-extrabold text-white">Add / Remove Photos</span>
                      <span className="text-[11px] text-gray-300">Gallery photos upload aur delete karein</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('store')}
                      className="flex flex-col items-start gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-left hover:bg-emerald-500/15 transition-all cursor-pointer"
                    >
                      <Sparkles className="h-5 w-5 text-emerald-300" />
                      <span className="text-xs font-extrabold text-white">3D Hero Ganpati & Offers</span>
                      <span className="text-[11px] text-gray-300">Main Ganpati photo & coupon badlein</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsDashboardOpen(false);
                        setIsAdminOpen(true);
                      }}
                      className="flex flex-col items-start gap-2 rounded-2xl border border-[#D4AF37]/50 bg-gradient-to-br from-amber-500/20 to-black p-4 text-left hover:border-amber-300 transition-all cursor-pointer"
                    >
                      <Settings className="h-5 w-5 text-[#E5C158]" />
                      <span className="text-xs font-extrabold text-white">Full Master CMS Studio</span>
                      <span className="text-[11px] text-gray-300">Purana 8-tab complete admin panel kholein</span>
                    </button>
                  </div>

                  {/* Top Product Activity */}
                  <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                        Top Viewed & Wishlisted Products
                      </h4>
                      <button
                        type="button"
                        onClick={() => setActiveTab('orders')}
                        className="text-xs font-semibold text-fuchsia-300 hover:underline cursor-pointer"
                      >
                        View All Orders →
                      </button>
                    </div>
                    {metrics.productActivity.length > 0 ? (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {metrics.productActivity.slice(0, 6).map((item) => (
                          <div key={item.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs">
                            <span className="truncate font-semibold text-white">{item.name}</span>
                            <span className="shrink-0 text-amber-200">{item.views} views · {item.netWishlist} ♥</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-gray-500">Abhi customer activity data load ya record nahi hua hai.</p>
                    )}
                  </div>
                </>
              )}

              {/* TAB 2: ORDERS & WHATSAPP */}
              {activeTab === 'orders' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {(['all', ...orderStatuses] as const).map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => setOrderStatusFilter(status)}
                          className={`rounded-full px-3 py-1 text-xs font-bold capitalize cursor-pointer ${
                            orderStatusFilter === status
                              ? 'bg-fuchsia-500 text-white'
                              : 'border border-white/15 bg-white/5 text-gray-300 hover:text-white'
                          }`}
                        >
                          {status.replaceAll('_', ' ')}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-gray-400" />
                        <input
                          type="text"
                          value={orderSearch}
                          onChange={(e) => setOrderSearch(e.target.value)}
                          placeholder="Search order, name, phone..."
                          className="rounded-xl border border-white/15 bg-black/50 pl-8 pr-3 py-1.5 text-xs text-white"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={exportOrders}
                        className="flex items-center gap-1 rounded-xl border border-white/15 px-3 py-1.5 text-xs text-amber-200 hover:bg-white/5 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" /> CSV
                      </button>
                    </div>
                  </div>

                  {loading ? (
                    <div className="p-8 text-center text-sm text-amber-200">Loading orders…</div>
                  ) : error ? (
                    <div className="p-8 text-center text-sm text-red-300">{error}</div>
                  ) : (
                    <div className="space-y-3">
                      {filteredOrders.map((order) => (
                        <article key={order.id} className="rounded-2xl border border-white/10 bg-black/35 p-4 text-xs">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="font-bold text-white text-sm">
                                #{order.order_number} · {order.customer_name}
                              </p>
                              <p className="mt-1 text-gray-300">
                                {order.phone}
                                {order.email ? ` · ${order.email}` : ''}
                              </p>
                              <p className="mt-1 text-gray-400">
                                {order.shipping_address.line1}, {order.shipping_address.city}, {order.shipping_address.state} -{' '}
                                {order.shipping_address.pincode}
                              </p>
                              <p className="mt-2 text-gray-200">
                                {order.items.map((item) => `${item.productName} (${item.selectedSize}) × ${item.quantity}`).join(' · ')}
                              </p>
                              <p className="mt-1 font-bold text-amber-300">
                                ₹{order.total.toLocaleString('en-IN')} · {order.payment_method.toUpperCase()} /{' '}
                                {order.payment_status.toUpperCase()}
                              </p>

                              <div className="mt-3 flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => openOrderOnWhatsApp(order, 'confirm')}
                                  className="flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/30 cursor-pointer"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openOrderOnWhatsApp(order, 'shipped')}
                                  className="flex items-center gap-1 rounded-lg bg-blue-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-blue-300 hover:bg-blue-500/30 cursor-pointer"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Shipped
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openOrderOnWhatsApp(order, 'delivered')}
                                  className="flex items-center gap-1 rounded-lg bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/30 cursor-pointer"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Delivered
                                </button>
                              </div>
                            </div>

                            <div className="flex flex-col items-end gap-2">
                              <div className="flex items-center gap-2">
                                <select
                                  aria-label={`Status for ${order.order_number}`}
                                  value={order.order_status}
                                  disabled={updatingOrderId === order.id}
                                  onChange={(event) => void updateStatus(order, event.target.value)}
                                  className="rounded-lg border border-white/20 bg-[#101827] p-2 text-xs text-white disabled:opacity-50"
                                >
                                  {orderStatuses
                                    .filter((status) => status !== 'delivered' || order.order_status === 'delivered')
                                    .map((status) => (
                                      <option key={status} value={status}>
                                        {status.replaceAll('_', ' ')}
                                      </option>
                                    ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => setPrintingOrder(order)}
                                  className="flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-2 font-bold text-black cursor-pointer"
                                >
                                  <Printer className="h-3.5 w-3.5" /> Slip
                                </button>
                              </div>
                              {order.order_status === 'out_for_delivery' && (
                                <div className="w-full max-w-xs space-y-2 rounded-lg border border-amber-500/20 bg-amber-500/5 p-2">
                                  <p className="text-[10px] text-amber-200">
                                    Enter 6-digit delivery OTP:
                                  </p>
                                  <div className="flex gap-2">
                                    <input
                                      inputMode="numeric"
                                      autoComplete="one-time-code"
                                      maxLength={6}
                                      aria-label={`Delivery OTP for ${order.order_number}`}
                                      value={deliveryCodes[order.id] || ''}
                                      onChange={(event) =>
                                        setDeliveryCodes((current) => ({
                                          ...current,
                                          [order.id]: event.target.value.replace(/\D/g, '').slice(0, 6)
                                        }))
                                      }
                                      className="min-w-0 flex-1 rounded-md border border-white/15 bg-[#101827] px-2 py-1.5 text-xs tracking-[0.3em] text-white"
                                      placeholder="6-digit OTP"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => void confirmDelivery(order)}
                                      disabled={updatingOrderId === order.id || (deliveryCodes[order.id] || '').length !== 6}
                                      className="rounded-md bg-emerald-500 px-2.5 py-1.5 text-[10px] font-bold text-black disabled:opacity-40 cursor-pointer"
                                    >
                                      Verify
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </article>
                      ))}
                      {!filteredOrders.length && (
                        <p className="py-8 text-center text-xs text-gray-500">Koi order nahi mila.</p>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* TAB 3: MEESHO-STYLE CATALOG (ADD / PHOTO UPLOAD / EDIT / REMOVE) */}
              {activeTab === 'reviews' && (
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-white">Customer Review Moderation</h4>
                      <p className="mt-1 text-xs text-gray-400">Only verified order reviews appear here. Approve to publish or reject if it violates store review rules.</p>
                    </div>
                    <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-bold text-amber-200">{reviewQueue.length} awaiting review</span>
                  </div>
                  {reviewQueueLoading ? <p className="text-sm text-gray-400">Loading customer reviews…</p> : reviewQueue.length === 0 ? (
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center text-sm text-gray-400">No pending customer reviews.</div>
                  ) : reviewQueue.map((review) => (
                    <article key={review.id} className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-white">{review.title}</p>
                          <p className="mt-1 text-xs text-gray-400">{review.author}{review.city ? ' · ' + review.city : ''} · Product: {allProducts.find((product) => product.id === review.productId)?.name || review.productId}</p>
                        </div>
                        <span className="text-xs text-emerald-300">Verified purchase</span>
                      </div>
                      <div className="flex items-center gap-1 text-amber-300">
                        {[1,2,3,4,5].map((star) => <Star key={star} className={`h-4 w-4 ${star <= review.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-600'}`} />)}
                        <span className="ml-1 text-xs text-gray-400">{review.rating}/5</span>
                      </div>
                      <p className="whitespace-pre-wrap text-sm text-gray-200">{review.comment}</p>
                      {(review.photoUrls?.length ? review.photoUrls : review.photoUrl ? [review.photoUrl] : []).map((photoUrl) => <img key={photoUrl} src={photoUrl} alt="Customer review" className="mr-2 inline-block h-24 w-24 rounded-xl border border-white/10 object-cover" />)}
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => void moderateReview(review.id, 'approved')} className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-white"><Check className="h-4 w-4" /> Approve & publish</button>
                        <button type="button" onClick={() => void moderateReview(review.id, 'rejected')} className="inline-flex items-center gap-2 rounded-xl border border-red-400/30 px-4 py-2 text-xs font-bold text-red-300"><X className="h-4 w-4" /> Reject</button>
                      </div>
                    </article>
                  ))}
                </section>
              )}

              {activeTab === 'catalog' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-bold text-white">Product Catalog ({allProducts.length})</h4>
                      <p className="text-[11px] text-gray-400">
                        Nayi Mala add karein, photo upload/change karein, price/stock edit karein ya remove karein.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddProductForm((v) => !v)}
                      className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-pink-500 px-4 py-2 text-xs font-extrabold text-white shadow cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{showAddProductForm ? 'Close Form' : 'Add Single Product'}</span>
                    </button>
                  </div>

                  {showAddProductForm && (
                    <form
                      onSubmit={handleCreateProduct}
                      className="rounded-2xl border-2 border-fuchsia-500/40 bg-fuchsia-950/15 p-4 sm:p-5 space-y-4"
                    >
                      <h5 className="text-xs font-bold uppercase tracking-wider text-fuchsia-300">
                        Upload New Mala / Product
                      </h5>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <input
                          type="text"
                          required
                          value={newProduct.name}
                          onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                          placeholder="Product Name (e.g. Royal Red Rose Mala)"
                          className="rounded-xl border border-white/15 bg-black/60 p-2.5 text-xs text-white"
                        />
                        <select
                          value={newProduct.category}
                          onChange={(e) =>
                            setNewProduct({ ...newProduct, category: e.target.value as Product['category'] })
                          }
                          className="rounded-xl border border-white/15 bg-[#101827] p-2.5 text-xs text-white"
                        >
                          {productCategories.map((cat) => (
                            <option key={cat} value={cat}>
                              Category: {cat.toUpperCase()}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          required
                          min={1}
                          value={newProduct.price}
                          onChange={(e) => setNewProduct({ ...newProduct, price: Number(e.target.value) })}
                          placeholder="Selling Price (₹)"
                          className="rounded-xl border border-white/15 bg-black/60 p-2.5 text-xs text-white"
                        />
                        <input
                          type="number"
                          min={1}
                          value={newProduct.originalPrice}
                          onChange={(e) => setNewProduct({ ...newProduct, originalPrice: Number(e.target.value) })}
                          placeholder="MRP / Original Price (₹)"
                          className="rounded-xl border border-white/15 bg-black/60 p-2.5 text-xs text-white"
                        />
                        <input
                          type="number"
                          min={0}
                          value={newProduct.stockQuantity}
                          onChange={(e) => setNewProduct({ ...newProduct, stockQuantity: Number(e.target.value) })}
                          placeholder="Stock Quantity"
                          className="rounded-xl border border-white/15 bg-black/60 p-2.5 text-xs text-white"
                        />
                        <input
                          type="text"
                          value={newProduct.bestForDeity}
                          onChange={(e) => setNewProduct({ ...newProduct, bestForDeity: e.target.value })}
                          placeholder="Best For Deity (e.g. Ganpati Bappa)"
                          className="rounded-xl border border-white/15 bg-black/60 p-2.5 text-xs text-white"
                        />
                        <input value={newProduct.sku} onChange={(e) => setNewProduct({ ...newProduct, sku: e.target.value })} placeholder="SKU / Product Code" className="rounded-xl border border-white/15 bg-black/60 p-2.5 text-xs text-white" />
                        <input value={newProduct.colorsText} onChange={(e) => setNewProduct({ ...newProduct, colorsText: e.target.value })} placeholder="Colours (comma separated)" className="rounded-xl border border-white/15 bg-black/60 p-2.5 text-xs text-white" />
                        <input value={newProduct.sizesText} onChange={(e) => setNewProduct({ ...newProduct, sizesText: e.target.value })} placeholder={'Sizes e.g. 4",6",8"'} className="rounded-xl border border-white/15 bg-black/60 p-2.5 text-xs text-white" />
                        <input value={newProduct.sizePricesText} onChange={(e) => setNewProduct({ ...newProduct, sizePricesText: e.target.value })} placeholder={'Size-wise prices e.g. 12:199,22:299,36:499'} className="rounded-xl border border-amber-400/40 bg-black/60 p-2.5 text-xs text-white sm:col-span-2" />
                        <input value={newProduct.tagsText} onChange={(e) => setNewProduct({ ...newProduct, tagsText: e.target.value })} placeholder="Search tags (comma separated)" className="rounded-xl border border-white/15 bg-black/60 p-2.5 text-xs text-white" />
                        <input value={newProduct.flowersText} onChange={(e) => setNewProduct({ ...newProduct, flowersText: e.target.value })} placeholder="Materials / Flowers" className="rounded-xl border border-white/15 bg-black/60 p-2.5 text-xs text-white" />
                        <input value={newProduct.hindiName} onChange={(e) => setNewProduct({ ...newProduct, hindiName: e.target.value })} placeholder="Hindi Product Name" className="rounded-xl border border-white/15 bg-black/60 p-2.5 text-xs text-white" />
                        <input value={newProduct.marathiName} onChange={(e) => setNewProduct({ ...newProduct, marathiName: e.target.value })} placeholder="Marathi Product Name" className="rounded-xl border border-white/15 bg-black/60 p-2.5 text-xs text-white" />
                        <input type="number" min={1} value={newProduct.freshnessHours} onChange={(e) => setNewProduct({ ...newProduct, freshnessHours: Number(e.target.value) })} placeholder="Freshness (hours)" className="rounded-xl border border-white/15 bg-black/60 p-2.5 text-xs text-white" />
                        <select value={newProduct.fragranceLevel} onChange={(e) => setNewProduct({ ...newProduct, fragranceLevel: e.target.value as Product['fragranceLevel'] })} className="rounded-xl border border-white/15 bg-[#101827] p-2.5 text-xs text-white"><option value="Subtle">Subtle fragrance</option><option value="High">High fragrance</option><option value="Divine Sacred">Divine Sacred</option></select>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <label className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-white/15 cursor-pointer">
                          <Upload className="h-3.5 w-3.5" />
                          <span>{uploadingProductPhoto ? 'Uploading…' : 'Upload Photo from Device'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            onChange={(e) => void handleAddProductPhotoUpload(e)}
                            className="hidden"
                          />
                        </label>
                        <input
                          type="text"
                          value={newProduct.image}
                          onChange={(e) => setNewProduct({ ...newProduct, image: e.target.value })}
                          placeholder="Ya Product Image URL paste karein..."
                          className="min-w-[220px] flex-1 rounded-xl border border-white/15 bg-black/60 p-2.5 text-xs text-white"
                        />
                        {newProduct.image && (
                          <img
                            src={newProduct.image}
                            alt="Preview"
                            className="h-11 w-11 rounded-lg object-cover border border-amber-400/50"
                          />
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <textarea rows={3} value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} placeholder="Full product description..." className="w-full rounded-xl border border-white/15 bg-black/60 p-2.5 text-xs text-white" />
                        <textarea rows={3} value={newProduct.hindiDescription} onChange={(e) => setNewProduct({ ...newProduct, hindiDescription: e.target.value })} placeholder="Hindi product description..." className="w-full rounded-xl border border-white/15 bg-black/60 p-2.5 text-xs text-white" />
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAddProductForm(false)}
                          className="rounded-xl border border-white/15 px-4 py-2 text-xs text-gray-300 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2 text-xs font-black text-black cursor-pointer"
                        >
                          <Save className="h-3.5 w-3.5" />
                          <span>Save Product to Store</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Search & Category Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-gray-400" />
                      <input
                        type="text"
                        value={catalogSearch}
                        onChange={(e) => setCatalogSearch(e.target.value)}
                        placeholder="Search products by name or category..."
                        className="w-full rounded-xl border border-white/15 bg-black/50 pl-8 pr-3 py-2 text-xs text-white"
                      />
                    </div>
                    <select
                      value={catalogCategoryFilter}
                      onChange={(e) => setCatalogCategoryFilter(e.target.value)}
                      className="rounded-xl border border-white/15 bg-[#101827] px-3 py-2 text-xs text-white"
                    >
                      <option value="all">All Categories</option>
                      {productCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Visual Meesho-style Catalog Cards */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {filteredProducts.map((product) => {
                      const isEditing = editingProductId === product.id && editProductDraft;
                      return (
                        <div
                          key={product.id}
                          className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 flex flex-col gap-3"
                        >
                          <div className="flex items-start gap-3">
                            <img
                              src={product.image}
                              alt={product.name}
                              className="h-20 w-20 shrink-0 rounded-xl object-cover border border-white/15 bg-black/40"
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-start justify-between gap-2">
                                <h5 className="truncate text-xs font-bold text-white">{product.name}</h5>
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    product.inStock
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'bg-red-500/20 text-red-300'
                                  }`}
                                >
                                  {product.inStock ? 'In Stock' : 'Out of Stock'}
                                </span>
                              </div>
                              <p className="text-[11px] text-gray-400 uppercase">{product.category}</p>
                              <div className="flex items-center gap-2 text-xs">
                                <span className="font-black text-amber-300">₹{product.price}</span>
                                <span className="text-gray-500 line-through">₹{product.originalPrice}</span>
                                <span className="text-gray-400">· Qty: {product.stockQuantity ?? 20}</span>
                              </div>
                            </div>
                          </div>

                          {isEditing && (
                            <div className="grid grid-cols-2 gap-2 rounded-xl border border-amber-500/30 bg-black/40 p-2.5 text-xs">
                              <input
                                type="text"
                                value={editProductDraft.name}
                                onChange={(e) =>
                                  setEditProductDraft({ ...editProductDraft, name: e.target.value })
                                }
                                placeholder="Name"
                                className="col-span-2 rounded-lg border border-white/15 bg-black/60 p-2 text-white"
                              />
                              <input
                                type="number"
                                value={editProductDraft.price}
                                onChange={(e) =>
                                  setEditProductDraft({ ...editProductDraft, price: Number(e.target.value) })
                                }
                                placeholder="Price"
                                className="rounded-lg border border-white/15 bg-black/60 p-2 text-white"
                              />
                              <input
                                type="number"
                                value={editProductDraft.stockQuantity}
                                onChange={(e) =>
                                  setEditProductDraft({
                                    ...editProductDraft,
                                    stockQuantity: Number(e.target.value)
                                  })
                                }
                                placeholder="Stock"
                                className="rounded-lg border border-white/15 bg-black/60 p-2 text-white"
                              />
                              <input
                                type="text"
                                value={editProductDraft.image}
                                onChange={(e) =>
                                  setEditProductDraft({ ...editProductDraft, image: e.target.value })
                                }
                                placeholder="Image URL"
                                className="col-span-2 rounded-lg border border-white/15 bg-black/60 p-2 text-white"
                              />
                              <input value={editProductDraft.sku} onChange={(e) => setEditProductDraft({ ...editProductDraft, sku: e.target.value })} placeholder="SKU" className="rounded-lg border border-white/15 bg-black/60 p-2 text-white" />
                              <input value={editProductDraft.colorsText} onChange={(e) => setEditProductDraft({ ...editProductDraft, colorsText: e.target.value })} placeholder="Colours, comma separated" className="rounded-lg border border-white/15 bg-black/60 p-2 text-white" />
                              <input value={editProductDraft.sizesText} onChange={(e) => setEditProductDraft({ ...editProductDraft, sizesText: e.target.value })} placeholder="Sizes e.g. 4,6,8 inch" className="col-span-2 rounded-lg border border-white/15 bg-black/60 p-2 text-white" />
                              <input value={editProductDraft.sizePricesText} onChange={(e) => setEditProductDraft({ ...editProductDraft, sizePricesText: e.target.value })} placeholder="Size-wise prices e.g. 12:199,22:299,36:499" className="col-span-2 rounded-lg border border-amber-400/40 bg-black/60 p-2 text-white" />
                              <input value={editProductDraft.tagsText} onChange={(e) => setEditProductDraft({ ...editProductDraft, tagsText: e.target.value })} placeholder="Tags" className="col-span-2 rounded-lg border border-white/15 bg-black/60 p-2 text-white" />
                              <input value={editProductDraft.flowersText} onChange={(e) => setEditProductDraft({ ...editProductDraft, flowersText: e.target.value })} placeholder="Materials / Flowers" className="col-span-2 rounded-lg border border-white/15 bg-black/60 p-2 text-white" />
                              <input value={editProductDraft.bestForDeity} onChange={(e) => setEditProductDraft({ ...editProductDraft, bestForDeity: e.target.value })} placeholder="Best for deity" className="col-span-2 rounded-lg border border-white/15 bg-black/60 p-2 text-white" />
                              <textarea value={editProductDraft.description} onChange={(e) => setEditProductDraft({ ...editProductDraft, description: e.target.value })} placeholder="Description" className="col-span-2 rounded-lg border border-white/15 bg-black/60 p-2 text-white" />
                              <textarea value={editProductDraft.hindiDescription} onChange={(e) => setEditProductDraft({ ...editProductDraft, hindiDescription: e.target.value })} placeholder="Hindi description" className="col-span-2 rounded-lg border border-white/15 bg-black/60 p-2 text-white" />
                              <input value={editProductDraft.hindiName} onChange={(e) => setEditProductDraft({ ...editProductDraft, hindiName: e.target.value })} placeholder="Hindi name" className="rounded-lg border border-white/15 bg-black/60 p-2 text-white" />
                              <input value={editProductDraft.marathiName} onChange={(e) => setEditProductDraft({ ...editProductDraft, marathiName: e.target.value })} placeholder="Marathi name" className="rounded-lg border border-white/15 bg-black/60 p-2 text-white" />
                              <input type="number" min={1} value={editProductDraft.freshnessHours} onChange={(e) => setEditProductDraft({ ...editProductDraft, freshnessHours: Number(e.target.value) })} placeholder="Freshness hours" className="rounded-lg border border-white/15 bg-black/60 p-2 text-white" />
                              <select value={editProductDraft.fragranceLevel} onChange={(e) => setEditProductDraft({ ...editProductDraft, fragranceLevel: e.target.value as Product['fragranceLevel'] })} className="rounded-lg border border-white/15 bg-[#101827] p-2 text-white"><option value="Subtle">Subtle</option><option value="High">High</option><option value="Divine Sacred">Divine Sacred</option></select>
                              <div className="col-span-2 flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingProductId(null);
                                    setEditProductDraft(null);
                                  }}
                                  className="rounded-lg border border-white/15 px-3 py-1 text-gray-300 cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveProductEdit(product.id)}
                                  className="flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1 font-bold text-black cursor-pointer"
                                >
                                  <Check className="h-3.5 w-3.5" /> Save
                                </button>
                              </div>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-2.5 text-[11px]">
                            <label className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 font-semibold text-amber-200 hover:bg-white/15 cursor-pointer">
                              <Camera className="h-3.5 w-3.5" />
                              <span>Change Photo</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif"
                                onChange={(e) => void handleQuickProductPhotoReplace(product, e)}
                                className="hidden"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProductId(product.id);
                                setEditProductDraft({
                                  name: product.name,
                                  category: product.category,
                                  price: product.price,
                                  originalPrice: product.originalPrice,
                                  stockQuantity: product.stockQuantity ?? 20,
                                  image: product.image,
                                  description: product.description,
                                  hindiDescription: product.hindiDescription,
                                  bestForDeity: product.bestForDeity,
                                  sku: product.sku || '',
                                  colorsText: (product.colors || []).join(', '),
                                  sizesText: product.availableSizes.map((size) => size.size).join(','),
                                  sizePricesText: product.availableSizes.map((size) => `${size.size.replace(/[^0-9.]/g, '')}:${product.price + size.extraPrice}`).join(','),
                                  tagsText: product.tags.join(', '),
                                  flowersText: product.flowers.join(', '),
                                  hindiName: product.hindiName,
                                  marathiName: product.marathiName,
                                  freshnessHours: product.freshnessHours,
                                  fragranceLevel: product.fragranceLevel
                                });
                              }}
                              className="flex items-center gap-1 rounded-lg bg-blue-500/20 px-2.5 py-1.5 font-semibold text-blue-300 hover:bg-blue-500/30 cursor-pointer"
                            >
                              <Edit2 className="h-3.5 w-3.5" /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`"${product.name}" ko store se remove karein?`)) {
                                  deleteProduct(product.id);
                                }
                              }}
                              className="ml-auto flex items-center gap-1 rounded-lg bg-red-500/20 px-2.5 py-1.5 font-semibold text-red-300 hover:bg-red-500/30 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Remove
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {/* TAB 4: PHOTOS & VIDEOS (ADD & REMOVE) */}
              {activeTab === 'media' && (
                <>
                  <form
                    onSubmit={handleSaveMediaToStore}
                    className="space-y-4 rounded-2xl border border-amber-500/30 bg-white/[0.03] p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                          Add Photo / Video to Website
                        </h4>
                        <p className="text-[11px] text-gray-400">
                          Gallery mein photo/video add karein ya neeche grid se purani photos remove karein.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setTargetCollection('gallery');
                            setMediaKind('image');
                          }}
                          className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            targetCollection === 'gallery' && mediaKind === 'image'
                              ? 'bg-amber-400 text-black'
                              : 'bg-white/5 text-gray-300'
                          }`}
                        >
                          <ImagePlus className="h-3.5 w-3.5" /> Gallery Photo
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTargetCollection('gallery');
                            setMediaKind('video');
                          }}
                          className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            targetCollection === 'gallery' && mediaKind === 'video'
                              ? 'bg-amber-400 text-black'
                              : 'bg-white/5 text-gray-300'
                          }`}
                        >
                          <Film className="h-3.5 w-3.5" /> Gallery Video
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTargetCollection('video');
                            setMediaKind('video');
                          }}
                          className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            targetCollection === 'video' ? 'bg-amber-400 text-black' : 'bg-white/5 text-gray-300'
                          }`}
                        >
                          <Film className="h-3.5 w-3.5" /> Store Video
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        value={mediaTitle}
                        onChange={(e) => setMediaTitle(e.target.value)}
                        placeholder="Title (e.g. Ganpati Temple Darshan)"
                        className="rounded-xl border border-white/15 bg-black/50 p-2.5 text-xs text-white"
                      />
                      <select
                        value={mediaCategory}
                        onChange={(e) => setMediaCategory(e.target.value as MediaItem['category'])}
                        className="rounded-xl border border-white/15 bg-[#101827] p-2.5 text-xs text-white"
                      >
                        {galleryCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat.replaceAll('_', ' ')}
                          </option>
                        ))}
                      </select>
                      <label className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{uploadingMedia ? 'Uploading…' : 'Upload Photo / Video'}</span>
                        <input
                          type="file"
                          accept={
                            mediaKind === 'video'
                              ? 'video/mp4,video/webm,video/quicktime'
                              : 'image/jpeg,image/png,image/webp,image/gif'
                          }
                          onChange={(e) => void handleMediaFileSelected(e)}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        value={uploadedUrl}
                        onChange={(e) => setUploadedUrl(e.target.value)}
                        placeholder="Uploaded URL (ya direct image/video URL paste karein)"
                        className="rounded-xl border border-white/15 bg-black/50 p-2.5 text-xs text-white"
                      />
                      {targetCollection === 'video' || mediaKind === 'video' ? (
                        <input
                          type="text"
                          value={videoDuration}
                          onChange={(e) => setVideoDuration(e.target.value)}
                          placeholder="Duration (e.g. 0:45)"
                          className="rounded-xl border border-white/15 bg-black/50 p-2.5 text-xs text-white"
                        />
                      ) : (
                        <input
                          type="text"
                          value={mediaTagsText}
                          onChange={(e) => setMediaTagsText(e.target.value)}
                          placeholder="Tags (comma separated)"
                          className="rounded-xl border border-white/15 bg-black/50 p-2.5 text-xs text-white"
                        />
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={uploadingMedia}
                      className="flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-black text-black hover:opacity-95 disabled:opacity-50 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Add & Save to Website</span>
                    </button>
                  </form>

                  {/* Filter & Search Existing Photos/Videos */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: 'all', label: 'All Media' },
                        { id: 'photos', label: 'Photos' },
                        { id: 'gallery_videos', label: 'Gallery Videos' },
                        { id: 'store_videos', label: 'Store Videos' }
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setMediaFilter(tab.id as typeof mediaFilter)}
                          className={`rounded-full px-3 py-1 text-xs font-bold cursor-pointer ${
                            mediaFilter === tab.id
                              ? 'bg-amber-400 text-black'
                              : 'border border-white/15 bg-white/5 text-gray-300'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-gray-400" />
                      <input
                        type="text"
                        value={mediaSearch}
                        onChange={(e) => setMediaSearch(e.target.value)}
                        placeholder="Search photo/video..."
                        className="rounded-xl border border-white/15 bg-black/50 pl-8 pr-3 py-1.5 text-xs text-white"
                      />
                    </div>
                  </div>

                  {/* Visual Grid with Remove & Set-Hero buttons */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredMedia.slice(0, 60).map((item) => (
                      <div
                        key={`${item.source}-${item.id}`}
                        className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] flex flex-col"
                      >
                        <div className="relative h-36 w-full bg-black/50">
                          <img
                            src={item.thumbnailUrl}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute top-2 left-2 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300 border border-white/15">
                            {item.source === 'video' ? 'Store Video' : item.kind}
                          </span>
                        </div>
                        <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                          <div>
                            <p className="truncate text-xs font-bold text-white">{item.title}</p>
                            <p className="text-[10px] text-gray-400">{item.category.replaceAll('_', ' ')}</p>
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            {item.kind === 'image' && (
                              <button
                                type="button"
                                onClick={() => {
                                  updateSiteAssets({ heroGaneshaImage: item.url });
                                  showNotification('Hero 3D Ganpati photo updated!');
                                }}
                                className="flex-1 rounded-lg bg-amber-500/20 px-2 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30 cursor-pointer"
                              >
                                🕉️ Set Hero
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`"${item.title}" ko delete karein?`)) {
                                  if (item.source === 'video') {
                                    deleteVideoItem(item.id);
                                  } else {
                                    deleteGalleryItem(item.id);
                                  }
                                }
                              }}
                              className="flex items-center gap-1 rounded-lg bg-red-500/20 px-2.5 py-1.5 text-[11px] font-bold text-red-300 hover:bg-red-500/30 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* TAB 5: HERO MURTI, OFFERS & MASTER CMS */}
              {activeTab === 'store' && (
                <form onSubmit={handleSaveStoreSettings} className="space-y-5">
                  <div className="rounded-2xl border border-[#D4AF37]/40 bg-white/[0.03] p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                        3D Hero Ganpati Photo & Headline
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          setHeroImageDraft('/ganpati_bappa_3d.jpg');
                          updateSiteAssets({ heroGaneshaImage: '/ganpati_bappa_3d.jpg' });
                        }}
                        className="flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-gray-300 hover:text-white cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" /> Default Ganpati Photo
                      </button>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-4 items-center">
                      <img
                        src={heroImageDraft || '/ganpati_bappa_3d.jpg'}
                        alt="Hero Ganpati"
                        className="h-32 w-32 rounded-2xl object-cover border-2 border-[#D4AF37]/50"
                      />
                      <div className="flex-1 w-full space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-black text-black cursor-pointer">
                            <Upload className="h-3.5 w-3.5" />
                            <span>{uploadingHeroPhoto ? 'Uploading…' : 'Upload New Ganpati Photo'}</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/gif"
                              onChange={(e) => void handleHeroPhotoUpload(e)}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setActiveTab('media')}
                            className="flex items-center gap-1 rounded-xl border border-white/15 px-3 py-2 text-xs text-amber-200 hover:bg-white/5 cursor-pointer"
                          >
                            <Layers className="h-3.5 w-3.5" /> Choose from Photos
                          </button>
                        </div>
                        <input
                          type="text"
                          value={heroImageDraft}
                          onChange={(e) => setHeroImageDraft(e.target.value)}
                          placeholder="Ganpati Photo URL"
                          className="w-full rounded-xl border border-white/15 bg-black/50 p-2.5 text-xs text-white"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={heroHeadlineDraft}
                            onChange={(e) => setHeroHeadlineDraft(e.target.value)}
                            placeholder="Hero Headline"
                            className="rounded-xl border border-white/15 bg-black/50 p-2.5 text-xs text-white"
                          />
                          <input
                            type="text"
                            value={heroHighlightDraft}
                            onChange={(e) => setHeroHighlightDraft(e.target.value)}
                            placeholder="Highlight Text"
                            className="rounded-xl border border-white/15 bg-black/50 p-2.5 text-xs text-white"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                        <Tag className="h-4 w-4" /> Festive Offers & Coupon
                      </h4>
                      <label className="flex items-center gap-2 text-xs text-gray-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={offerEnabledDraft}
                          onChange={(e) => setOfferEnabledDraft(e.target.checked)}
                        />
                        <span>Offer Active</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        value={offerCodeDraft}
                        onChange={(e) => setOfferCodeDraft(e.target.value)}
                        placeholder="Coupon Code (e.g. FEST15)"
                        className="rounded-xl border border-white/15 bg-black/50 p-2.5 text-xs text-white"
                      />
                      <input
                        type="number"
                        min={0}
                        max={90}
                        value={offerDiscountDraft}
                        onChange={(e) => setOfferDiscountDraft(Number(e.target.value))}
                        placeholder="Discount %"
                        className="rounded-xl border border-white/15 bg-black/50 p-2.5 text-xs text-white"
                      />
                      <input
                        type="number"
                        min={0}
                        value={freeDeliveryDraft}
                        onChange={(e) => setFreeDeliveryDraft(Number(e.target.value))}
                        placeholder="Free Delivery Above (₹)"
                        className="rounded-xl border border-white/15 bg-black/50 p-2.5 text-xs text-white"
                      />
                    </div>
                    <input
                      type="text"
                      value={offerBannerDraft}
                      onChange={(e) => setOfferBannerDraft(e.target.value)}
                      placeholder="Announcement Banner Text"
                      className="w-full rounded-xl border border-white/15 bg-black/50 p-2.5 text-xs text-white"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setIsDashboardOpen(false);
                        setIsAdminOpen(true);
                      }}
                      className="flex items-center gap-2 rounded-xl border border-[#D4AF37]/50 bg-amber-500/10 px-4 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/20 cursor-pointer"
                    >
                      <Settings className="h-4 w-4" />
                      <span>Open Full 8-Tab Master CMS Studio</span>
                    </button>

                    <button
                      type="submit"
                      className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#E5C158] px-6 py-2.5 text-xs font-black text-black shadow cursor-pointer"
                    >
                      <Save className="h-4 w-4" />
                      <span>Save Hero & Offers</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {printingOrder && (
          <div id="shipping-slip" className="hidden bg-white p-8 text-black">
            <h1 className="text-2xl font-bold">AK MALA · SHIPPING SLIP</h1>
            <p className="mt-4">
              <strong>Order:</strong> {printingOrder.order_number}
            </p>
            <p>
              <strong>Date:</strong> {new Date(printingOrder.created_at).toLocaleDateString()}
            </p>
            <h2 className="mt-6 font-bold">SHIP TO</h2>
            <p className="text-lg font-semibold">{printingOrder.customer_name}</p>
            <p>{printingOrder.shipping_address.line1}</p>
            <p>
              {printingOrder.shipping_address.city}, {printingOrder.shipping_address.state} -{' '}
              {printingOrder.shipping_address.pincode}
            </p>
            <p>Phone: {printingOrder.phone}</p>
            <h2 className="mt-6 font-bold">ITEMS</h2>
            {printingOrder.items.map((item, index) => (
              <p key={`${item.productId}-${index}`}>
                {item.productName} · {item.selectedSize} · Qty {item.quantity}
              </p>
            ))}
            <p className="mt-4 font-bold">
              Total: ₹{printingOrder.total.toLocaleString('en-IN')} · {printingOrder.payment_method.toUpperCase()} (
              {printingOrder.payment_status})
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
