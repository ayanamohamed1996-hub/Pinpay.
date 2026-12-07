import React, { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from './lib/supabase.js';
import { CreditCard, ShieldCheck, Zap, Globe, ArrowRight, CheckCircle, Mail, Phone, Lock } from 'lucide-react';

export default function App() {
  const [formData, setFormData] = useState({ name: '', email: '', message: '' });
  const [view, setView] = useState('home');
  const [session, setSession] = useState(null);
  const [authMode, setAuthMode] = useState('signup');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [authMessage, setAuthMessage] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productSaving, setProductSaving] = useState(false);
  const [productError, setProductError] = useState('');
  const [productSuccess, setProductSuccess] = useState('');
  const [productForm, setProductForm] = useState({
    name: '',
    description: '',
    price: '',
    currency: 'EGP',
  });

  const loadProducts = async (userId) => {
    if (!supabase || !userId) return;
    setProductsLoading(true);
    setProductError('');
    const { data, error } = await supabase
      .from('products')
      .select('id, name, description, price, currency, status, created_at')
      .eq('owner_id', userId)
      .order('created_at', { ascending: false });
    if (error) {
      setProductError('تعذر تحميل المنتجات. تأكد من إنشاء جدول products وتطبيق سياسات الأمان في Supabase.');
    } else {
      setProducts(data || []);
    }
    setProductsLoading(false);
  };

  const handleProductSubmit = async (event) => {
    event.preventDefault();
    setProductError('');
    setProductSuccess('');
    if (!supabase || !session?.user?.id) {
      setProductError('انتهت جلسة الدخول. سجّل الدخول مرة أخرى.');
      return;
    }
    const price = Number(productForm.price);
    if (!productForm.name.trim() || !Number.isFinite(price) || price < 0) {
      setProductError('أدخل اسم المنتج وسعرًا صحيحًا.');
      return;
    }
    setProductSaving(true);
    const { data, error } = await supabase
      .from('products')
      .insert({
        owner_id: session.user.id,
        name: productForm.name.trim(),
        description: productForm.description.trim(),
        price,
        currency: productForm.currency,
        status: 'draft',
      })
      .select('id, name, description, price, currency, status, created_at')
      .single();
    if (error) {
      setProductError('لم يتم حفظ المنتج. تأكد من تنفيذ تعليمات قاعدة البيانات في Supabase ثم حاول مجددًا.');
    } else {
      setProducts((current) => [data, ...current]);
      setProductForm({ name: '', description: '', price: '', currency: 'EGP' });
      setProductSuccess('تم حفظ المنتج بنجاح.');
    }
    setProductSaving(false);
  };

  const handleDeleteProduct = async (productId) => {
    if (!supabase || !session?.user?.id) return;
    setProductError('');
    setProductSuccess('');
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', productId)
      .eq('owner_id', session.user.id);
    if (error) {
      setProductError('تعذر حذف المنتج. حاول مرة أخرى.');
    } else {
      setProducts((current) => current.filter((product) => product.id !== productId));
      setProductSuccess('تم حذف المنتج.');
    }
  };

  useEffect(() => {
    if (!supabase) return undefined;
    supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
      setSession(currentSession);
      if (currentSession) {
        setView('dashboard');
        loadProducts(currentSession.user.id);
      }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) {
        setView('dashboard');
        loadProducts(nextSession.user.id);
      } else {
        setProducts([]);
        setView((currentView) => currentView === 'dashboard' ? 'home' : currentView);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleAuthSubmit = async (event) => {
    event.preventDefault();
    setAuthError('');
    setAuthMessage('');
    if (!supabase) {
      setAuthError('إعدادات Supabase غير مكتملة. تحقق من VITE_SUPABASE_URL وVITE_SUPABASE_PUBLISHABLE_KEY في إعدادات Cloudflare.');
      return;
    }
    setAuthLoading(true);
    try {
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: authForm.email.trim(),
          password: authForm.password,
          options: { data: { full_name: authForm.name.trim() } },
        });
        if (error) throw error;
        if (data.session) {
          setSession(data.session);
          setView('dashboard');
        } else {
          setAuthMessage('تم إنشاء الحساب. تحقق من بريدك الإلكتروني لتأكيده، ثم سجّل الدخول.');
          setAuthMode('login');
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: authForm.email.trim(),
          password: authForm.password,
        });
        if (error) throw error;
        setSession(data.session);
        setView('dashboard');
      }
    } catch (error) {
      setAuthError(error.message || 'تعذر إتمام العملية. حاول مرة أخرى.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (supabase) await supabase.auth.signOut();
    setSession(null);
    setView('home');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    alert('تم ارسال رسالتك بنجاح! سنتواصل معك قريباً.');
    setFormData({ name: '', email: '', message: '' });
  };

  if (view === 'dashboard' && session) {
    const displayName = session.user.user_metadata?.full_name || session.user.email;
    return (
      <div className="min-h-screen bg-slate-950 text-white p-5 md:p-6" dir="rtl">
        <div className="max-w-5xl mx-auto">
          <header className="flex items-center justify-between border-b border-slate-800 pb-5 mb-8">
            <div className="flex items-center gap-3"><div className="bg-indigo-600 p-2 rounded-xl"><CreditCard className="w-6 h-6" /></div><span className="text-2xl font-bold">PinPay</span></div>
            <button onClick={handleSignOut} className="bg-slate-800 hover:bg-slate-700 px-4 py-2 rounded-xl">تسجيل الخروج</button>
          </header>

          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 md:p-8 mb-7">
            <p className="text-indigo-400 mb-2">لوحة تحكم PinPay</p>
            <h1 className="text-3xl font-bold mb-3">مرحباً، {displayName}</h1>
            <p className="text-slate-300">أدر منتجاتك الرقمية من مكان واحد.</p>
            <div className="grid md:grid-cols-3 gap-4 mt-7">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-5"><p className="text-slate-400 text-sm">المنتجات</p><p className="text-2xl font-bold mt-2">{products.length}</p></div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-5"><p className="text-slate-400 text-sm">الطلبات</p><p className="text-xl font-bold mt-2">قريباً</p></div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-5"><p className="text-slate-400 text-sm">العملاء</p><p className="text-xl font-bold mt-2">قريباً</p></div>
            </div>
          </section>

          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 md:p-8 mb-7">
            <div className="flex items-center justify-between mb-6">
              <div><h2 className="text-2xl font-bold">إضافة منتج جديد</h2><p className="text-slate-400 text-sm mt-1">احفظ اسم المنتج ووصفه وسعره في قاعدة البيانات.</p></div>
              <div className="bg-indigo-600/15 text-indigo-300 p-3 rounded-xl"><CreditCard className="w-6 h-6" /></div>
            </div>
            <form onSubmit={handleProductSubmit} className="space-y-4">
              <div>
                <label className="block text-sm text-slate-300 mb-2">اسم المنتج</label>
                <input required maxLength={120} value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 outline-none focus:border-indigo-500" placeholder="مثال: كتاب إلكتروني" />
              </div>
              <div>
                <label className="block text-sm text-slate-300 mb-2">وصف المنتج</label>
                <textarea rows="3" maxLength={2000} value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 outline-none focus:border-indigo-500" placeholder="اكتب وصفاً مختصراً للمنتج..." />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-slate-300 mb-2">السعر</label>
                  <input required type="number" min="0" step="0.01" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 outline-none focus:border-indigo-500" placeholder="0.00" />
                </div>
                <div>
                  <label className="block text-sm text-slate-300 mb-2">العملة</label>
                  <select value={productForm.currency} onChange={(e) => setProductForm({ ...productForm, currency: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 outline-none focus:border-indigo-500">
                    <option value="EGP">جنيه مصري (EGP)</option>
                    <option value="USD">دولار أمريكي (USD)</option>
                    <option value="SAR">ريال سعودي (SAR)</option>
                    <option value="KWD">دينار كويتي (KWD)</option>
                  </select>
                </div>
              </div>
              {productError && <div className="bg-red-500/10 border border-red-500/30 text-red-300 rounded-xl p-3 text-sm">{productError}</div>}
              {productSuccess && <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 rounded-xl p-3 text-sm">{productSuccess}</div>}
              <button type="submit" disabled={productSaving} className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-7 py-3 rounded-xl font-bold">{productSaving ? 'جارٍ حفظ المنتج...' : 'حفظ المنتج'}</button>
            </form>
          </section>

          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 md:p-8">
            <div className="flex items-center justify-between mb-5"><h2 className="text-2xl font-bold">منتجاتي</h2><span className="text-sm text-slate-400">{products.length} منتج</span></div>
            {productsLoading ? <p className="text-slate-400 py-6 text-center">جارٍ تحميل المنتجات...</p> : products.length === 0 ? <p className="text-slate-400 py-8 text-center">لا توجد منتجات بعد. أضف أول منتج من النموذج أعلاه.</p> : (
              <div className="space-y-3">
                {products.map((product) => (
                  <div key={product.id} className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0"><h3 className="font-bold text-lg">{product.name}</h3><p className="text-slate-400 text-sm mt-1">{product.description || 'لا يوجد وصف'}</p><p className="text-indigo-300 font-semibold mt-2">{Number(product.price).toFixed(2)} {product.currency}</p></div>
                    <button type="button" onClick={() => handleDeleteProduct(product.id)} className="text-red-300 border border-red-500/30 hover:bg-red-500/10 px-4 py-2 rounded-lg">حذف</button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  if (view === 'signup' || view === 'login') {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center px-5 py-10" dir="rtl">
        <div className="w-full max-w-md">
          <button onClick={() => setView('home')} className="text-slate-400 hover:text-white mb-6">← العودة إلى الصفحة الرئيسية</button>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-7 shadow-xl">
            <div className="flex items-center gap-3 mb-7"><div className="bg-indigo-600 p-2 rounded-xl"><CreditCard className="w-6 h-6" /></div><span className="text-2xl font-bold">PinPay</span></div>
            <h1 className="text-2xl font-bold mb-2">{authMode === 'signup' ? 'إنشاء حساب جديد' : 'تسجيل الدخول'}</h1>
            <p className="text-slate-400 text-sm mb-6">{authMode === 'signup' ? 'ابدأ حسابك على PinPay باستخدام بريدك الإلكتروني.' : 'أدخل بيانات حسابك للمتابعة إلى لوحة التحكم.'}</p>
            {authMessage && <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 rounded-xl p-3 mb-4 text-sm">{authMessage}</div>}
            {authError && <div className="bg-red-500/10 border border-red-500/30 text-red-300 rounded-xl p-3 mb-4 text-sm">{authError}</div>}
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authMode === 'signup' && <div><label className="block text-sm mb-2 text-slate-300">الاسم</label><input required value={authForm.name} onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 outline-none focus:border-indigo-500" placeholder="اسمك الكامل" /></div>}
              <div><label className="block text-sm mb-2 text-slate-300">البريد الإلكتروني</label><input type="email" required value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 outline-none focus:border-indigo-500" placeholder="name@example.com" /></div>
              <div><label className="block text-sm mb-2 text-slate-300">كلمة المرور</label><input type="password" required minLength={6} value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 outline-none focus:border-indigo-500" placeholder="6 أحرف على الأقل" /></div>
              <button type="submit" disabled={authLoading} className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed py-3 rounded-xl font-bold">{authLoading ? 'جارٍ التنفيذ...' : authMode === 'signup' ? 'إنشاء الحساب' : 'تسجيل الدخول'}</button>
            </form>
            {!isSupabaseConfigured && <p className="text-amber-300 text-xs mt-4">إعدادات Supabase لم تصل إلى نسخة الموقع بعد. راجع متغير VITE_SUPABASE_URL ومفتاح VITE_SUPABASE_PUBLISHABLE_KEY أو VITE_SUPABASE_ANON_KEY في إعدادات البناء لبيئة Preview، ثم أعد النشر.</p>}
            <p className="text-slate-400 text-sm text-center mt-6">{authMode === 'signup' ? 'لديك حساب بالفعل؟' : 'ليس لديك حساب؟'} <button onClick={() => { setAuthMode(authMode === 'signup' ? 'login' : 'signup'); setView(authMode === 'signup' ? 'login' : 'signup'); setAuthError(''); setAuthMessage(''); }} className="text-indigo-400 hover:text-indigo-300 font-semibold">{authMode === 'signup' ? 'سجّل الدخول' : 'أنشئ حساباً'}</button></p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white font-sans" dir="rtl">
      {/* Navigation */}
      <nav className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-md sticky top-0 z-50 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-indigo-600 p-2 rounded-xl">
              <CreditCard className="w-6 h-6 text-white" />
            </div>
            <span className="text-2xl font-bold tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
              PinPay
            </span>
          </div>

          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300">
            <a href="#features" className="hover:text-white transition-colors">المميزات</a>
            <a href="#pricing" className="hover:text-white transition-colors">الأسعار</a>
            <a href="#contact" className="hover:text-white transition-colors">تواصل معنا</a>
          </div>

          <button onClick={() => { setAuthMode('signup'); setView('signup'); }} className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-lg shadow-indigo-600/30">
            ابدأ الآن
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="py-20 px-6 max-w-7xl mx-auto text-center">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-sm mb-8">
          <Zap className="w-4 h-4" />
          <span>الجيل الجديد من مدفوعات المنتجات الرقمية</span>
        </div>
        
        <h1 className="text-4xl md:text-6xl font-extrabold mb-6 leading-tight">
          استلم أرباحك الرقمية <br />
          <span className="bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
            بأمان وسرعة فائقة
          </span>
        </h1>
        
        <p className="text-slate-400 text-lg md:text-xl max-w-2xl mx-auto mb-10 leading-relaxed">
          منصة PinPay تتيح لك بيع المنتجات الرقمية، إدارة الاشتراكات، وتسليم الملفات لعملائك تلقائياً وبكل سهولة.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <button onClick={() => { setAuthMode('signup'); setView('signup'); }} className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-500 text-white px-8 py-4 rounded-xl text-base font-bold transition-all shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2">
            <span>أنشئ حسابك المجاني</span>
            <ArrowRight className="w-5 h-5 rotate-180" />
          </button>
          <a href="#features" className="w-full sm:w-auto bg-slate-800 hover:bg-slate-700 text-slate-200 px-8 py-4 rounded-xl text-base font-semibold transition-all border border-slate-700">
            استكشف المميزات
          </a>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 px-6 bg-slate-950">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold mb-4">لماذا يختار المحترفون PinPay؟</h2>
            <p className="text-slate-400">حلول متكاملة لنمو تجارتك الرقمية بدون تعقيدات تقنية.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-slate-900 border border-slate-800 p-8 rounded-2xl">
              <div className="bg-indigo-600/10 p-3 rounded-xl w-fit text-indigo-400 mb-6">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold mb-3">حماية وأمان عالي</h3>
              <p className="text-slate-400 leading-relaxed">تشفير كامل للبيانات وتأمين عمليات الدفع وفق أعلى المعايير العالمية.</p>
            </div>

            <div className="bg-slate-900 border border-slate-800 p-8 rounded-2xl">
              <div className="bg-cyan-600/10 p-3 rounded-xl w-fit text-cyan-400 mb-6">
                <Zap className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold mb-3">تسليم تلقائي للملفات</h3>
              <p className="text-slate-400 leading-relaxed">إرسال روابط التحميل الآمنة لعملائك مباشرة بعد إتمام عملية الشراء.</p>
            </div>

            <div className="bg-slate-900 border border-slate-800 p-8 rounded-2xl">
              <div className="bg-emerald-600/10 p-3 rounded-xl w-fit text-emerald-400 mb-6">
                <Globe className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold mb-3">دفع عالمي محلي</h3>
              <p className="text-slate-400 leading-relaxed">دعم مختلف بطاقات الدفع العالمية والمحفظة الرقمية لتسهيل الشراء.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 px-6 max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold mb-4">خطط أسعار بسيطة وشفافة</h2>
          <p className="text-slate-400">اختر الخطة المناسبة لحجم أعمالك اليوم.</p>
        </div>

        <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          <div className="bg-slate-900 border border-slate-800 p-8 rounded-2xl flex flex-col justify-between">
            <div>
              <h3 className="text-xl font-bold mb-2">الخطة الأساسية</h3>
              <p className="text-slate-400 text-sm mb-6">مثالية للمبتدئين وصناع المحتوى الجدد.</p>
              <div className="text-4xl font-extrabold mb-6">$9 <span className="text-sm font-normal text-slate-400">/شهرياً</span></div>
              <ul className="space-y-4 text-slate-300 text-sm mb-8">
                <li className="flex items-center gap-3"><CheckCircle className="w-5 h-5 text-indigo-400" /> لغاية 10 منتجات رقمية</li>
                <li className="flex items-center gap-3"><CheckCircle className="w-5 h-5 text-indigo-400" /> تسليم تلقائي للملفات</li>
                <li className="flex items-center gap-3"><CheckCircle className="w-5 h-5 text-indigo-400" /> عمولة 2% فقط لكل عملية</li>
              </ul>
            </div>
            <button onClick={() => { setAuthMode('signup'); setView('signup'); setAuthMessage('أنشئ حسابك أولاً، ويمكنك اختيار الخطة لاحقاً.'); }} className="w-full bg-slate-800 hover:bg-slate-700 text-white py-3 rounded-xl font-semibold transition-colors">اشترك الآن</button>
          </div>

          <div className="bg-slate-900 border-2 border-indigo-600 p-8 rounded-2xl flex flex-col justify-between relative">
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-xs font-bold px-3 py-1 rounded-full">الأكثر شبيعة</span>
            <div>
              <h3 className="text-xl font-bold mb-2">الخطة الاحترافية</h3>
              <p className="text-slate-400 text-sm mb-6">للأعمال المتنامية والشركات الناشئة.</p>
              <div className="text-4xl font-extrabold mb-6">$29 <span className="text-sm font-normal text-slate-400">/شهرياً</span></div>
              <ul className="space-y-4 text-slate-300 text-sm mb-8">
                <li className="flex items-center gap-3"><CheckCircle className="w-5 h-5 text-indigo-400" /> عدد لا محدود من المنتجات</li>
                <li className="flex items-center gap-3"><CheckCircle className="w-5 h-5 text-indigo-400" /> بدون أي عمولة إضافية</li>
                <li className="flex items-center gap-3"><CheckCircle className="w-5 h-5 text-indigo-400" /> ربط دومين خاص (Custom Domain)</li>
                <li className="flex items-center gap-3"><CheckCircle className="w-5 h-5 text-indigo-400" /> دعم فني أولوية 24/7</li>
              </ul>
            </div>
            <button onClick={() => { setAuthMode('signup'); setView('signup'); setAuthMessage('أنشئ حسابك أولاً، ويمكنك اختيار الخطة لاحقاً.'); }} className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-3 rounded-xl font-semibold transition-colors shadow-lg shadow-indigo-600/30">اشترك الآن</button>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-20 px-6 bg-slate-950">
        <div className="max-w-3xl mx-auto bg-slate-900 border border-slate-800 p-8 md:p-10 rounded-2xl">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold mb-2">هل لديك أي استفسار؟</h2>
            <p className="text-slate-400 text-sm">تواصل معنا وسيقوم فريقنا بالرد عليك في أسرع وقت ممكن.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2 text-slate-300">الاسم الكامل</label>
              <input 
                type="text" 
                required 
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 transition-colors"
                placeholder="أدخل اسمك"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-slate-300">البريد الإلكتروني</label>
              <input 
                type="email" 
                required 
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 transition-colors"
                placeholder="example@domain.com"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-slate-300">الرسالة</label>
              <textarea 
                rows="4" 
                required 
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 transition-colors"
                placeholder="اكتب استفسارك هنا..."
              ></textarea>
            </div>
            <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-3.5 rounded-xl transition-all shadow-lg shadow-indigo-600/30">
              إرسال الرسالة
            </button>
          </form>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800 py-8 px-6 text-center text-slate-500 text-sm">
        <p>© {new Date().getFullYear()} PinPay. جميع الحقوق محفوظة.</p>
      </footer>
    </div>
  );
              } 
