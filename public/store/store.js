(function () {
  const CART_KEY = 'nexus-store-cart-v1';
  const RGB_KEY = 'nexus-rgb';
  const isEnglishPath = window.location.pathname === '/en' || window.location.pathname.startsWith('/en/');
  const state = {
    lang: isEnglishPath ? 'en' : 'es',
    catalog: null,
    categories: [],
    products: [],
    settings: {},
    portfolio: null,
    query: '',
    cart: readCart(),
    selectedVariant: null,
    selectedImage: 0,
    selectedQty: 1
  };

  const app = document.getElementById('app');
  const mainNav = document.getElementById('mainNav');
  const searchInput = document.getElementById('searchInput');
  const cartDrawer = document.getElementById('cartDrawer');
  const cartBody = document.getElementById('cartBody');
  const cartTotal = document.getElementById('cartTotal');
  const cartCount = document.getElementById('cartCount');
  const cartCountDrawer = document.getElementById('cartCountDrawer');
  const overlay = document.getElementById('overlay');
  const checkoutModal = document.getElementById('checkoutModal');
  const checkoutForm = document.getElementById('checkoutForm');
  const checkoutSummary = document.getElementById('checkoutSummary');
  const checkoutStatus = document.getElementById('checkoutStatus');
  const checkoutSubmit = document.getElementById('checkoutSubmit');
  const toast = document.getElementById('toast');
  const whatsappFab = document.getElementById('whatsappFab');
  let heroTitleLoopCancel = null;

  function dictionaries() {
    return window.NEXUS_I18N || { es: {}, en: {} };
  }

  function t(key, vars) {
    const tables = dictionaries();
    let value = (tables[state.lang] || {})[key];
    if (value == null) value = (tables.es || {})[key];
    if (value == null) return key;
    if (vars) {
      for (const name of Object.keys(vars)) {
        value = value.split(`{${name}}`).join(String(vars[name]));
      }
    }
    return value;
  }

  function field(object, key) {
    if (!object) return '';
    const english = object[`${key}En`];
    return state.lang === 'en' && english ? english : (object[key] || '');
  }

  function setting(key) {
    if (state.lang === 'en') {
      const english = state.settings[`${key}En`];
      if (english) return english;
    }
    return state.settings[key] || '';
  }

  function localPath(pathname) {
    if (state.lang !== 'en') return pathname;
    return pathname === '/' ? '/en' : `/en${pathname}`;
  }

  function routePathName() {
    const path = window.location.pathname;
    if (state.lang === 'en') {
      if (path === '/en') return '/';
      return path.replace(/^\/en/, '') || '/';
    }
    return path;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, character => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
    }[character]));
  }

  function videoEmbedUrl(url) {
    try {
      const parsed = new URL(url);
      const host = parsed.hostname.replace(/^www\./, '');
      let id = '';
      if (host === 'youtu.be') id = parsed.pathname.split('/')[1] || '';
      else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
        if (parsed.pathname === '/watch') id = parsed.searchParams.get('v') || '';
        else {
          const match = parsed.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})/);
          id = match ? match[1] : '';
        }
      }
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : '';
    } catch {
      return '';
    }
  }

  function formatMoney(value) {
    return new Intl.NumberFormat(state.lang === 'en' ? 'en-US' : 'es-CO', {
      style: 'currency',
      currency: state.settings.currency || 'COP',
      maximumFractionDigits: 0
    }).format(Number(value) || 0);
  }

  function priceText(value) {
    return Number(value) > 0 ? formatMoney(value) : t('common.pricePending');
  }

  function numberWord(value) {
    const key = `num.${value}`;
    const label = t(key);
    return label === key ? String(value) : label;
  }

  function initials(value) {
    return String(value || 'N1')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0])
      .join('')
      .toUpperCase();
  }

  function category(id) {
    return state.categories.find(item => item.id === id) || {
      name: t('common.selection'), nameEn: 'Selection', description: '', descriptionEn: '', accent: '#d9ff57'
    };
  }

  function product(id) {
    return state.products.find(item => item.id === id || item.slug === id) || null;
  }

  function variant(productItem, variantId) {
    return productItem?.variants?.find(item => item.id === variantId) || null;
  }

  function productUrl(item) {
    return localPath(`/producto/${encodeURIComponent(item.slug)}`);
  }

  function categoryUrl(item) {
    return localPath(`/categoria/${encodeURIComponent(item.slug)}`);
  }

  function readCart() {
    try {
      const saved = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch (error) {
      return [];
    }
  }

  function saveCart() {
    localStorage.setItem(CART_KEY, JSON.stringify(state.cart));
  }

  function resolveCart() {
    const resolved = [];
    for (const item of state.cart) {
      const productItem = product(item.productId);
      const variantItem = variant(productItem, item.variantId);
      if (!productItem || !variantItem || productItem.active === false) continue;
      if (productItem.pricePending || Number(variantItem.price) <= 0) continue;
      const qty = Math.max(1, Math.min(parseInt(item.qty, 10) || 1, variantItem.stock));
      if (qty < 1) continue;
      resolved.push({ productId: productItem.id, variantId: variantItem.id, qty });
    }
    state.cart = resolved;
    saveCart();
  }

  function cartCountValue() {
    return state.cart.reduce((sum, item) => sum + item.qty, 0);
  }

  function cartSubtotal() {
    return state.cart.reduce((sum, item) => {
      const productItem = product(item.productId);
      const variantItem = variant(productItem, item.variantId);
      return sum + (variantItem ? variantItem.price * item.qty : 0);
    }, 0);
  }

  function addToCart(productId, variantId, qty) {
    const productItem = product(productId);
    const variantItem = variant(productItem, variantId);
    if (!productItem || !variantItem) return;
    if (productItem.pricePending || Number(variantItem.price) <= 0) {
      showToast(t('toast.pricePending'));
      return;
    }
    if (variantItem.stock < 1) {
      showToast(t('toast.outOfStock'));
      return;
    }
    const current = state.cart.find(item => item.productId === productId && item.variantId === variantId);
    const nextQty = (current ? current.qty : 0) + qty;
    if (nextQty > variantItem.stock) {
      showToast(t('toast.lowStock', { n: variantItem.stock }));
      return;
    }
    if (current) current.qty = nextQty;
    else state.cart.push({ productId, variantId, qty });
    saveCart();
    renderCart();
    openCart();
    showToast(t('toast.added'));
  }

  function updateCartQty(productId, variantId, delta) {
    const current = state.cart.find(item => item.productId === productId && item.variantId === variantId);
    const productItem = product(productId);
    const variantItem = variant(productItem, variantId);
    if (!current || !variantItem) return;
    current.qty += delta;
    if (current.qty < 1) current.qty = 1;
    if (current.qty > variantItem.stock) current.qty = variantItem.stock;
    saveCart();
    renderCart();
  }

  function removeCartItem(productId, variantId) {
    state.cart = state.cart.filter(item => !(item.productId === productId && item.variantId === variantId));
    saveCart();
    renderCart();
  }

  function openCart() {
    cartDrawer.classList.add('open');
    cartDrawer.setAttribute('aria-hidden', 'false');
    overlay.classList.add('open');
  }

  function closeCart() {
    cartDrawer.classList.remove('open');
    cartDrawer.setAttribute('aria-hidden', 'true');
    overlay.classList.remove('open');
  }

  function openCheckout() {
    if (!state.cart.length) return;
    checkoutSummary.innerHTML = state.cart.map(item => {
      const productItem = product(item.productId);
      const variantItem = variant(productItem, item.variantId);
      return `<div>${item.qty} × ${escapeHtml(field(productItem, 'name'))} — ${escapeHtml(field(variantItem, 'name'))} <strong>${formatMoney(variantItem.price * item.qty)}</strong></div>`;
    }).join('') + `<div style="margin-top:6px;color:var(--text)">${escapeHtml(t('common.total'))}: <strong>${formatMoney(cartSubtotal())}</strong></div>`;
    checkoutStatus.textContent = '';
    checkoutModal.classList.add('open');
    checkoutModal.setAttribute('aria-hidden', 'false');
    overlay.classList.add('open');
  }

  function closeCheckout() {
    checkoutModal.classList.remove('open');
    checkoutModal.setAttribute('aria-hidden', 'true');
    if (!cartDrawer.classList.contains('open')) overlay.classList.remove('open');
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 2600);
  }

  function isQuoteProduct(item) {
    return item.categoryId === 'software' && Boolean(item.pricePending);
  }

  function planOverlay(item) {
    const tier = String(item.model || '').toUpperCase();
    const quote = isQuoteProduct(item);
    const price = quote ? t('common.quoteShort') : (item.pricePending ? t('common.pricePending') : formatMoney(item.price));
    return `<div class="plan-overlay">
      <span class="plan-overlay-eyebrow">${escapeHtml(t('plan.eyebrow', { tier: quote ? 'SAAS' : 'PLAN' }))}</span>
      <strong>${escapeHtml(tier)}</strong>
      <span class="plan-overlay-price">${escapeHtml(price)}</span>
    </div>`;
  }

  function visual(productItem, accent) {
    const isPlan = productItem.categoryId === 'software';
    const overlay = isPlan ? planOverlay(productItem) : '';
    const name = field(productItem, 'name');
    if (productItem.images && productItem.images.length) {
      return `<div class="product-visual${isPlan ? ' plan-visual' : ''}" style="--cat-accent:${escapeHtml(accent)}"><img src="${escapeHtml(productItem.images[0])}" alt="${escapeHtml(name)}" loading="lazy">${overlay}</div>`;
    }
    return `<div class="product-visual${isPlan ? ' plan-visual' : ''}" style="--cat-accent:${escapeHtml(accent)}" data-initials="${escapeHtml(initials(name))}">${overlay}</div>`;
  }

  function productCard(item) {
    const cat = category(item.categoryId);
    const variants = item.variants || [];
    const available = variants.some(variantItem => variantItem.stock > 0);
    const quote = isQuoteProduct(item);
    const name = field(item, 'name');
    const priceLabel = quote ? t('common.quoteCustom') : item.pricePending ? t('common.pricePending') : formatMoney(item.price);
    const ctaLabel = quote ? t('common.quoteShort') : item.pricePending ? t('common.viewProduct') : available ? t('common.viewProduct') : t('common.soldOut');
    return `
      <article class="product-card">
        <a href="${productUrl(item)}">${visual(item, cat.accent)}</a>
        <div class="product-info">
          <div class="product-meta"><span>${escapeHtml(field(cat, 'name'))}</span><span>${escapeHtml(item.sku)}</span></div>
          <h3><a href="${productUrl(item)}">${escapeHtml(name)}</a></h3>
          <p>${escapeHtml(field(item, 'shortDescription') || field(item, 'description'))}</p>
          <div class="product-bottom">
            <div class="product-price">${priceLabel}${item.compareAtPrice ? `<small>${formatMoney(item.compareAtPrice)}</small>` : ''}</div>
            <a class="product-link" href="${productUrl(item)}">${escapeHtml(ctaLabel)}</a>
          </div>
        </div>
      </article>`;
  }

  function updateWhatsappFab(productItem = null) {
    if (!whatsappFab) return;
    const phone = String(state.settings.whatsapp || '').replace(/\D/g, '');
    const text = productItem
      ? (isQuoteProduct(productItem)
        ? t('wa.quoteProduct', { name: field(productItem, 'name') })
        : t('wa.productInquiry', { name: field(productItem, 'name'), sku: productItem.sku }))
      : t('wa.general');
    whatsappFab.href = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  }

  function renderHeader() {
    mainNav.innerHTML = state.categories.map(item =>
      `<a href="${categoryUrl(item)}" class="${isActiveCategory(item) ? 'active' : ''}">${escapeHtml(field(item, 'name'))}</a>`
    ).join('');
    document.getElementById('footerTagline').textContent = setting('tagline');
    document.getElementById('footerShipping').textContent = setting('shippingText');
    document.getElementById('footerWarranty').textContent = setting('warrantyText');
    document.getElementById('footerDelivery').textContent = setting('deliveryText');
    const phone = String(state.settings.whatsapp || '').replace(/\D/g, '');
    document.getElementById('footerWhatsapp').href = `https://wa.me/${phone}`;
    document.getElementById('footerWhatsapp').textContent = t('footer.talk');
    const email = state.settings.email || 'info@n1nexus.com';
    const footerEmail = document.getElementById('footerEmail');
    if (footerEmail) {
      footerEmail.textContent = email;
      footerEmail.href = `mailto:${email}`;
    }
    const developerName = state.settings.developerName || '';
    const developerRole = setting('developerRole');
    document.getElementById('footerDeveloper').textContent = developerName;
    document.getElementById('footerRole').textContent = developerRole ? ` · ${developerRole}` : '';
    document.getElementById('footerLocation').textContent = state.settings.developerLocation
      ? t('footer.location', { loc: setting('developerLocation') })
      : '';
    const developerPhone = String(state.settings.developerPhone || '').replace(/\D/g, '');
    document.getElementById('footerPhone').textContent = state.settings.developerPhone || '';
    document.getElementById('footerPhone').href = developerPhone ? `https://wa.me/${developerPhone}` : '#';
    document.getElementById('footerLegend').textContent = state.settings.footerLegend || '';
    document.getElementById('footerCopyright').textContent = state.settings.copyrightYear || '';
    const brand = document.querySelector('.brand');
    if (brand) brand.href = localPath('/');
    const legalLinks = document.querySelectorAll('.footer-legal a');
    const legalPaths = ['/quienes-somos', '/contacto', '/terminos-y-condiciones'];
    legalLinks.forEach((link, index) => {
      if (legalPaths[index]) link.href = localPath(legalPaths[index]);
    });
    updateWhatsappFab();
  }

  function isActiveCategory(item) {
    return routePathName() === `/categoria/${encodeURIComponent(item.slug)}`;
  }

  function applyStaticLang() {
    document.documentElement.lang = state.lang;
    document.querySelectorAll('[data-i18n]').forEach(node => {
      node.textContent = t(node.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(node => {
      node.setAttribute('placeholder', t(node.dataset.i18nPlaceholder));
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(node => {
      node.setAttribute('aria-label', t(node.dataset.i18nAria));
    });
    const toggle = document.getElementById('langToggle');
    if (toggle) {
      toggle.textContent = state.lang === 'en' ? 'ES' : 'EN';
      toggle.setAttribute('aria-label', state.lang === 'en' ? 'Ver en español' : 'View in English');
    }
  }

  function switchLanguage() {
    const target = state.lang === 'en' ? 'es' : 'en';
    document.cookie = `nexus_lang=${target}; path=/; max-age=31536000; samesite=lax`;
    const base = routePathName();
    const targetPath = target === 'en' ? (base === '/' ? '/en' : `/en${base}`) : base;
    window.location.href = targetPath + window.location.search;
  }

  function syncRgbToggle() {
    const enabled = document.documentElement.classList.contains('rgb-on');
    const toggle = document.getElementById('rgbToggle');
    if (toggle) toggle.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  }

  function toggleRgbMode() {
    const enabled = document.documentElement.classList.toggle('rgb-on');
    try { localStorage.setItem(RGB_KEY, enabled ? '1' : '0'); } catch (error) { /* storage unavailable */ }
    syncRgbToggle();
  }

  function renderPortfolio(portfolio) {
    const groups = (portfolio && Array.isArray(portfolio.groups) ? portfolio.groups : [])
      .filter(group => group && Array.isArray(group.items) && group.items.length);
    if (!groups.length) return '';
    const title = field(portfolio, 'title') || t('portfolio.defaultTitle');
    const subtitle = field(portfolio, 'subtitle') || '';
    return `
      <section class="portfolio-section">
        <div class="section-head"><div><span class="eyebrow">${escapeHtml(t('portfolio.eyebrow'))}</span><h2>${escapeHtml(title)}</h2></div><p>${escapeHtml(subtitle)}</p></div>
        <div class="portfolio-grid">${groups.map(group => `
          <div class="portfolio-group">
            <h3>${escapeHtml(field(group, 'name'))}</h3>
            <ul>${group.items.map(item => `<li><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener">${escapeHtml(field(item, 'label') || item.url)}<span>↗</span></a></li>`).join('')}</ul>
          </div>`).join('')}</div>
      </section>`;
  }

  function renderFreeZone() {
    const phone = String(state.settings.whatsapp || '').replace(/\D/g, '');
    const botUrl = `https://wa.me/${phone}?text=${encodeURIComponent(t('freezone.waBot'))}`;
    const customUrl = `https://wa.me/${phone}?text=${encodeURIComponent(t('freezone.waDemo'))}`;
    const groups = (state.portfolio && Array.isArray(state.portfolio.groups) ? state.portfolio.groups : [])
      .filter(group => group && Array.isArray(group.items) && group.items.length);
    const firstDemo = groups[0] && groups[0].items[0] ? groups[0].items[0] : null;
    const demoUrl = firstDemo ? firstDemo.url : localPath('/automatizacion');
    const cards = [
      { title: t('freezone.botTitle'), text: t('freezone.botText'), cta: t('freezone.botCta'), href: botUrl, external: true },
      { title: t('freezone.demoTitle'), text: t('freezone.demoText'), cta: t('freezone.demoCta'), href: demoUrl, external: Boolean(firstDemo) },
      { title: t('freezone.storeTitle'), text: t('freezone.storeText'), cta: t('freezone.storeCta'), href: localPath('/'), external: false }
    ];
    return `
      <section class="free-zone">
        <div class="free-zone-copy">
          <span class="eyebrow">${escapeHtml(t('freezone.eyebrow'))}</span>
          <h2>${escapeHtml(t('freezone.title'))}</h2>
          <p>${escapeHtml(t('freezone.text'))}</p>
          <p class="free-zone-note">${escapeHtml(t('freezone.note'))}</p>
          <a class="primary-button" target="_blank" rel="noopener" href="${customUrl}">${escapeHtml(t('freezone.cta'))}</a>
        </div>
        <div class="free-zone-cards">${cards.map(card => `
          <a class="free-zone-card" href="${escapeHtml(card.href)}"${card.external ? ' target="_blank" rel="noopener"' : ''}>
            <strong>${escapeHtml(card.title)}</strong>
            <span>${escapeHtml(card.text)}</span>
            <em>${escapeHtml(card.cta)} →</em>
          </a>`).join('')}</div>
      </section>`;
  }

  function renderPromoWeb() {
    return `
      <section class="promo-web">
        <img class="promo-img" src="/store/img/promo/promo-web.jpg" alt="" loading="lazy" onerror="this.remove()">
        <div class="promo-web-content">
          <div>
            <span class="eyebrow">${escapeHtml(t('promo.eyebrow'))}</span>
            <h2>${escapeHtml(t('promo.title'))}</h2>
            <p>${escapeHtml(t('promo.text'))}</p>
            <a class="primary-button" href="${localPath('/categoria/software')}">${escapeHtml(t('promo.cta'))}</a>
          </div>
          <div class="promo-web-marks" aria-hidden="true"><span>SW</span><span>N1</span><span>WEB</span></div>
        </div>
      </section>`;
  }

  function renderAutomation() {
    const phone = String(state.settings.whatsapp || '').replace(/\D/g, '');
    const ctaUrl = `https://wa.me/${phone}?text=${encodeURIComponent(t('automation.waMessage'))}`;
    const features = [1, 2, 3, 4, 5].map(index => ({
      title: t(`automation.feature${index}Title`),
      text: t(`automation.feature${index}Text`)
    }));
    const includes = [1, 2, 3, 4, 5, 6].map(index => t(`automation.inc${index}`));
    return `
      <section class="automation" id="automatizacion">
        <div class="automation-features">${features.map(feature => `
          <div class="automation-feature">
            <strong>${escapeHtml(feature.title)}</strong>
            <span>${escapeHtml(feature.text)}</span>
          </div>`).join('')}</div>
        <div class="automation-included">
          <div class="automation-included-copy">
            <span class="eyebrow">${escapeHtml(t('automation.eyebrow'))}</span>
            <h2>${escapeHtml(t('automation.includedTitle'))}</h2>
            <p>${escapeHtml(t('automation.includedText'))}</p>
          </div>
          <ul class="automation-included-list">${includes.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
        </div>
        <div class="automation-cta">
          <a class="primary-button" href="${localPath('/categoria/software')}">${escapeHtml(t('automation.viewPlans'))}</a>
          <a class="ghost-button" target="_blank" rel="noopener" href="${ctaUrl}">${escapeHtml(t('automation.talk'))}</a>
        </div>
      </section>`;
  }

  function renderAutomationHero() {
    return `
      <section class="automation-hero">
        <img class="automation-hero-img" src="/store/img/automation/automation-page.jpg" alt="" loading="lazy" onerror="this.remove()">
        <div class="automation-hero-content">
          <span class="eyebrow">${escapeHtml(t('automation.heroEyebrow'))}</span>
          <h1>${escapeHtml(t('automation.heroTitle'))}</h1>
          <p>${escapeHtml(t('automation.heroText'))}</p>
        </div>
      </section>`;
  }

  function renderAutomationPromo() {
    const phone = String(state.settings.whatsapp || '').replace(/\D/g, '');
    const ctaUrl = `https://wa.me/${phone}?text=${encodeURIComponent(t('automation.waMessage'))}`;
    return `
      <section class="automation-promo">
        <img class="automation-promo-img" src="/store/img/automation/automation-whatsapp.jpg" alt="" loading="lazy" onerror="this.remove()">
        <div class="automation-promo-copy">
          <span class="eyebrow">${escapeHtml(t('automation.eyebrow'))}</span>
          <h2>${escapeHtml(t('automation.promoTitle'))}</h2>
          <p>${escapeHtml(t('automation.promoText'))}</p>
          <div class="automation-promo-actions">
            <a class="primary-button" href="${localPath('/automatizacion')}">${escapeHtml(t('automation.promoServiceCta'))}</a>
            <a class="ghost-button" target="_blank" rel="noopener" href="${ctaUrl}">${escapeHtml(t('automation.talk'))}</a>
            <span class="automation-promo-badge">${escapeHtml(t('automation.promoBadge'))}</span>
          </div>
        </div>
        <div class="automation-promo-marks" aria-hidden="true"><span>BOT</span><span>WEB</span><span>24/7</span></div>
      </section>`;
  }

  function renderAutomationPage() {
    updateWhatsappFab();
    app.innerHTML = `
      <div class="breadcrumb"><a href="${localPath('/')}">${escapeHtml(t('common.home'))}</a><span>/</span><span>${escapeHtml(t('automation.crumb'))}</span></div>
      ${renderAutomationHero()}
      ${renderAutomation()}
      ${renderDemoWhatsApp()}`;
    renderCart();
  }

  function staticContactBlock() {
    const phone = String(state.settings.whatsapp || '').replace(/\D/g, '');
    const email = state.settings.email || 'info@n1nexus.com';
    const location = setting('developerLocation') || 'Medellín, Colombia';
    const waUrl = `https://wa.me/${phone}?text=${encodeURIComponent(t('contact.waMessage'))}`;
    return `
      <div class="static-contact">
        <a href="${waUrl}" target="_blank" rel="noopener">${escapeHtml(t('common.whatsapp'))}<span>${escapeHtml(state.settings.whatsapp || '')}</span></a>
        <a href="mailto:${escapeHtml(email)}">${escapeHtml(t('common.email'))}<span>${escapeHtml(email)}</span></a>
        <div>${escapeHtml(t('common.location'))}<span>${escapeHtml(location)}</span></div>
      </div>`;
  }

  function renderAbout() {
    updateWhatsappFab();
    const phone = String(state.settings.whatsapp || '').replace(/\D/g, '');
    const demoUrl = `https://wa.me/${phone}?text=${encodeURIComponent(t('about.waDemo'))}`;
    app.innerHTML = `
      <div class="breadcrumb"><a href="${localPath('/')}">${escapeHtml(t('common.home'))}</a><span>/</span><span>${escapeHtml(t('about.crumb'))}</span></div>
      <article class="static-page">
        <span class="eyebrow">${escapeHtml(t('about.eyebrow'))}</span>
        <h1>${escapeHtml(t('about.title'))}</h1>
        <p class="static-lead">${escapeHtml(t('about.lead'))}</p>
        <div class="static-body">
          <p>${escapeHtml(t('about.p1'))}</p>
          <p>${escapeHtml(t('about.p2'))}</p>
          <p>${t('about.p3')}</p>
        </div>
        <div class="static-values">
          <div><h3>${escapeHtml(t('about.valuesTitle1'))}</h3><p>${escapeHtml(t('about.valuesText1'))}</p></div>
          <div><h3>${escapeHtml(t('about.valuesTitle2'))}</h3><p>${escapeHtml(t('about.valuesText2'))}</p></div>
          <div><h3>${escapeHtml(t('about.valuesTitle3'))}</h3><p>${escapeHtml(t('about.valuesText3'))}</p></div>
        </div>
        <div class="static-cta">
          <div><span class="eyebrow">${escapeHtml(t('about.ctaEyebrow'))}</span><h2>${escapeHtml(t('about.ctaTitle'))}</h2><p>${escapeHtml(t('about.ctaText'))}</p></div>
          <a class="primary-button" target="_blank" rel="noopener" href="${demoUrl}">${escapeHtml(t('about.ctaButton'))}</a>
        </div>
        ${staticContactBlock()}
      </article>`;
    renderCart();
    window.scrollTo(0, 0);
  }

  function renderTerms() {
    updateWhatsappFab();
    const owner = state.settings.developerName || 'Carlos Andrés Rodríguez Peña';
    const location = setting('developerLocation') || 'Medellín, Colombia';
    const email = state.settings.email || 'info@n1nexus.com';
    const emailLink = `<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>`;
    const vars = {
      owner: escapeHtml(owner),
      location: escapeHtml(location),
      email: emailLink,
      shipping: escapeHtml(setting('shippingText')),
      warranty: escapeHtml(setting('warrantyText')),
      delivery: escapeHtml(setting('deliveryText'))
    };
    app.innerHTML = `
      <div class="breadcrumb"><a href="${localPath('/')}">${escapeHtml(t('common.home'))}</a><span>/</span><span>${escapeHtml(t('terms.crumb'))}</span></div>
      <article class="static-page">
        <span class="eyebrow">${escapeHtml(t('terms.eyebrow'))}</span>
        <h1>${escapeHtml(t('terms.title'))}</h1>
        <p class="static-lead">${escapeHtml(t('terms.lead'))}</p>
        <div class="static-body">
          <h2>${escapeHtml(t('terms.h1'))}</h2>
          <p>${t('terms.p1', vars)}</p>
          <h2>${escapeHtml(t('terms.h2'))}</h2>
          <p>${escapeHtml(t('terms.p2'))}</p>
          <h2>${escapeHtml(t('terms.h3'))}</h2>
          <p>${escapeHtml(t('terms.p3'))}</p>
          <h2>${escapeHtml(t('terms.h4'))}</h2>
          <p>${escapeHtml(t('terms.p4'))}</p>
          <h2>${escapeHtml(t('terms.h5'))}</h2>
          <p>${escapeHtml(t('terms.p5'))}</p>
          <h2>${escapeHtml(t('terms.h6'))}</h2>
          <p>${t('terms.p6', vars)}</p>
          <h2>${escapeHtml(t('terms.h7'))}</h2>
          <p>${t('terms.p7', vars)}</p>
          <h2>${escapeHtml(t('terms.h8'))}</h2>
          <p>${escapeHtml(t('terms.p8'))}</p>
          <h2>${escapeHtml(t('terms.h9'))}</h2>
          <p>${escapeHtml(t('terms.p9'))}</p>
          <h2>${escapeHtml(t('terms.h10'))}</h2>
          <p>${t('terms.p10', vars)}</p>
        </div>
        ${staticContactBlock()}
      </article>`;
    renderCart();
    window.scrollTo(0, 0);
  }

  function renderContact() {
    updateWhatsappFab();
    const phone = String(state.settings.whatsapp || '').replace(/\D/g, '');
    const email = state.settings.email || 'info@n1nexus.com';
    const location = setting('developerLocation') || 'Medellín, Colombia';
    const waUrl = `https://wa.me/${phone}?text=${encodeURIComponent(t('contact.waMessage'))}`;
    app.innerHTML = `
      <div class="breadcrumb"><a href="${localPath('/')}">${escapeHtml(t('common.home'))}</a><span>/</span><span>${escapeHtml(t('contact.crumb'))}</span></div>
      <article class="static-page">
        <span class="eyebrow">${escapeHtml(t('contact.eyebrow'))}</span>
        <h1>${escapeHtml(t('contact.title'))}</h1>
        <p class="static-lead">${escapeHtml(t('contact.lead'))}</p>
        <div class="static-values">
          <div><h3>${escapeHtml(t('common.whatsapp'))}</h3><p><a href="${waUrl}" target="_blank" rel="noopener">${escapeHtml(state.settings.whatsapp || '')}</a></p><p>${escapeHtml(t('contact.waNote'))}</p></div>
          <div><h3>${escapeHtml(t('common.email'))}</h3><p><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></p><p>${escapeHtml(t('contact.emailNote'))}</p></div>
          <div><h3>${escapeHtml(t('contact.phoneTitle'))}</h3><p><a href="tel:+${escapeHtml(phone)}">+${escapeHtml(phone)}</a></p><p>${escapeHtml(t('contact.phoneNote'))}</p></div>
        </div>
        <div class="static-body">
          <h2>${escapeHtml(t('contact.locationTitle'))}</h2>
          <p>${escapeHtml(t('contact.locationText', { loc: location }))}</p>
          <h2>${escapeHtml(t('contact.needsTitle'))}</h2>
          <p>${escapeHtml(t('contact.needsText'))}</p>
        </div>
        <div class="static-cta">
          <div><span class="eyebrow">${escapeHtml(t('contact.ctaEyebrow'))}</span><h2>${escapeHtml(t('contact.ctaTitle'))}</h2><p>${escapeHtml(t('contact.ctaText'))}</p></div>
          <a class="primary-button" target="_blank" rel="noopener" href="${waUrl}">${escapeHtml(t('contact.ctaButton'))}</a>
        </div>
      </article>`;
    renderCart();
    window.scrollTo(0, 0);
  }

  function renderDemoWhatsApp() {
    const phone = String(state.settings.whatsapp || '').replace(/\D/g, '');
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(t('demo.waMessage'))}`;
    return `
      <section class="demo-whatsapp">
        <div class="section-head"><div><span class="eyebrow">${escapeHtml(t('demo.eyebrow'))}</span><h2>${escapeHtml(t('demo.title'))}</h2></div><p>${escapeHtml(t('demo.text'))}</p></div>
        <a class="primary-button" target="_blank" rel="noopener" href="${url}">${escapeHtml(t('demo.cta'))}</a>
      </section>`;
  }

  function renderHeroTitle() {
    const lines = [
      { text: t('hero.line1'), side: 'left' },
      { text: t('hero.line2'), side: 'right' },
      { text: t('hero.line3'), side: 'left' },
      { text: t('hero.line4'), side: 'right', accent: true }
    ];
    return lines.map(line =>
      `<span class="hero-line" data-side="${line.side}">${line.accent ? `<em>${escapeHtml(line.text)}</em>` : escapeHtml(line.text)}</span>`
    ).join('');
  }

  function startHeroTitleLoop() {
    const root = document.getElementById('videoCarousel');
    const h1 = root ? root.querySelector('.hero-title') : null;
    if (!h1) return null;
    const lines = Array.from(h1.querySelectorAll('.hero-line'));
    if (!lines.length) return null;

    let cancelled = false;
    let timers = [];

    function wait(ms) { return new Promise(resolve => timers.push(setTimeout(resolve, ms))); }
    function nextFrame() { return new Promise(resolve => requestAnimationFrame(() => resolve())); }

    async function cycle() {
      lines.forEach(line => line.classList.remove('in', 'out'));
      await nextFrame();
      lines.forEach((line, i) => {
        timers.push(setTimeout(() => line.classList.add('in'), i * 260));
      });
      await wait((lines.length - 1) * 260 + 900);
      await wait(5000);
      lines.forEach(line => {
        line.classList.remove('in');
        line.classList.add('out');
      });
      await wait(900);
      if (!cancelled) cycle();
    }

    cycle();

    return function cancel() {
      cancelled = true;
      timers.forEach(clearTimeout);
      timers = [];
    };
  }

  function renderHero(heroProduct, categoryCountWord) {
    const videos = [
      '/store/video/carousel/carousel-1.mp4',
      '/store/video/carousel/carousel-2.mp4',
      '/store/video/carousel/carousel-3.mp4'
    ];
    const slides = videos.map((src, index) =>
      `<video class="carousel-slide${index === 0 ? ' active' : ''}" src="${escapeHtml(src)}" muted playsinline preload="metadata" aria-hidden="${index === 0 ? 'false' : 'true'}"></video>`
    ).join('');
    const dots = videos.map((src, index) =>
      `<button class="carousel-dot${index === 0 ? ' active' : ''}" data-carousel-dot="${index}" type="button" aria-label="${escapeHtml(t('hero.videoN', { n: index + 1 }))}"></button>`
    ).join('');
    return `
      <section class="hero-video" id="videoCarousel">
        <div class="carousel-slides">${slides}</div>
        <div class="hero-video-shade"></div>
        <div class="hero-content">
          <div class="hero-text">
            <span class="eyebrow">${escapeHtml(t('hero.eyebrow'))}</span>
            <h1 class="hero-title">${renderHeroTitle()}</h1>
            <p class="hero-copy">${escapeHtml(setting('heroText'))}</p>
            <div class="hero-actions">
              <a class="primary-button" href="#coleccion">${escapeHtml(t('hero.explore'))}</a>
              <a class="ghost-button" target="_blank" rel="noopener" href="https://wa.me/${String(state.settings.whatsapp || '').replace(/\D/g, '')}">${escapeHtml(t('hero.talk'))}</a>
            </div>
          </div>
          <div class="hero-side">
            <div class="hero-card">
              <span class="eyebrow">${escapeHtml(t('hero.curated'))}</span>
              <strong>${escapeHtml(t('hero.pieces', { n: state.products.length }))}</strong>
              <span>${escapeHtml(t('hero.categoriesLine', { n: categoryCountWord }))}</span>
            </div>
            ${heroProduct ? `<a class="hero-card" href="${productUrl(heroProduct)}"><span class="eyebrow">${escapeHtml(t('hero.inFocus'))}</span><strong>${escapeHtml(field(heroProduct, 'name'))}</strong><span>${heroProduct.pricePending ? escapeHtml(t('common.pricePending')) : formatMoney(heroProduct.price)} · ${escapeHtml(field(category(heroProduct.categoryId), 'name'))}</span></a>` : ''}
            <div class="hero-card hero-stat"><div><span class="eyebrow">${escapeHtml(t('hero.shipping'))}</span><strong>CO</strong><small>${escapeHtml(t('hero.shippingAll'))}</small></div><div><span class="eyebrow">${escapeHtml(t('hero.warranty'))}</span><strong>${escapeHtml(t('hero.warrantyShort'))}</strong><small>${escapeHtml(t('hero.warrantyMonths'))}</small></div><div><span class="eyebrow">${escapeHtml(t('hero.delivery'))}</span><strong>${escapeHtml(t('hero.deliveryShort'))}</strong><small>${escapeHtml(t('hero.deliveryDays'))}</small></div></div>
          </div>
        </div>
        <div class="carousel-controls">
          <button class="carousel-arrow" data-carousel-prev type="button" aria-label="${escapeHtml(t('hero.prev'))}">‹</button>
          <div class="carousel-dots">${dots}</div>
          <button class="carousel-arrow" data-carousel-next type="button" aria-label="${escapeHtml(t('hero.next'))}">›</button>
        </div>
      </section>`;
  }

  function bindCarousel() {
    const root = document.getElementById('videoCarousel');
    if (!root) return;
    const slides = Array.from(root.querySelectorAll('.carousel-slide'));
    const dots = Array.from(root.querySelectorAll('[data-carousel-dot]'));
    if (!slides.length) return;
    let index = 0;

    function show(next) {
      index = ((next % slides.length) + slides.length) % slides.length;
      slides.forEach((slide, i) => {
        const active = i === index;
        slide.classList.toggle('active', active);
        slide.setAttribute('aria-hidden', active ? 'false' : 'true');
        if (active) {
          try { slide.currentTime = 0; } catch (error) {}
          slide.play().catch(() => {});
        } else {
          slide.pause();
        }
      });
      dots.forEach((dot, i) => dot.classList.toggle('active', i === index));
    }

    root.querySelector('[data-carousel-next]')?.addEventListener('click', () => show(index + 1));
    root.querySelector('[data-carousel-prev]')?.addEventListener('click', () => show(index - 1));
    dots.forEach(dot => dot.addEventListener('click', () => show(Number(dot.dataset.carouselDot) || 0)));
    slides.forEach((slide, i) => {
      slide.addEventListener('ended', () => { if (i === index) show(index + 1); });
    });

    show(0);
  }

  function renderHome() {
    updateWhatsappFab();
    const featured = state.products.filter(item => item.featured).slice(0, 8);
    const visible = filterProducts(state.products);
    const heroProduct = featured[0] || visible[0];
    const categoryCountWord = numberWord(state.categories.length);
    app.innerHTML = `
      ${renderHero(heroProduct, categoryCountWord)}

      <section id="coleccion">
        <div class="section-head"><div><span class="eyebrow">${escapeHtml(t('home.collectionEyebrow'))}</span><h2>${escapeHtml(t('home.collectionTitle', { n: categoryCountWord }))}</h2></div><p>${escapeHtml(t('home.collectionText'))}</p></div>
        <div class="category-grid">${state.categories.map(item => `
          <a class="category-card${item.image ? ' has-image' : ''}" href="${categoryUrl(item)}" style="--cat-accent:${escapeHtml(item.accent)}">
            ${item.image ? `<img class="category-img" src="${escapeHtml(item.image)}" alt="" loading="lazy">` : ''}
            <small>${escapeHtml(t('home.categoryPieces', { n: String(item.productCount || 0).padStart(2, '0') }))}</small>
            <b>${escapeHtml(item.code || 'N1')}</b>
            <strong>${escapeHtml(field(item, 'name'))}</strong>
            <span>${escapeHtml(field(item, 'description'))}</span>
          </a>`).join('')}</div>
      </section>

      ${renderPromoWeb()}

      ${renderAutomationPromo()}

      <section>
        <div class="section-head"><div><span class="eyebrow">${escapeHtml(t('home.editorialEyebrow'))}</span><h2>${state.query ? escapeHtml(t('home.resultsTitle')) : escapeHtml(t('home.featuredTitle'))}</h2></div><p>${state.query ? escapeHtml(t('home.matches', { n: visible.length, q: state.query })) : escapeHtml(t('home.featuredText'))}</p></div>
        ${visible.length ? `<div class="product-grid">${visible.slice(0, 12).map(productCard).join('')}</div>` : `<div class="empty-state"><h2>${escapeHtml(t('home.noResults'))}</h2><p>${escapeHtml(t('home.noResultsText'))}</p></div>`}
      </section>`;
    bindCarousel();
    if (heroTitleLoopCancel) heroTitleLoopCancel();
    heroTitleLoopCancel = startHeroTitleLoop();
    renderCart();
  }

  function renderCategory(slug) {
    updateWhatsappFab();
    const cat = state.categories.find(item => item.slug === slug);
    if (!cat) return renderNotFound();
    const items = filterProducts(state.products.filter(item => item.categoryId === cat.id));
    const freeZoneBlock = cat.id === 'software' ? renderFreeZone() : '';
    const portfolioBlock = cat.id === 'software' ? renderPortfolio(state.portfolio) : '';
    const automationBlock = cat.id === 'software' ? renderAutomationPromo() : '';
    app.innerHTML = `
      <div class="breadcrumb"><a href="${localPath('/')}">${escapeHtml(t('common.home'))}</a><span>/</span><span>${escapeHtml(field(cat, 'name'))}</span></div>
      <section>
        <div class="section-head"><div><span class="eyebrow">${escapeHtml(t('category.eyebrow'))}</span><h1>${escapeHtml(field(cat, 'name'))}</h1></div><p>${escapeHtml(field(cat, 'description'))}</p></div>
        ${items.length ? `<div class="product-grid">${items.map(productCard).join('')}</div>` : `<div class="empty-state"><h2>${escapeHtml(t('category.empty'))}</h2><p>${escapeHtml(t('category.emptyText'))}</p></div>`}
      </section>
      ${freeZoneBlock}
      ${automationBlock}
      ${portfolioBlock}`;
    renderCart();
  }

  function renderProduct(slug) {
    const item = product(slug);
    if (!item) return renderNotFound();
    updateWhatsappFab(item);
    const cat = category(item.categoryId);
    const availableVariants = item.variants.filter(variantItem => variantItem.stock > 0);
    if (!state.selectedVariant || !item.variants.some(variantItem => variantItem.id === state.selectedVariant)) {
      state.selectedVariant = availableVariants[0]?.id || item.variants[0]?.id || null;
      state.selectedQty = 1;
      state.selectedImage = 0;
    }
    const selected = variant(item, state.selectedVariant) || item.variants[0];
    const images = item.images && item.images.length ? item.images : [];
    const name = field(item, 'name');
    const planOverlayHtml = item.categoryId === 'software' ? planOverlay(item) : '';
    const visualMain = (images[state.selectedImage]
      ? `<img src="${escapeHtml(images[state.selectedImage])}" alt="${escapeHtml(name)}">`
      : `<span class="placeholder-initials">${escapeHtml(initials(name))}</span>`) + planOverlayHtml;
    const phone = String(state.settings.whatsapp || '').replace(/\D/g, '');
    const quote = isQuoteProduct(item);
    const inquiryText = quote
      ? t('wa.quoteProduct', { name })
      : t('wa.productVariant', { name, variant: field(selected, 'name'), sku: item.sku });
    const inquiry = encodeURIComponent(inquiryText);
    const pricePending = Boolean(item.pricePending) || !selected || Number(selected.price) <= 0;
    const canBuy = !pricePending && selected && selected.stock > 0;
    const priceLabel = quote ? t('common.quoteCustom') : pricePending ? t('common.pricePending') : formatMoney(selected.price);
    const highlights = (item.highlights || []).length
      ? `<div class="detail-block"><h3>${escapeHtml(t('product.highlights'))}</h3><ul>${item.highlights.map(text => `<li>${escapeHtml(text)}</li>`).join('')}</ul></div>`
      : '';
    const boxContents = (item.boxContents || []).length
      ? `<div class="detail-block"><h3>${escapeHtml(t('product.box'))}</h3><ul>${item.boxContents.map(text => `<li>${escapeHtml(text)}</li>`).join('')}</ul></div>`
      : '';
    const videos = (item.videos || []).filter(video => video && video.url);
    const videosBlock = videos.length
      ? `<div class="detail-block detail-videos"><h3>${escapeHtml(t('product.videos'))}</h3><div class="video-grid">${videos.map(video => {
          const embed = videoEmbedUrl(video.url);
          const player = embed
            ? `<iframe src="${escapeHtml(embed)}" title="${escapeHtml(video.title || t('common.video'))}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`
            : `<video controls preload="metadata" playsinline ${video.poster ? `poster="${escapeHtml(video.poster)}"` : ''}>
              <source src="${escapeHtml(video.url)}" type="video/mp4">
              ${escapeHtml(t('product.videoFallback'))}
            </video>`;
          return `
          <article class="video-card">
            ${player}
            <div class="video-caption"><strong>${escapeHtml(video.title || t('common.video'))}</strong><a href="${escapeHtml(video.url)}" target="_blank" rel="noopener">${escapeHtml(t('product.openVideo'))}</a></div>
          </article>`;
        }).join('')}</div></div>`
      : '';
    app.innerHTML = `
      <div class="breadcrumb"><a href="${localPath('/')}">${escapeHtml(t('common.home'))}</a><span>/</span><a href="${categoryUrl(cat)}">${escapeHtml(field(cat, 'name'))}</a><span>/</span><span>${escapeHtml(name)}</span></div>
      <section class="product-detail">
        <div>
          <div class="gallery-main" style="--cat-accent:${escapeHtml(cat.accent)}">${visualMain}</div>
          ${images.length > 1 ? `<div class="gallery-thumbs">${images.map((image, index) => `<button class="gallery-thumb ${index === state.selectedImage ? 'active' : ''}" data-image="${index}" type="button"><img src="${escapeHtml(image)}" alt=""></button>`).join('')}</div>` : ''}
        </div>
        <div class="detail-copy">
          <span class="eyebrow">${escapeHtml(field(cat, 'name'))} / ${escapeHtml(item.sku)}</span>
          <h1>${escapeHtml(name)}</h1>
          <p class="detail-description">${escapeHtml(field(item, 'description') || field(item, 'shortDescription'))}</p>
          <div class="detail-price"><strong>${priceLabel}</strong>${item.compareAtPrice ? `<del>${formatMoney(item.compareAtPrice)}</del>` : ''}</div>
          ${quote ? `
          <div class="buy-row">
            <a class="primary-button" target="_blank" rel="noopener" href="https://wa.me/${phone}?text=${inquiry}">${escapeHtml(t('common.quoteCustom'))}</a>
            <a class="ghost-button" target="_blank" rel="noopener" href="https://wa.me/${phone}?text=${inquiry}">${escapeHtml(t('plan.consult'))}</a>
          </div>` : `
          <span class="stock-line">${selected && selected.stock > 0 ? escapeHtml(t('common.unitsAvailable', { n: selected.stock })) : escapeHtml(t('common.availabilityPending'))}</span>
          <label class="variant-label">${escapeHtml(t('product.variant'))}</label>
          <div class="variant-list">${item.variants.map(variantItem => `<button class="variant-button ${selected && selected.id === variantItem.id ? 'active' : ''}" data-variant="${escapeHtml(variantItem.id)}" type="button" ${variantItem.stock < 1 ? 'disabled' : ''}>${escapeHtml(field(variantItem, 'name'))}</button>`).join('')}</div>
          <div class="buy-row">
            <div class="qty-control"><button data-qty="-1" type="button">−</button><span id="detailQty">${state.selectedQty}</span><button data-qty="1" type="button">+</button></div>
            <button class="primary-button" id="addToCart" type="button" ${canBuy ? '' : 'disabled'}>${pricePending ? escapeHtml(t('common.pricePending')) : escapeHtml(t('product.addToCart'))}</button>
            <a class="ghost-button" target="_blank" rel="noopener" href="https://wa.me/${phone}?text=${inquiry}">${escapeHtml(t('plan.consult'))}</a>
          </div>`}
          ${highlights}
          ${boxContents}
          <div class="detail-specs">${(item.specs || []).map(spec => `<div class="spec-row"><span>${escapeHtml(spec.label)}</span><b>${escapeHtml(spec.value)}</b></div>`).join('')}</div>
          <p class="detail-note">${quote ? escapeHtml(t('product.quoteNote')) : escapeHtml(t('product.buyNote'))}</p>
        </div>
      </section>
      ${videosBlock ? `<section class="product-videos">${videosBlock}</section>` : ''}`;
    bindProductEvents(item);
    renderCart();
  }

  function renderNotFound() {
    app.innerHTML = `<div class="empty-state"><h1>${escapeHtml(t('notfound.title'))}</h1><p>${escapeHtml(t('notfound.text'))}</p><a class="primary-button" href="${localPath('/')}">${escapeHtml(t('notfound.button'))}</a></div>`;
  }

  function filterProducts(items) {
    const query = state.query.trim().toLowerCase();
    if (!query) return items;
    return items.filter(item =>
      `${item.name} ${item.nameEn || ''} ${item.sku} ${item.shortDescription} ${item.shortDescriptionEn || ''} ${item.description} ${item.descriptionEn || ''} ${field(category(item.categoryId), 'name')}`.toLowerCase().includes(query)
    );
  }

  function bindProductEvents(item) {
    app.querySelectorAll('[data-variant]').forEach(button => {
      button.addEventListener('click', () => {
        state.selectedVariant = button.dataset.variant;
        state.selectedQty = 1;
        renderProduct(item.slug);
      });
    });
    app.querySelectorAll('[data-image]').forEach(button => {
      button.addEventListener('click', () => {
        state.selectedImage = Number(button.dataset.image) || 0;
        renderProduct(item.slug);
      });
    });
    app.querySelectorAll('[data-qty]').forEach(button => {
      button.addEventListener('click', () => {
        const selected = variant(item, state.selectedVariant);
        const next = state.selectedQty + Number(button.dataset.qty);
        state.selectedQty = Math.max(1, Math.min(next, selected?.stock || 1));
        renderProduct(item.slug);
      });
    });
    const add = document.getElementById('addToCart');
    if (add) add.addEventListener('click', () => addToCart(item.id, state.selectedVariant, state.selectedQty));
  }

  function renderCart() {
    resolveCart();
    const count = cartCountValue();
    cartCount.textContent = count;
    cartCountDrawer.textContent = count;
    cartTotal.textContent = formatMoney(cartSubtotal());
    if (!state.cart.length) {
      cartBody.innerHTML = `<div class="cart-empty">${t('cart.empty')}</div>`;
      return;
    }
    cartBody.innerHTML = state.cart.map(item => {
      const productItem = product(item.productId);
      const variantItem = variant(productItem, item.variantId);
      if (!productItem || !variantItem) return '';
      return `<div class="cart-item">
        <div class="cart-thumb">${productItem.images?.[0] ? `<img src="${escapeHtml(productItem.images[0])}" alt="">` : escapeHtml(initials(field(productItem, 'name')))}</div>
        <div><h4>${escapeHtml(field(productItem, 'name'))}</h4><small>${escapeHtml(field(variantItem, 'name'))} · ${escapeHtml(variantItem.sku)}</small><strong>${formatMoney(variantItem.price * item.qty)}</strong></div>
        <div class="cart-item-actions"><div class="cart-qty"><button data-cart-minus="${escapeHtml(item.productId)}|${escapeHtml(item.variantId)}" type="button">−</button><span>${item.qty}</span><button data-cart-plus="${escapeHtml(item.productId)}|${escapeHtml(item.variantId)}" type="button">+</button></div><button class="cart-remove" data-cart-remove="${escapeHtml(item.productId)}|${escapeHtml(item.variantId)}" type="button">${escapeHtml(t('common.remove'))}</button></div>
      </div>`;
    }).join('');
    cartBody.querySelectorAll('[data-cart-minus]').forEach(button => {
      const [productId, variantId] = button.dataset.cartMinus.split('|');
      button.addEventListener('click', () => updateCartQty(productId, variantId, -1));
    });
    cartBody.querySelectorAll('[data-cart-plus]').forEach(button => {
      const [productId, variantId] = button.dataset.cartPlus.split('|');
      button.addEventListener('click', () => updateCartQty(productId, variantId, 1));
    });
    cartBody.querySelectorAll('[data-cart-remove]').forEach(button => {
      const [productId, variantId] = button.dataset.cartRemove.split('|');
      button.addEventListener('click', () => removeCartItem(productId, variantId));
    });
  }

  async function submitOrder(event) {
    event.preventDefault();
    if (!state.cart.length) return;
    checkoutSubmit.disabled = true;
    checkoutSubmit.textContent = t('checkout.creating');
    checkoutStatus.textContent = '';
    const data = new FormData(checkoutForm);
    try {
      const response = await fetch('/api/store/pedidos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: {
            name: data.get('name'),
            phone: data.get('phone'),
            note: data.get('note')
          },
          items: state.cart
        })
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || t('checkout.error'));
      state.cart = [];
      saveCart();
      renderCart();
      closeCheckout();
      closeCart();
      showToast(t('checkout.success', { code: result.order.code }));
      window.open(result.whatsappUrl, '_blank', 'noopener');
      checkoutForm.reset();
    } catch (error) {
      checkoutStatus.textContent = error.message;
    } finally {
      checkoutSubmit.disabled = false;
      checkoutSubmit.textContent = t('checkout.submit');
    }
  }

  function registerWebMcpTools() {
    const context = (typeof document !== 'undefined' && document.modelContext)
      || (typeof navigator !== 'undefined' && navigator.modelContext)
      || null;
    if (!context || typeof context.registerTool !== 'function') return;
    const base = 'https://n1nexus.com';
    const productAbsUrl = item => `${base}${localPath(`/producto/${encodeURIComponent(item.slug)}`)}`;
    const categoryAbsUrl = item => `${base}${localPath(`/categoria/${encodeURIComponent(item.slug)}`)}`;
    const respond = data => ({ content: [{ type: 'text', text: JSON.stringify(data) }] });

    const tools = [
      {
        name: 'search_products',
        description: t('mcp.searchDesc'),
        inputSchema: {
          type: 'object',
          properties: { query: { type: 'string', description: t('mcp.queryProp') } },
          required: ['query']
        },
        annotations: { readOnlyHint: true },
        execute({ query }) {
          const needle = String(query || '').trim().toLowerCase();
          if (!needle) return respond({ error: t('mcp.missing'), products: [] });
          const matches = state.products
            .filter(item => item.active !== false && `${item.name} ${item.nameEn || ''} ${item.shortDescription || ''} ${item.shortDescriptionEn || ''} ${item.description || ''} ${item.descriptionEn || ''} ${field(category(item.categoryId), 'name')}`.toLowerCase().includes(needle))
            .slice(0, 8)
            .map(item => ({
              name: field(item, 'name'),
              price: priceText(item.price),
              url: productAbsUrl(item)
            }));
          return respond({ count: matches.length, products: matches });
        }
      },
      {
        name: 'get_product',
        description: t('mcp.getDesc'),
        inputSchema: {
          type: 'object',
          properties: { slug: { type: 'string', description: t('mcp.slugProp') } },
          required: ['slug']
        },
        annotations: { readOnlyHint: true },
        execute({ slug }) {
          const item = state.products.find(product => product.slug === slug || product.id === slug);
          if (!item) return respond({ error: t('mcp.notFound', { slug }) });
          return respond({
            name: field(item, 'name'),
            price: priceText(item.price),
            description: field(item, 'description') || field(item, 'shortDescription'),
            category: field(category(item.categoryId), 'name'),
            variants: (item.variants || []).map(v => ({
              name: field(v, 'name'),
              stock: v.stock,
              price: priceText(v.price)
            })),
            url: productAbsUrl(item)
          });
        }
      },
      {
        name: 'list_categories',
        description: t('mcp.listDesc'),
        inputSchema: { type: 'object', properties: {} },
        annotations: { readOnlyHint: true },
        execute() {
          return respond(state.categories.map(item => ({
            name: field(item, 'name'),
            description: field(item, 'description') || '',
            productCount: item.productCount || 0,
            url: categoryAbsUrl(item)
          })));
        }
      },
      {
        name: 'get_contact',
        description: t('mcp.contactDesc'),
        inputSchema: { type: 'object', properties: {} },
        annotations: { readOnlyHint: true },
        execute() {
          const phone = String(state.settings.whatsapp || '').replace(/\D/g, '');
          return respond({
            whatsapp: `https://wa.me/${phone}`,
            email: state.settings.email || 'info@n1nexus.com',
            phone: `+${phone}`,
            location: setting('developerLocation') || 'Medellín, Colombia',
            contactPage: `${base}${localPath('/contacto')}`
          });
        }
      }
    ];

    for (const tool of tools) {
      try {
        const result = context.registerTool(tool);
        if (result && typeof result.catch === 'function') result.catch(() => {});
      } catch (error) {
        continue;
      }
    }
  }

  function renderRoute() {
    if (!state.catalog) return;
    if (heroTitleLoopCancel) { heroTitleLoopCancel(); heroTitleLoopCancel = null; }
    const path = routePathName();
    if (path.startsWith('/producto/')) renderProduct(decodeURIComponent(path.split('/')[2] || ''));
    else if (path.startsWith('/categoria/')) renderCategory(decodeURIComponent(path.split('/')[2] || ''));
    else if (path.startsWith('/automatizacion')) renderAutomationPage();
    else if (path.startsWith('/quienes-somos')) renderAbout();
    else if (path.startsWith('/contacto')) renderContact();
    else if (path.startsWith('/terminos-y-condiciones')) renderTerms();
    else renderHome();
  }

  async function boot() {
    try {
      if (localStorage.getItem(RGB_KEY) === '1') document.documentElement.classList.add('rgb-on');
    } catch (error) { /* storage unavailable */ }
    applyStaticLang();
    syncRgbToggle();
    try {
      const response = await fetch('/api/store/catalogo');
      if (!response.ok) throw new Error(t('error.catalog'));
      state.catalog = await response.json();
      state.categories = state.catalog.categories || [];
      state.products = state.catalog.products || [];
      state.settings = state.catalog.settings || {};
      state.portfolio = state.catalog.portfolio || null;
      resolveCart();
      renderHeader();
      renderRoute();
      renderCart();
      registerWebMcpTools();
    } catch (error) {
      app.innerHTML = `<div class="empty-state"><h1>${escapeHtml(t('error.title'))}</h1><p>${escapeHtml(error.message)}</p><button class="primary-button" type="button" onclick="location.reload()">${escapeHtml(t('error.retry'))}</button></div>`;
    }
  }

  document.getElementById('cartOpen').addEventListener('click', openCart);
  document.getElementById('cartClose').addEventListener('click', closeCart);
  document.getElementById('checkoutOpen').addEventListener('click', openCheckout);
  document.getElementById('checkoutClose').addEventListener('click', closeCheckout);
  document.getElementById('checkoutSubmit').addEventListener('click', () => {});
  overlay.addEventListener('click', () => { closeCart(); closeCheckout(); });
  checkoutForm.addEventListener('submit', submitOrder);
  document.getElementById('langToggle')?.addEventListener('click', switchLanguage);
  document.getElementById('rgbToggle')?.addEventListener('click', toggleRgbMode);
  searchInput.addEventListener('input', () => {
    state.query = searchInput.value;
    if (routePathName().startsWith('/producto/')) {
      window.location.href = localPath('/');
      return;
    }
    renderRoute();
  });

  boot();
})();
