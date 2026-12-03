const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'database', 'store');
const PUBLIC_DIR = path.join(ROOT, 'public');
const STORE_DIR = path.join(PUBLIC_DIR, 'store');
const UPLOAD_DIR = path.join(STORE_DIR, 'uploads', 'products');
const PRODUCTS_PATH = path.join(DATA_DIR, 'products.json');
const CATEGORIES_PATH = path.join(DATA_DIR, 'categories.json');
const ORDERS_PATH = path.join(DATA_DIR, 'orders.json');
const SETTINGS_PATH = path.join(DATA_DIR, 'settings.json');
const CHAT_DRAFTS_PATH = path.join(DATA_DIR, 'chat-drafts.json');
const PORTFOLIO_PATH = path.join(DATA_DIR, 'portfolio.json');
const STORE_PUBLIC_BASE = 'https://n1nexus.com';

const publicRouter = express.Router();
const adminRouter = express.Router();

const CATEGORY_SEEDS = [
  { id: 'audio', code: 'AU', name: 'Audio', description: 'Sonido envolvente y equipos para escuchar cada detalle.', accent: '#d9ff57' },
  { id: 'wearables', code: 'WE', name: 'Wearables', description: 'TecnologÃ­a que acompaÃ±a tu ritmo sin estorbarte.', accent: '#8ed8ff' },
  { id: 'hogar', code: 'HO', name: 'Hogar inteligente', description: 'Automatiza tu espacio con piezas discretas y Ãºtiles.', accent: '#ffb56b' },
  { id: 'gaming', code: 'GA', name: 'Gaming', description: 'Equipos precisos para jugar, crear y transmitir.', accent: '#d3a6ff' },
  { id: 'energia', code: 'EN', name: 'EnergÃ­a y accesorios', description: 'Carga, conecta y mantÃ©n todo listo para seguir.', accent: '#7dffc4' },
  { id: 'camaras', code: 'CA', name: 'Cámaras de acción', description: 'Captura cada aventura con imagen estable y resistencia al agua.', accent: '#ff8a5c' }
];

const PRODUCT_NAMES = {
  audio: [],
  wearables: [],
  hogar: [
    ['Cam Mini', 269000, 'CÃ¡mara compacta con visiÃ³n nocturna y audio.'],
    ['Smart Plug', 89000, 'Enchufe inteligente con control por app.'],
    ['Luces RGB', 159000, 'Tira de luz RGB para ambientes personalizados.'],
    ['Sensor Pack', 199000, 'Kit de sensores para puertas y movimiento.'],
    ['Hub Home', 349000, 'Centro de control para dispositivos del hogar.'],
    ['Video Doorbell', 499000, 'Timbre con video, audio y detecciÃ³n de movimiento.'],
    ['Robot Clean', 1290000, 'Robot de limpieza con navegaciÃ³n inteligente.'],
    ['Termostato', 429000, 'Control de temperatura programable desde el celular.'],
    ['Cerradura Smart', 599000, 'Cerradura digital con acceso remoto.'],
    ['Purificador', 899000, 'Purificador de aire con filtro HEPA.']
  ],
  gaming: [
    ['Pad Pro', 299000, 'Control inalÃ¡mbrico con gatillos ajustables.'],
    ['Arcade Stick', 649000, 'Arcade stick de precisiÃ³n para peleas y retro.'],
    ['Headset X', 379000, 'Diadema gaming con micrÃ³fono desmontable.'],
    ['Mouse Vertex', 229000, 'Mouse ultraligero con sensor de alta precisiÃ³n.'],
    ['Teclado K1', 459000, 'Teclado mecÃ¡nico compacto y silencioso.'],
    ['Monitor 27', 1490000, 'Monitor QHD de 27 pulgadas para juego y diseÃ±o.'],
    ['Silla Grid', 899000, 'Silla ergonÃ³mica con soporte lumbar.'],
    ['Capture Link', 399000, 'Tarjeta de captura para streaming en alta definiciÃ³n.'],
    ['Dock Portal', 319000, 'Base de carga y conexiÃ³n para consola portÃ¡til.'],
    ['Streaming Mic', 349000, 'MicrÃ³fono USB para directos y reuniones.']
  ],
  energia: []
};

const DEFAULT_SETTINGS = {
  storeName: 'N1 NEXUS Store',
  tagline: 'TecnologÃ­a seleccionada. Sin ruido.',
  heroTitle: 'TecnologÃ­a que se siente distinta.',
  heroText: 'Una selección breve de audio, wearables, energía, cámaras y desarrollo web para personas que eligen bien.',
  whatsapp: '573205956494',
  currency: 'COP',
  shippingText: 'EnvÃ­os a toda Colombia',
  warrantyText: 'GarantÃ­a de 3, 6 y 12 meses',
  deliveryText: 'Entrega en 1, 8 y 15 dÃ­as',
  email: 'info@n1nexus.com',
  developerName: 'Carlos Andrés Rodríguez Peña',
  developerRole: 'Responsable',
  developerLocation: 'Medellín, Colombia',
  developerPhone: '573205956494',
  footerLegend: 'GRACIAS DIOS * TODO',
  copyrightYear: '2027'
};

const DEFAULT_PORTFOLIO = {
  title: 'Diseños que ya están funcionando',
  subtitle: 'Ejemplos reales de páginas web por tipo de negocio.',
  groups: [
    {
      id: 'restaurantes',
      name: 'Restaurantes',
      items: [
        { label: 'Sabores del Rolo', url: 'https://saboresdelrolo.com/' },
        { label: 'Restaurante demo', url: 'https://software.n1nexus.com/restaurante.php' }
      ]
    },
    {
      id: 'domicilios',
      name: 'Domicilios',
      items: [
        { label: 'Domi San Carlos', url: 'https://domisancarlos.com/' }
      ]
    },
    {
      id: 'barberia',
      name: 'Barberías y belleza',
      items: [
        { label: 'Barbería', url: 'https://software.n1nexus.com/barberia.php' },
        { label: 'Belleza', url: 'https://software.n1nexus.com/belleza.php' }
      ]
    },
    {
      id: 'tecnologia',
      name: 'Tecnología',
      items: [
        { label: 'Tecnología', url: 'https://software.n1nexus.com/tecnologia.php' }
      ]
    },
    {
      id: 'moda',
      name: 'Moda',
      items: [
        { label: 'Moda', url: 'https://software.n1nexus.com/moda.php' }
      ]
    },
    {
      id: 'viveres',
      name: 'Víveres',
      items: [
        { label: 'Víveres', url: 'https://software.n1nexus.com/viveres.php' }
      ]
    },
    {
      id: 'portafolios',
      name: 'Portafolios',
      items: [
        { label: 'Tatuajes', url: 'https://software.n1nexus.com/tatuajes.php' }
      ]
    }
  ]
};

function ensureDirs() {
  for (const dir of [DATA_DIR, STORE_DIR, UPLOAD_DIR]) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function loadJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch { return fallback; }
}

function saveJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

function slugify(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'producto';
}

function money(value) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  }).format(Number(value) || 0);
}

function seedCategories() {
  return CATEGORY_SEEDS.map((category, index) => ({
    ...category,
    slug: category.id,
    order: index + 1,
    active: true,
    image: ''
  }));
}

function applySeedOverrides(products) {
  const overrideFiles = ['seed-redmi.json', 'seed-realme-t200-lite.json', 'seed-qcy-t13-pro.json', 'seed-redmi-buds-8-active.json', 'seed-xiaomi-sound-pocket.json', 'seed-xiaomi-sound-outdoor.json', 'seed-jbl-go-5.json', 'seed-sony-wh-ch520.json', 'seed-jbl-tune-530bt.json', 'seed-soundcore-q20i.json', 'seed-akaso-v50-elite.json', 'seed-akaso-brave-7.json', 'seed-dji-osmo-action-4.json', 'seed-insta360-ace-pro.json', 'seed-gopro-hero10-black.json', 'seed-redmi-watch-6.json', 'seed-cmf-watch-pro-2.json', 'seed-huawei-watch-fit-3.json', 'seed-huawei-watch-gt-6-pro.json', 'seed-samsung-galaxy-watch-ultra2.json', 'seed-huawei-watch-ultimate-2.json', 'seed-google-pixel-watch-5.json', 'seed-1hora-gar322.json', 'seed-xiaomi-67w-gan-charger-2c1a-us.json', 'seed-samsung-25w-power-adapter.json', 'seed-1hora-gar148.json', 'seed-1hora-gar158.json', 'seed-1hora-gar159.json', 'seed-xiaomi-33w-powerbank-integrated-cable.json', 'seed-redmi-20000mah-fast-charge.json', 'seed-ugreen-nexode-100w-20000mah.json', 'seed-anker-zolo-10k-30w.json', 'seed-ugreen-qi2-25w-10000.json', 'seed-xiaomi-magnetic-power-bank-5000.json', 'seed-plan-essential.json', 'seed-plan-start.json', 'seed-plan-pro.json', 'seed-plan-enterprise.json', 'seed-plan-diamante.json', 'seed-plan-saas.json', 'seed-jbl-clip-5.json', 'seed-jbl-flip-7.json', 'seed-jbl-charge-6.json', 'seed-insta360-x4-air.json', 'seed-akaso-360.json'];
  const overrides = [];
  for (const file of overrideFiles) {
    const seedPath = path.join(__dirname, file);
    if (!fs.existsSync(seedPath)) continue;
    const item = loadJson(seedPath, null);
    if (item && item.id) overrides.push(item);
  }
  if (!overrides.length) return products;
  const overrideIds = new Set(overrides.map(item => item.id));
  const overrideSlugs = new Set(overrides.map(item => item.slug));
  const rest = products.filter(product => !overrideIds.has(product.id) && !overrideSlugs.has(product.slug));
  return [...overrides, ...rest];
}

function seedProducts(categories) {
  const now = new Date().toISOString();
  const products = [];
  for (const category of categories) {
    const names = PRODUCT_NAMES[category.id] || [];
    names.forEach((entry, index) => {
      const [name, price, shortDescription] = entry;
      const baseSku = `NX-${category.code}-${String(index + 1).padStart(2, '0')}`;
      const id = `prd_${category.id}_${String(index + 1).padStart(2, '0')}`;
      const variants = [
        {
          id: `${id}_v1`,
          name: index % 2 === 0 ? 'Negro' : 'Grafito',
          sku: `${baseSku}-BK`,
          price,
          stock: 3 + ((index * 3) % 11)
        },
        {
          id: `${id}_v2`,
          name: 'Blanco',
          sku: `${baseSku}-WH`,
          price: price + (index % 3 === 0 ? 10000 : 0),
          stock: 2 + ((index * 5) % 9)
        }
      ];
      products.push({
        id,
        sku: baseSku,
        slug: slugify(name),
        name,
        categoryId: category.id,
        brand: 'NEXUS',
        price,
        compareAtPrice: index % 4 === 0 ? price + 40000 : null,
        shortDescription,
        description: `${shortDescription} Una pieza seleccionada por N1 NEXUS para quienes buscan tecnologÃ­a Ãºtil, bien diseÃ±ada y sin ruido.`,
        specs: [
          { label: 'GarantÃ­a', value: '12 meses' },
          { label: 'EnvÃ­o', value: 'Nacional' },
          { label: 'Estado', value: 'Nuevo' }
        ],
        images: [],
        variants,
        featured: index < 2,
        active: true,
        createdAt: now,
        updatedAt: now
      });
    });
  }
  return applySeedOverrides(products);
}

ensureDirs();

let categories = loadJson(CATEGORIES_PATH, []);
let products = loadJson(PRODUCTS_PATH, []);
let ordersData = loadJson(ORDERS_PATH, { version: 1, nextOrder: 1001, orders: [] });
let settings = loadJson(SETTINGS_PATH, {});
let chatDrafts = loadJson(CHAT_DRAFTS_PATH, {});
let portfolio = loadJson(PORTFOLIO_PATH, DEFAULT_PORTFOLIO);

if (!Array.isArray(categories) || categories.length === 0) {
  categories = seedCategories();
  saveJson(CATEGORIES_PATH, categories);
}
let categoriesChanged = false;
categories = categories.map(category => {
  if (!category.slug) {
    category.slug = slugify(category.name);
    categoriesChanged = true;
  }
  return category;
});
if (categoriesChanged) saveJson(CATEGORIES_PATH, categories);
if (!Array.isArray(products) || products.length === 0) {
  products = seedProducts(categories);
  saveJson(PRODUCTS_PATH, products);
}
if (!ordersData || !Array.isArray(ordersData.orders)) {
  ordersData = { version: 1, nextOrder: 1001, orders: [] };
  saveJson(ORDERS_PATH, ordersData);
}
if (!fs.existsSync(ORDERS_PATH)) saveJson(ORDERS_PATH, ordersData);
settings = { ...DEFAULT_SETTINGS, ...(settings || {}) };
if (!fs.existsSync(SETTINGS_PATH)) saveJson(SETTINGS_PATH, settings);
if (!chatDrafts || typeof chatDrafts !== 'object' || Array.isArray(chatDrafts)) chatDrafts = {};
if (!fs.existsSync(CHAT_DRAFTS_PATH)) saveJson(CHAT_DRAFTS_PATH, chatDrafts);
if (!portfolio || typeof portfolio !== 'object' || !Array.isArray(portfolio.groups)) {
  portfolio = DEFAULT_PORTFOLIO;
  saveJson(PORTFOLIO_PATH, portfolio);
}
if (!fs.existsSync(PORTFOLIO_PATH)) saveJson(PORTFOLIO_PATH, portfolio);

function persistProducts() { saveJson(PRODUCTS_PATH, products); }
function persistCategories() { saveJson(CATEGORIES_PATH, categories); }
function persistOrders() { saveJson(ORDERS_PATH, ordersData); }
function persistSettings() { saveJson(SETTINGS_PATH, settings); }

let orderNotifier = null;

function setOrderNotifier(notifier) {
  orderNotifier = typeof notifier === 'function' ? notifier : null;
}

function notifyOrder(order, event) {
  if (!orderNotifier) return;
  try {
    const result = orderNotifier(order, event);
    if (result && typeof result.catch === 'function') {
      result.catch(error => console.error(`Error notificando pedido ${order.code}: ${error.message}`));
    }
  } catch (error) {
    console.error(`Error notificando pedido ${order.code}: ${error.message}`);
  }
}

function getOrders() {
  return ordersData.orders.slice();
}

function getOrder(value) {
  const target = String(value || '').trim().toLowerCase();
  return ordersData.orders.find(order =>
    order.id === value || String(order.code).toLowerCase() === target
  ) || null;
}

function getChatDraft(number) {
  const num = String(number || '').replace(/\D/g, '');
  if (!num || !chatDrafts[num]) return null;
  const draft = chatDrafts[num];
  if (Date.now() - new Date(draft.updatedAt || 0).getTime() > 2 * 60 * 60 * 1000) {
    delete chatDrafts[num];
    saveJson(CHAT_DRAFTS_PATH, chatDrafts);
    return null;
  }
  return draft;
}

function setChatDraft(number, patch) {
  const num = String(number || '').replace(/\D/g, '');
  if (!num) return null;
  chatDrafts[num] = {
    ...(chatDrafts[num] || {}),
    ...patch,
    number: num,
    updatedAt: new Date().toISOString()
  };
  saveJson(CHAT_DRAFTS_PATH, chatDrafts);
  return chatDrafts[num];
}

function clearChatDraft(number) {
  const num = String(number || '').replace(/\D/g, '');
  if (!num) return;
  delete chatDrafts[num];
  saveJson(CHAT_DRAFTS_PATH, chatDrafts);
}

function categoryById(id) {
  return categories.find(category => category.id === id) || null;
}

function productById(id) {
  return products.find(product => product.id === id) || null;
}

function productBySlug(slug) {
  return products.find(product => product.slug === slug) || null;
}

function productStock(product) {
  return (product.variants || []).reduce((sum, variant) => sum + Math.max(0, Number(variant.stock) || 0), 0);
}

function publicProduct(product) {
  const category = categoryById(product.categoryId);
  const variants = (product.variants || []).map(variant => ({
    id: variant.id,
    name: variant.name,
    nameEn: variant.nameEn || '',
    sku: variant.sku,
    price: Number(variant.price) || product.price,
    stock: Math.max(0, Number(variant.stock) || 0)
  }));
  return {
    id: product.id,
    sku: product.sku,
    slug: product.slug,
    name: product.name,
    nameEn: product.nameEn || '',
    categoryId: product.categoryId,
    categoryName: category ? category.name : '',
    categoryNameEn: category ? (category.nameEn || '') : '',
    brand: product.brand,
    price: Number(product.price) || 0,
    pricePending: Boolean(product.pricePending) || Number(product.price) <= 0,
    stockPending: Boolean(product.stockPending),
    compareAtPrice: product.compareAtPrice || null,
    shortDescription: product.shortDescription,
    shortDescriptionEn: product.shortDescriptionEn || '',
    description: product.description,
    descriptionEn: product.descriptionEn || '',
    highlights: Array.isArray(product.highlights) ? product.highlights : [],
    specs: product.specs || [],
    videos: (Array.isArray(product.videos) ? product.videos : [])
      .map(video => ({
        title: String(video.title || 'Video').trim(),
        url: String(video.url || '').trim(),
        poster: String(video.poster || '').trim()
      }))
      .filter(video => video.url),
    boxContents: Array.isArray(product.boxContents) ? product.boxContents : [],
    warranty: product.warranty || '',
    model: product.model || '',
    sourceUrl: product.sourceUrl || '',
    images: Array.isArray(product.images) ? product.images : [],
    variants,
    stock: productStock(product),
    featured: Boolean(product.featured),
    active: product.active !== false
  };
}

function publicCategories() {
  return categories
    .filter(category => category.active !== false)
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .map(category => ({
      id: category.id,
      slug: category.slug,
      name: category.name,
      nameEn: category.nameEn || '',
      description: category.description,
      descriptionEn: category.descriptionEn || '',
      image: category.image || '',
      accent: category.accent,
      productCount: products.filter(product => product.active !== false && product.categoryId === category.id).length
    }));
}

function orderMessage(order) {
  const lines = order.items.map(item => `- ${item.qty}x ${item.name} (${item.variant}) â€” ${money(item.price * item.qty)}`);
  return `Hola, quiero confirmar el pedido ${order.code}:\n${lines.join('\n')}\nTotal: ${money(order.total)}\nNombre: ${order.customer.name}\nTelÃ©fono: ${order.customer.phone}${order.customer.note ? `\nNota: ${order.customer.note}` : ''}`;
}

function whatsappUrl(order) {
  const phone = String(settings.whatsapp || '').replace(/\D/g, '');
  return `https://wa.me/${phone}?text=${encodeURIComponent(orderMessage(order))}`;
}

function normalizeProductInput(input, existing = null) {
  const name = String(input.name || existing?.name || '').trim();
  if (!name) throw new Error('El nombre del producto es obligatorio');
  const category = categoryById(input.categoryId || existing?.categoryId);
  if (!category) throw new Error('Selecciona una categorÃ­a vÃ¡lida');
  const baseId = existing?.id || `prd_${crypto.randomUUID().slice(0, 8)}`;
  const sku = String(input.sku || existing?.sku || `NX-${category.code}-${Date.now().toString().slice(-5)}`).trim();
  let slug = String(input.slug || existing?.slug || slugify(name)).trim();
  slug = slugify(slug);
  const usedSlug = products.some(product => product.slug === slug && product.id !== baseId);
  if (usedSlug) slug = `${slug}-${Date.now().toString().slice(-4)}`;

  const pricePending = input.pricePending === undefined
    ? Boolean(existing?.pricePending)
    : Boolean(input.pricePending);
  const stockPending = input.stockPending === undefined
    ? Boolean(existing?.stockPending)
    : Boolean(input.stockPending);
  const inputVariants = Array.isArray(input.variants) && input.variants.length
    ? input.variants
    : [{ name: 'EstÃ¡ndar', sku: `${sku}-STD`, price: input.price, stock: input.stock }];

  const variants = inputVariants.map((variant, index) => {
    const variantId = String(variant.id || `${baseId}_v${index + 1}`);
    const existingVariant = (existing?.variants || []).find(item => item.id === variantId);
    return {
      id: variantId,
      name: String(variant.name || `Variante ${index + 1}`).trim(),
      nameEn: String(variant.nameEn || existingVariant?.nameEn || '').trim(),
      sku: String(variant.sku || `${sku}-${index + 1}`).trim(),
      price: pricePending ? 0 : Math.max(0, Number(variant.price) || Number(input.price) || 0),
      stock: stockPending ? 0 : Math.max(0, parseInt(variant.stock, 10) || 0)
    };
  });
  const price = pricePending ? 0 : Math.max(0, Number(input.price) || Math.min(...variants.map(variant => variant.price)) || 0);
  const compareAtPrice = Number(input.compareAtPrice) > 0 ? Number(input.compareAtPrice) : null;

  return {
    id: baseId,
    sku,
    slug,
    name,
    nameEn: String(input.nameEn || existing?.nameEn || '').trim(),
    categoryId: category.id,
    brand: String(input.brand || existing?.brand || 'NEXUS').trim(),
    price,
    pricePending,
    stockPending,
    compareAtPrice,
    shortDescription: String(input.shortDescription || existing?.shortDescription || '').trim().slice(0, 240),
    shortDescriptionEn: String(input.shortDescriptionEn || existing?.shortDescriptionEn || '').trim().slice(0, 240),
    description: String(input.description || existing?.description || '').trim().slice(0, 4000),
    descriptionEn: String(input.descriptionEn || existing?.descriptionEn || '').trim().slice(0, 4000),
    highlights: Array.isArray(input.highlights)
      ? input.highlights.map(item => String(item || '').trim()).filter(Boolean).slice(0, 10)
      : (existing?.highlights || []),
    specs: Array.isArray(input.specs)
      ? input.specs.map(spec => ({ label: String(spec.label || '').trim(), value: String(spec.value || '').trim() })).filter(spec => spec.label && spec.value)
      : (existing?.specs || []),
    videos: Array.isArray(input.videos)
      ? input.videos.map(video => {
        if (typeof video === 'string') return { title: 'Video', url: video.trim(), poster: '' };
        return {
          title: String(video.title || 'Video').trim(),
          url: String(video.url || '').trim(),
          poster: String(video.poster || '').trim()
        };
      }).filter(video => video.url).slice(0, 6)
      : (existing?.videos || []),
    boxContents: Array.isArray(input.boxContents)
      ? input.boxContents.map(item => String(item || '').trim()).filter(Boolean).slice(0, 20)
      : (existing?.boxContents || []),
    warranty: String(input.warranty || existing?.warranty || '').trim(),
    model: String(input.model || existing?.model || '').trim(),
    sourceUrl: String(input.sourceUrl || existing?.sourceUrl || '').trim(),
    images: Array.isArray(input.images)
      ? input.images.map(image => String(image || '').trim()).filter(Boolean).slice(0, 6)
      : (existing?.images || []),
    variants,
    featured: input.featured === undefined ? Boolean(existing?.featured) : Boolean(input.featured),
    active: input.active === undefined ? (existing ? existing.active !== false : true) : Boolean(input.active),
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

function storeUrl(pathname = '/') {
  return `${STORE_PUBLIC_BASE}${pathname}`;
}

function storeWhatsappUrl() {
  const phone = String(settings.whatsapp || '').replace(/\D/g, '');
  return `https://wa.me/${phone}`;
}

function localizedText(item, key, lang) {
  if (!item) return '';
  const english = item[`${key}En`];
  return lang === 'en' && english ? english : (item[key] || '');
}

function localPathFor(lang, pathname) {
  const clean = pathname === '/' ? '' : pathname;
  return lang === 'en' ? `/en${clean}` : (clean || '/');
}

function htmlEscape(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
  }[character]));
}

function publicPageRoutes() {
  return ['/', '/quienes-somos', '/contacto', '/terminos-y-condiciones', '/automatizacion'];
}

function robotsTxt() {
  const rules = [
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /login',
    'Disallow: /api/',
    'Allow: /api/store/'
  ];
  const groups = ['User-agent: *', ...rules];
  const crawlers = [
    'GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-Web',
    'PerplexityBot', 'Google-Extended', 'CCBot', 'Googlebot', 'Bingbot'
  ];
  for (const crawler of crawlers) {
    groups.push('', `User-agent: ${crawler}`, ...rules);
  }
  return [
    ...groups,
    '',
    'Content-Signal: search=yes, ai-train=no',
    '',
    `Sitemap: ${storeUrl('/sitemap.xml')}`,
    ''
  ].join('\n');
}

function llmsText(lang = 'es') {
  const en = lang === 'en';
  const link = pathname => `${STORE_PUBLIC_BASE}${en ? (pathname === '/' ? '/en' : `/en${pathname}`) : pathname}`;
  const lines = [];
  lines.push('# N1 NEXUS');
  lines.push('');
  lines.push(en
    ? '> N1 NEXUS designs websites and online stores, builds AI WhatsApp bots and automates businesses. It also curates physical technology: audio, wearables, power and action cameras. English version of the site.'
    : '> N1 NEXUS diseña páginas web y tiendas online, crea bots de WhatsApp con inteligencia artificial y automatiza negocios. También selecciona tecnología física: audio, wearables, energía y cámaras de acción. Sitio en español (Colombia).');
  lines.push('');
  lines.push(en ? '## Key pages' : '## Páginas clave');
  lines.push(`- [${en ? 'Home' : 'Inicio'}](${link('/')}): ${en ? 'N1 NEXUS store with audio, wearables, power, action cameras and software.' : 'Tienda N1 NEXUS con audio, wearables, energía, cámaras de acción y software.'}`);
  lines.push(`- [${en ? 'About us' : 'Quiénes somos'}](${link('/quienes-somos')}): ${en ? 'N1 NEXUS story, approach and proposal.' : 'Historia, enfoque y propuesta de N1 NEXUS.'}`);
  lines.push(`- [${en ? 'Contact' : 'Contacto'}](${link('/contacto')}): ${en ? 'WhatsApp, email, phone and location.' : 'WhatsApp, correo, teléfono y ubicación.'}`);
  lines.push(`- [${en ? 'Terms and conditions' : 'Términos y condiciones'}](${link('/terminos-y-condiciones')}): ${en ? 'Purchase, shipping, warranty and return conditions.' : 'Condiciones de compra, envíos, garantías y devoluciones.'}`);
  lines.push(`- [${en ? 'Automation' : 'Automatización'}](${link('/automatizacion')}): ${en ? 'Website, AI WhatsApp bot and automation included in any Software plan.' : 'Web, bot de WhatsApp con IA y automatización incluida en cualquier plan de Software.'}`);
  lines.push('');
  lines.push(en ? '## Categories' : '## Categorías');
  for (const category of publicCategories()) {
    const name = localizedText(category, 'name', lang);
    const description = localizedText(category, 'description', lang);
    lines.push(`- [${name}](${link(`/categoria/${category.slug}`)}): ${description || ''} (${category.productCount} ${en ? 'products' : 'productos'})`);
  }
  lines.push('');
  lines.push(en ? '## Contact' : '## Contacto');
  lines.push(`- WhatsApp: ${storeWhatsappUrl()}`);
  lines.push(`- ${en ? 'Email' : 'Correo'}: ${settings.email || ''}`);
  lines.push('');
  return lines.join('\n');
}

function homeMarkdown(lang = 'es') {
  const en = lang === 'en';
  const link = pathname => `${STORE_PUBLIC_BASE}${en ? (pathname === '/' ? '/en' : `/en${pathname}`) : pathname}`;
  const lines = [];
  lines.push(en ? '# N1 NEXUS — Technology that feels different' : '# N1 NEXUS — Tecnología que se siente distinta');
  lines.push('');
  lines.push((en ? settings.heroTextEn : settings.heroText) || (en
    ? 'A short selection of audio, wearables, power, cameras and web development.'
    : 'Una selección breve de audio, wearables, energía, cámaras y desarrollo web.'));
  lines.push('');
  lines.push(en ? '## Categories' : '## Categorías');
  for (const category of publicCategories()) {
    lines.push(`- [${localizedText(category, 'name', lang)}](${link(`/categoria/${category.slug}`)}): ${localizedText(category, 'description', lang) || ''}`);
  }
  const featured = products.filter(product => product.active !== false && product.featured).slice(0, 6);
  if (featured.length) {
    lines.push('');
    lines.push(en ? '## Featured products' : '## Productos destacados');
    for (const product of featured) {
      const price = Number(product.price) > 0 ? `$${Number(product.price).toLocaleString(en ? 'en-US' : 'es-CO')} COP` : (en ? 'Price to be confirmed' : 'Precio por confirmar');
      lines.push(`- [${localizedText(product, 'name', lang)}](${link(`/producto/${product.slug}`)}): ${price}`);
    }
  }
  lines.push('');
  lines.push(en ? '## Pages' : '## Páginas');
  lines.push(`- [${en ? 'About us' : 'Quiénes somos'}](${link('/quienes-somos')})`);
  lines.push(`- [${en ? 'Contact' : 'Contacto'}](${link('/contacto')})`);
  lines.push(`- [${en ? 'Terms and conditions' : 'Términos y condiciones'}](${link('/terminos-y-condiciones')})`);
  lines.push('');
  lines.push(`${en ? 'Contact' : 'Contacto'}: ${settings.email || ''} · WhatsApp ${storeWhatsappUrl()}`);
  lines.push('');
  return lines.join('\n');
}

function sitemapSections() {
  return {
    pages: publicPageRoutes().slice(),
    categories: publicCategories().map(category => `/categoria/${category.slug}`),
    products: products.filter(item => item.active !== false).map(item => `/producto/${item.slug}`)
  };
}

function sitemapEntries(paths) {
  const today = new Date().toISOString().slice(0, 10);
  const entries = [];
  for (const pathname of paths) {
    const esPath = pathname;
    const enPath = pathname === '/' ? '/en' : `/en${pathname}`;
    for (const lang of ['es', 'en']) {
      const loc = storeUrl(lang === 'en' ? enPath : esPath);
      entries.push([
        '  <url>',
        `    <loc>${loc}</loc>`,
        `    <lastmod>${today}</lastmod>`,
        `    <xhtml:link rel="alternate" hreflang="es" href="${storeUrl(esPath)}" />`,
        `    <xhtml:link rel="alternate" hreflang="en" href="${storeUrl(enPath)}" />`,
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${storeUrl(esPath)}" />`,
        '  </url>'
      ].join('\n'));
    }
  }
  return entries;
}

function sitemapSectionXml(paths) {
  const entries = sitemapEntries(paths);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`;
}

function sitemapIndexXml() {
  const today = new Date().toISOString().slice(0, 10);
  const files = ['sitemap-pages.xml', 'sitemap-categories.xml', 'sitemap-products.xml'];
  const entries = files.map(file => [
    '  <sitemap>',
    `    <loc>${storeUrl(`/${file}`)}</loc>`,
    `    <lastmod>${today}</lastmod>`,
    '  </sitemap>'
  ].join('\n'));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</sitemapindex>\n`;
}

function mcpServerCard() {
  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json',
    version: '1.0',
    protocolVersion: '2025-06-18',
    name: 'n1nexus',
    title: 'N1 NEXUS',
    description: 'Catálogo, productos, categorías y datos de contacto de la tienda N1 NEXUS.',
    documentationUrl: storeUrl('/llms.txt'),
    serverInfo: { name: 'n1nexus', title: 'N1 NEXUS', version: '1.0.0' },
    transport: { type: 'streamable-http', endpoint: '/mcp' },
    capabilities: { tools: {} },
    tools: 'dynamic'
  };
}

const SEO_META = {
  es: {
    title: 'N1 NEXUS Store | Tecnología seleccionada',
    description: 'Audio, wearables, energía y cámaras de acción. Una selección breve de tecnología para quienes eligen bien.',
    siteName: 'N1 NEXUS Store',
    inLanguage: 'es-CO'
  },
  en: {
    title: 'N1 NEXUS Store | Curated technology',
    description: 'Audio, wearables, power and action cameras. A short selection of technology for people who choose well.',
    siteName: 'N1 NEXUS Store',
    inLanguage: 'en'
  }
};

const STATIC_PAGE_META = {
  '/quienes-somos': { es: 'Quiénes somos — N1 NEXUS', en: 'About us — N1 NEXUS', type: 'AboutPage' },
  '/contacto': { es: 'Contacto — N1 NEXUS', en: 'Contact — N1 NEXUS', type: 'ContactPage' },
  '/terminos-y-condiciones': { es: 'Términos y condiciones — N1 NEXUS', en: 'Terms and conditions — N1 NEXUS', type: 'WebPage' },
  '/automatizacion': { es: 'Automatización — N1 NEXUS', en: 'Automation — N1 NEXUS', type: 'WebPage' }
};

function agentLinkHeader(lang = 'es') {
  const base = lang === 'en' ? `${STORE_PUBLIC_BASE}/en` : STORE_PUBLIC_BASE;
  return `<${base}/llms.txt>; rel="llms", <${base}/home.md>; rel="alternate"; type="text/markdown"`;
}

function pageMeta(lang, routePath) {
  const meta = SEO_META[lang];
  if (routePath === '/') {
    return { title: meta.title, description: meta.description, type: 'WebPage', inLanguage: meta.inLanguage };
  }
  if (STATIC_PAGE_META[routePath]) {
    const entry = STATIC_PAGE_META[routePath];
    return { title: entry[lang], description: meta.description, type: entry.type, inLanguage: meta.inLanguage };
  }
  const categoryMatch = /^\/categoria\/([^/]+)$/.exec(routePath);
  if (categoryMatch) {
    const found = categories.find(item => item.slug === decodeURIComponent(categoryMatch[1])) || null;
    if (found) {
      return {
        title: `${localizedText(found, 'name', lang)} — N1 NEXUS`,
        description: localizedText(found, 'description', lang) || meta.description,
        type: 'CollectionPage',
        inLanguage: meta.inLanguage
      };
    }
  }
  const productMatch = /^\/producto\/([^/]+)$/.exec(routePath);
  if (productMatch) {
    const found = productBySlug(decodeURIComponent(productMatch[1])) || null;
    if (found && found.active !== false) {
      return {
        title: `${localizedText(found, 'name', lang)} — N1 NEXUS Store`,
        description: localizedText(found, 'shortDescription', lang) || localizedText(found, 'description', lang) || meta.description,
        type: 'Product',
        inLanguage: meta.inLanguage,
        product: found
      };
    }
  }
  return { title: meta.title, description: meta.description, type: 'WebPage', inLanguage: meta.inLanguage };
}

function buildSeoHead(lang, routePath) {
  const meta = pageMeta(lang, routePath);
  const esPath = routePath;
  const enPath = routePath === '/' ? '/en' : `/en${routePath}`;
  const canonical = storeUrl(lang === 'en' ? enPath : esPath);
  return [
    `<title>${htmlEscape(meta.title)}</title>`,
    `<meta name="description" content="${htmlEscape(meta.description)}" />`,
    `<link rel="canonical" href="${canonical}" />`,
    `<link rel="sitemap" type="application/xml" href="${storeUrl('/sitemap.xml')}" />`,
    `<link rel="alternate" hreflang="es" href="${storeUrl(esPath)}" />`,
    `<link rel="alternate" hreflang="en" href="${storeUrl(enPath)}" />`,
    `<link rel="alternate" hreflang="x-default" href="${storeUrl(esPath)}" />`,
    `<meta property="og:type" content="${meta.type === 'Product' ? 'product' : 'website'}" />`,
    `<meta property="og:title" content="${htmlEscape(meta.title)}" />`,
    `<meta property="og:description" content="${htmlEscape(meta.description)}" />`,
    `<meta property="og:url" content="${canonical}" />`,
    `<meta property="og:locale" content="${lang === 'en' ? 'en_US' : 'es_CO'}" />`
  ].join('\n  ');
}

function buildSchema(lang, routePath) {
  const meta = pageMeta(lang, routePath);
  const esPath = routePath;
  const enPath = routePath === '/' ? '/en' : `/en${routePath}`;
  const canonical = storeUrl(lang === 'en' ? enPath : esPath);
  const orgId = `${STORE_PUBLIC_BASE}/#organization`;
  const websiteId = `${STORE_PUBLIC_BASE}/#website`;
  const phone = String(settings.whatsapp || '').replace(/\D/g, '');
  const graph = [
    {
      '@type': 'Organization',
      '@id': orgId,
      name: 'N1 NEXUS',
      url: `${STORE_PUBLIC_BASE}/`,
      email: settings.email || '',
      telephone: `+${phone}`,
      address: { '@type': 'PostalAddress', addressLocality: 'Medellín', addressCountry: 'CO' },
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: settings.email || '',
        telephone: `+${phone}`,
        availableLanguage: ['es', 'en']
      }
    },
    {
      '@type': 'WebSite',
      '@id': websiteId,
      url: storeUrl(lang === 'en' ? '/en' : '/'),
      name: SEO_META[lang].siteName,
      inLanguage: meta.inLanguage,
      publisher: { '@id': orgId }
    },
    {
      '@type': meta.type,
      '@id': `${canonical}#webpage`,
      url: canonical,
      name: meta.title,
      description: meta.description,
      inLanguage: meta.inLanguage,
      isPartOf: { '@id': websiteId }
    }
  ];
  if (meta.product) {
    const product = meta.product;
    const image = (product.images || [])[0];
    const pricePending = Boolean(product.pricePending) || Number(product.price) <= 0;
    graph.push({
      '@type': 'Product',
      '@id': `${canonical}#product`,
      name: localizedText(product, 'name', lang),
      description: localizedText(product, 'description', lang) || localizedText(product, 'shortDescription', lang),
      image: image ? storeUrl(image) : undefined,
      sku: product.sku,
      brand: { '@type': 'Brand', name: product.brand || 'N1 NEXUS' },
      category: localizedText(categoryById(product.categoryId), 'name', lang),
      offers: {
        '@type': 'Offer',
        priceCurrency: settings.currency || 'COP',
        price: Number(product.price) || 0,
        availability: pricePending ? 'https://schema.org/PreOrder' : 'https://schema.org/InStock',
        url: canonical
      }
    });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

let indexHtmlCache = null;
function storePageHtml(lang, routePath) {
  if (!indexHtmlCache) indexHtmlCache = fs.readFileSync(path.join(STORE_DIR, 'index.html'), 'utf8');
  const schema = JSON.stringify(buildSchema(lang, routePath), null, 2);
  return indexHtmlCache
    .replace('<html lang="es">', `<html lang="${lang}">`)
    .replace('<!--seo-head-->', buildSeoHead(lang, routePath))
    .replace('<!--seo-schema-->', `<script type="application/ld+json">\n${schema}\n</script>`);
}

const HTML_PAGE_PATHS = ['/', '/quienes-somos', '/contacto', '/terminos-y-condiciones', '/automatizacion'];
function isHtmlPagePath(pathname) {
  return HTML_PAGE_PATHS.includes(pathname)
    || /^\/categoria\/[^/]+$/.test(pathname)
    || /^\/producto\/[^/]+$/.test(pathname);
}

function prefersEnglish(header) {
  let english = 0;
  let spanish = 0;
  for (const part of String(header || '').split(',')) {
    const segments = part.trim().split(';');
    const code = (segments[0] || '').trim().toLowerCase().split('-')[0];
    if (code !== 'en' && code !== 'es') continue;
    let quality = 1;
    for (const segment of segments.slice(1)) {
      const match = /^\s*q\s*=\s*([0-9.]+)/i.exec(segment);
      if (match) quality = parseFloat(match[1]) || 0;
    }
    if (code === 'en') english = Math.max(english, quality);
    else spanish = Math.max(spanish, quality);
  }
  return english > spanish;
}

function readLangCookie(req) {
  const match = /(?:^|;\s*)nexus_lang=(es|en)/.exec(req.headers.cookie || '');
  return match ? match[1] : null;
}

publicRouter.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const hasEn = req.path === '/en' || req.path.startsWith('/en/');
  const routePath = hasEn ? (req.path.replace(/^\/en/, '') || '/') : req.path;
  if (!isHtmlPagePath(routePath)) return next();
  const cookieLang = readLangCookie(req);
  const detected = cookieLang || (prefersEnglish(req.headers['accept-language']) ? 'en' : 'es');
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  if (detected === 'en' && !hasEn) {
    return res.redirect(302, localPathFor('en', routePath) + query);
  }
  if (cookieLang === 'es' && hasEn) {
    return res.redirect(302, (routePath === '/' ? '/' : routePath) + query);
  }
  next();
});

const AGENT_CACHE = 'public, max-age=3600';

publicRouter.get('/robots.txt', (req, res) => {
  res.set('Cache-Control', AGENT_CACHE);
  res.type('text/plain; charset=utf-8').send(robotsTxt());
});

publicRouter.get('/llms.txt', (req, res) => {
  res.set('Cache-Control', AGENT_CACHE);
  res.type('text/plain; charset=utf-8').send(llmsText('es'));
});

publicRouter.get('/en/llms.txt', (req, res) => {
  res.set('Cache-Control', AGENT_CACHE);
  res.type('text/plain; charset=utf-8').send(llmsText('en'));
});

publicRouter.get('/home.md', (req, res) => {
  res.set('Cache-Control', AGENT_CACHE);
  res.type('text/markdown; charset=utf-8').send(homeMarkdown('es'));
});

publicRouter.get('/en/home.md', (req, res) => {
  res.set('Cache-Control', AGENT_CACHE);
  res.type('text/markdown; charset=utf-8').send(homeMarkdown('en'));
});

function sendSitemapIndex(req, res) {
  res.set('Cache-Control', AGENT_CACHE);
  res.type('application/xml; charset=utf-8').send(sitemapIndexXml());
}

publicRouter.get('/sitemap.xml', sendSitemapIndex);
publicRouter.get(['/sitemap_index.xml', '/sitemap-index.xml'], sendSitemapIndex);

publicRouter.get('/sitemap-pages.xml', (req, res) => {
  res.set('Cache-Control', AGENT_CACHE);
  res.type('application/xml; charset=utf-8').send(sitemapSectionXml(sitemapSections().pages));
});

publicRouter.get('/sitemap-categories.xml', (req, res) => {
  res.set('Cache-Control', AGENT_CACHE);
  res.type('application/xml; charset=utf-8').send(sitemapSectionXml(sitemapSections().categories));
});

publicRouter.get('/sitemap-products.xml', (req, res) => {
  res.set('Cache-Control', AGENT_CACHE);
  res.type('application/xml; charset=utf-8').send(sitemapSectionXml(sitemapSections().products));
});

publicRouter.get('/.well-known/mcp/server-card.json', (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET');
  res.set('Access-Control-Allow-Headers', 'Content-Type');
  res.set('Cache-Control', 'public, max-age=3600');
  res.json(mcpServerCard());
});

function prefersMarkdown(accept) {
  const value = String(accept || '').toLowerCase();
  if (!value) return false;
  const quality = type => {
    const part = value.split(',').map(item => item.trim()).find(item => item.split(';')[0].trim() === type);
    if (!part) return -1;
    const match = /;\s*q=([0-9.]+)/.exec(part);
    return match ? Number(match[1]) : 1;
  };
  const markdown = Math.max(quality('text/markdown'), quality('text/x-markdown'));
  const html = quality('text/html');
  if (markdown <= 0) return false;
  if (html < 0) return true;
  return markdown > html;
}

const SPA_ROUTES = [
  '/', '/categoria/:slug', '/producto/:slug', '/automatizacion', '/quienes-somos', '/contacto', '/terminos-y-condiciones',
  '/en', '/en/', '/en/categoria/:slug', '/en/producto/:slug', '/en/automatizacion', '/en/quienes-somos', '/en/contacto', '/en/terminos-y-condiciones'
];

publicRouter.get(SPA_ROUTES, (req, res) => {
  const hasEn = req.path === '/en' || req.path.startsWith('/en/');
  const lang = hasEn ? 'en' : 'es';
  const routePath = hasEn ? (req.path.replace(/^\/en/, '') || '/') : req.path;
  const accept = String(req.headers.accept || '');
  if (routePath === '/' && prefersMarkdown(accept)) {
    res.set('Vary', 'Accept, Accept-Language, Cookie');
    res.type('text/markdown; charset=utf-8').send(homeMarkdown(lang));
    return;
  }
  res.set('Link', agentLinkHeader(lang));
  res.set('Content-Signal', 'search=yes, ai-train=no');
  res.set('Vary', 'Accept, Accept-Language, Cookie');
  res.type('text/html; charset=utf-8').send(storePageHtml(lang, routePath));
});

publicRouter.get(['/api/store/catalogo', '/api/store/catalog'], (req, res) => {
  res.json({
    settings,
    categories: publicCategories(),
    products: products.filter(product => product.active !== false).map(publicProduct),
    portfolio
  });
});

function getCatalog() {
  return {
    settings,
    categories: publicCategories(),
    products: products.filter(product => product.active !== false).map(publicProduct),
    portfolio
  };
}

function getStoreProduct(value) {
  const product = productById(value) || productBySlug(value);
  return product && product.active !== false ? publicProduct(product) : null;
}

function formatCop(value) {
  return `$${(Number(value) || 0).toLocaleString('es-CO')}`;
}

function buildProductDigest() {
  return getCatalog().products
    .filter(product => product.categoryId !== 'software' && !product.pricePending && product.stock > 0)
    .map(product => {
      const short = String(product.shortDescription || '').replace(/\s+/g, ' ').trim().slice(0, 90);
      return `- ${product.name} | ${product.categoryName} | ${formatCop(product.price)} COP | ${short} | ${productUrl(product)}`;
    })
    .join('\n');
}

function productUrl(product) {
  return `${STORE_PUBLIC_BASE}/producto/${product.slug}`;
}

function createStoreOrder({ customer = {}, items: rawItems, source = 'web' }) {
  const name = String(customer.name || '').trim().slice(0, 80);
  const phone = String(customer.phone || '').replace(/[^\d+()\s-]/g, '').trim().slice(0, 30);
  const note = String(customer.note || '').trim().slice(0, 500);
  if (!name || !phone) {
    const error = new Error('Nombre y telÃ©fono son obligatorios');
    error.statusCode = 400;
    throw error;
  }
  if (!Array.isArray(rawItems) || !rawItems.length) {
    const error = new Error('El carrito estÃ¡ vacÃ­o');
    error.statusCode = 400;
    throw error;
  }

  const merged = new Map();
  for (const raw of rawItems.slice(0, 30)) {
    const product = productById(raw.productId) || productBySlug(raw.productId);
    const variant = product?.variants?.find(item => item.id === raw.variantId);
    const qty = Math.max(1, Math.min(20, parseInt(raw.qty, 10) || 1));
    if (!product || product.active === false || !variant) {
      const error = new Error('Uno de los productos ya no estÃ¡ disponible');
      error.statusCode = 400;
      throw error;
    }
    if (product.pricePending || Number(variant.price) <= 0) {
      const error = new Error(`El precio de ${product.name} (${variant.name}) está por confirmar`);
      error.statusCode = 409;
      throw error;
    }
    const key = `${product.id}:${variant.id}`;
    const current = merged.get(key);
    if (current) current.qty += qty;
    else merged.set(key, { product, variant, qty });
  }

  const items = [];
  for (const entry of merged.values()) {
    if (entry.variant.stock < entry.qty) {
      const error = new Error(`No hay stock suficiente de ${entry.product.name} (${entry.variant.name})`);
      error.statusCode = 409;
      throw error;
    }
    items.push({
      productId: entry.product.id,
      variantId: entry.variant.id,
      sku: entry.variant.sku,
      name: entry.product.name,
      variant: entry.variant.name,
      price: Number(entry.variant.price) || Number(entry.product.price) || 0,
      qty: entry.qty,
      image: (entry.product.images || [])[0] || ''
    });
  }

  const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const code = `PED-${ordersData.nextOrder || 1001}`;
  ordersData.nextOrder = (ordersData.nextOrder || 1001) + 1;
  const order = {
    id: `ord_${crypto.randomUUID().slice(0, 8)}`,
    code,
    customer: { name, phone, note },
    items,
    total,
    status: 'nuevo',
    source: String(source || 'web').slice(0, 20),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  ordersData.orders.unshift(order);
  persistOrders();
  notifyOrder(order, 'created');
  return order;
}

publicRouter.get('/api/store/producto/:slug', (req, res) => {
  const product = getStoreProduct(req.params.slug);
  if (!product) return res.status(404).json({ success: false, message: 'Producto no encontrado' });
  res.json({ success: true, product, settings });
});

publicRouter.post('/api/store/pedidos', (req, res) => {
  try {
    const order = createStoreOrder({
      customer: req.body?.customer,
      items: req.body?.items,
      source: 'web'
    });
    res.json({ success: true, order, whatsappUrl: whatsappUrl(order) });
  } catch (error) {
    res.status(error.statusCode || 400).json({ success: false, message: error.message });
  }
});

adminRouter.get('/api/admin/store/products', (req, res) => {
  res.json({ products, categories });
});

adminRouter.post('/api/admin/store/products', (req, res) => {
  try {
    const product = normalizeProductInput(req.body || {});
    products.push(product);
    persistProducts();
    res.json({ success: true, product });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

adminRouter.put('/api/admin/store/products/:id', (req, res) => {
  const index = products.findIndex(product => product.id === req.params.id);
  if (index < 0) return res.status(404).json({ success: false, message: 'Producto no encontrado' });
  try {
    const product = normalizeProductInput(req.body || {}, products[index]);
    products[index] = product;
    persistProducts();
    res.json({ success: true, product });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

adminRouter.delete('/api/admin/store/products/:id', (req, res) => {
  const index = products.findIndex(product => product.id === req.params.id);
  if (index < 0) return res.status(404).json({ success: false, message: 'Producto no encontrado' });
  products.splice(index, 1);
  persistProducts();
  res.json({ success: true });
});

adminRouter.get('/api/admin/store/categories', (req, res) => res.json({ categories }));

adminRouter.post('/api/admin/store/categories', (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) return res.status(400).json({ success: false, message: 'El nombre es obligatorio' });
  const id = String(req.body?.id || slugify(name));
  if (categoryById(id)) return res.status(400).json({ success: false, message: 'La categorÃ­a ya existe' });
  const category = {
    id,
    slug: slugify(req.body?.slug || name),
    code: String(req.body?.code || name.slice(0, 2)).toUpperCase().slice(0, 4),
    name,
    description: String(req.body?.description || '').trim(),
    accent: String(req.body?.accent || '#d9ff57'),
    image: String(req.body?.image || ''),
    order: categories.length + 1,
    active: req.body?.active !== false
  };
  categories.push(category);
  persistCategories();
  res.json({ success: true, category });
});

adminRouter.put('/api/admin/store/categories/:id', (req, res) => {
  const category = categoryById(req.params.id);
  if (!category) return res.status(404).json({ success: false, message: 'CategorÃ­a no encontrada' });
  if (req.body.name !== undefined) category.name = String(req.body.name).trim();
  if (req.body.slug !== undefined) category.slug = slugify(req.body.slug);
  if (req.body.description !== undefined) category.description = String(req.body.description).trim();
  if (req.body.accent !== undefined) category.accent = String(req.body.accent);
  if (req.body.image !== undefined) category.image = String(req.body.image);
  if (req.body.active !== undefined) category.active = Boolean(req.body.active);
  persistCategories();
  res.json({ success: true, category });
});

adminRouter.delete('/api/admin/store/categories/:id', (req, res) => {
  const index = categories.findIndex(category => category.id === req.params.id);
  if (index < 0) return res.status(404).json({ success: false, message: 'CategorÃ­a no encontrada' });
  if (products.some(product => product.categoryId === req.params.id)) {
    return res.status(409).json({ success: false, message: 'La categorÃ­a tiene productos asociados' });
  }
  categories.splice(index, 1);
  persistCategories();
  res.json({ success: true });
});

adminRouter.get('/api/admin/store/orders', (req, res) => res.json({ orders: ordersData.orders }));

adminRouter.put('/api/admin/store/orders/:id/status', (req, res) => {
  const order = ordersData.orders.find(item => item.id === req.params.id || item.code === req.params.id);
  if (!order) return res.status(404).json({ success: false, message: 'Pedido no encontrado' });
  const next = String(req.body?.status || '');
  const allowed = ['nuevo', 'contactado', 'confirmado', 'cancelado'];
  if (!allowed.includes(next)) return res.status(400).json({ success: false, message: 'Estado invÃ¡lido' });
  if (next === order.status) return res.json({ success: true, order });

  const wasConfirmed = order.status === 'confirmado';
  if (next === 'confirmado' && !wasConfirmed) {
    for (const item of order.items) {
      const product = productById(item.productId);
      const variant = product?.variants?.find(v => v.id === item.variantId);
      if (!variant || variant.stock < item.qty) {
        return res.status(409).json({
          success: false,
          message: `Stock insuficiente para ${item.name} (${item.variant})`
        });
      }
    }
    for (const item of order.items) {
      const product = productById(item.productId);
      const variant = product?.variants?.find(v => v.id === item.variantId);
      variant.stock = Math.max(0, variant.stock - item.qty);
    }
    persistProducts();
  }
  if (next === 'cancelado' && wasConfirmed) {
    for (const item of order.items) {
      const product = productById(item.productId);
      const variant = product?.variants?.find(v => v.id === item.variantId);
      if (variant) variant.stock = (Number(variant.stock) || 0) + item.qty;
    }
    persistProducts();
  }

  order.status = next;
  order.updatedAt = new Date().toISOString();
  persistOrders();
  if (next === 'confirmado' && !wasConfirmed) notifyOrder(order, 'confirmed');
  res.json({ success: true, order });
});

adminRouter.post('/api/admin/store/upload', (req, res) => {
  const dataUrl = String(req.body?.dataUrl || '');
  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/);
  if (!match) return res.status(400).json({ success: false, message: 'Formato de imagen invÃ¡lido' });
  const mime = match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 8 * 1024 * 1024) return res.status(413).json({ success: false, message: 'La imagen supera 8 MB' });
  const ext = mime === 'image/png' ? '.png' : mime === 'image/webp' ? '.webp' : mime === 'image/gif' ? '.gif' : '.jpg';
  const filename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);
  res.json({ success: true, url: `/store/uploads/products/${filename}` });
});

adminRouter.get('/api/admin/store/settings', (req, res) => res.json({ settings }));

adminRouter.put('/api/admin/store/settings', (req, res) => {
  const allowed = ['storeName', 'tagline', 'heroTitle', 'heroText', 'whatsapp', 'currency', 'shippingText', 'warrantyText', 'deliveryText', 'email', 'developerName', 'developerRole', 'developerLocation', 'developerPhone', 'footerLegend', 'copyrightYear'];
  for (const key of allowed) {
    if (req.body?.[key] !== undefined) settings[key] = String(req.body[key]).trim();
  }
  persistSettings();
  res.json({ success: true, settings });
});

module.exports = {
  publicRouter,
  adminRouter,
  settings,
  getCatalog,
  getStoreProduct,
  buildProductDigest,
  storePublicUrl: STORE_PUBLIC_BASE,
  createStoreOrder,
  getOrders,
  getOrder,
  getChatDraft,
  setChatDraft,
  clearChatDraft,
  setOrderNotifier,
  publicDir: STORE_DIR,
  adminPage: path.join(PUBLIC_DIR, 'admin', 'store.html')
};

