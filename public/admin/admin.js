(function () {
  const state = { products: [], categories: [], orders: [], settings: {}, editingProduct: null, images: [], variants: [], search: '' };
  const $ = selector => document.querySelector(selector);
  const $$ = selector => Array.from(document.querySelectorAll(selector));

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]));
  }
  function money(value) {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: state.settings.currency || 'COP', maximumFractionDigits: 0 }).format(Number(value) || 0);
  }
  async function api(url, options = {}) {
    const response = await fetch(url, options);
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success === false) throw new Error(data.message || 'Error de servidor');
    return data;
  }
  function toast(message) {
    const el = $('#saveToast');
    if (el) { el.textContent = message; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 2200); }
  }

  function switchTab(tab) {
    $$('.tabs button').forEach(button => button.classList.toggle('active', button.dataset.tab === tab));
    $$('.panel').forEach(panel => panel.classList.remove('active'));
    const target = document.getElementById(`panel-${tab}`);
    if (target) target.classList.add('active');
  }

  function renderStats() {
    $('#stats').innerHTML = `
      <div class="stat"><b>${state.products.length}</b><span>Productos</span></div>
      <div class="stat"><b>${state.categories.length}</b><span>CategorÃ­as</span></div>
      <div class="stat"><b>${state.orders.filter(order => order.status === 'nuevo').length}</b><span>Pedidos nuevos</span></div>`;
  }

  function categoryName(id) {
    return state.categories.find(category => category.id === id)?.name || 'Sin categorÃ­a';
  }

  function totalStock(product) {
    return (product.variants || []).reduce((sum, variant) => sum + Math.max(0, Number(variant.stock) || 0), 0);
  }

  function renderProducts() {
    const query = state.search.trim().toLowerCase();
    const items = state.products.filter(product => `${product.name} ${product.sku} ${categoryName(product.categoryId)}`.toLowerCase().includes(query));
    $('#productCount').textContent = `${state.products.length} piezas`;
    $('#productsBody').innerHTML = items.map(product => `<tr>
      <td><strong>${esc(product.name)}</strong><small>${esc(product.sku)}</small></td>
      <td>${esc(categoryName(product.categoryId))}</td>
      <td>${money(product.price)}<small>${product.variants?.length || 0} variantes</small></td>
      <td>${totalStock(product)}</td>
      <td><span class="status-pill ${product.active === false ? 'cancelado' : 'confirmado'}">${product.active === false ? 'Inactivo' : 'Activo'}</span></td>
      <td><button class="mini" data-edit-product="${esc(product.id)}" type="button">Editar</button><button class="mini danger" data-delete-product="${esc(product.id)}" type="button">Eliminar</button></td>
    </tr>`).join('') || '<tr><td colspan="6">No hay productos con ese filtro.</td></tr>';
    $$('[data-edit-product]').forEach(button => button.addEventListener('click', () => openProduct(button.dataset.editProduct)));
    $$('[data-delete-product]').forEach(button => button.addEventListener('click', () => deleteProduct(button.dataset.deleteProduct)));
  }

  function renderCategories() {
    $('#categoriesBody').innerHTML = state.categories.map(category => `<tr>
      <td><strong>${esc(category.name)}</strong><small>${esc(category.description || '')}</small></td>
      <td>${esc(category.slug)}</td>
      <td>${state.products.filter(product => product.categoryId === category.id).length}</td>
      <td><span class="status-pill ${category.active === false ? 'cancelado' : 'confirmado'}">${category.active === false ? 'Inactiva' : 'Activa'}</span></td>
      <td><button class="mini" data-edit-category="${esc(category.id)}" type="button">Editar</button><button class="mini danger" data-delete-category="${esc(category.id)}" type="button">Eliminar</button></td>
    </tr>`).join('');
    $$('[data-edit-category]').forEach(button => button.addEventListener('click', () => openCategory(button.dataset.editCategory)));
    $$('[data-delete-category]').forEach(button => button.addEventListener('click', () => deleteCategory(button.dataset.deleteCategory)));
    $('#productCategory').innerHTML = state.categories.map(category => `<option value="${esc(category.id)}">${esc(category.name)}</option>`).join('');
  }

  function renderOrders() {
    const labels = { nuevo: 'Nuevo', contactado: 'Contactado', confirmado: 'Confirmado', cancelado: 'Cancelado' };
    $('#ordersBody').innerHTML = state.orders.map(order => `<tr>
      <td><strong>${esc(order.code)}</strong><small>${new Date(order.createdAt).toLocaleString('es-CO')}</small></td>
      <td><strong>${esc(order.customer.name)}</strong><small>${esc(order.customer.phone)}${order.customer.note ? ` Â· ${esc(order.customer.note)}` : ''}</small></td>
      <td>${money(order.total)}</td>
      <td><span class="status-pill ${esc(order.status)}">${esc(labels[order.status] || order.status)}</span><div class="order-items">${order.items.map(item => `${item.qty}Ã— ${esc(item.name)} (${esc(item.variant)})`).join('<br>')}</div></td>
      <td><div class="order-actions">
        ${order.status !== 'contactado' && order.status !== 'confirmado' ? `<button class="mini" data-order="${esc(order.id)}" data-status="contactado" type="button">Contactado</button>` : ''}
        ${order.status !== 'confirmado' ? `<button class="mini" data-order="${esc(order.id)}" data-status="confirmado" type="button">Confirmar</button>` : ''}
        ${order.status !== 'cancelado' ? `<button class="mini danger" data-order="${esc(order.id)}" data-status="cancelado" type="button">Cancelar</button>` : ''}
      </div></td>
    </tr>`).join('') || '<tr><td colspan="5">AÃºn no hay pedidos.</td></tr>';
    $$('[data-order]').forEach(button => button.addEventListener('click', () => updateOrder(button.dataset.order, button.dataset.status)));
  }

  function renderAll() {
    renderStats(); renderProducts(); renderCategories(); renderOrders();
    $('#settingsForm').innerHTML = Object.entries({
      storeName: 'Nombre de la tienda', tagline: 'Frase corta', heroTitle: 'TÃ­tulo del hero', heroText: 'Texto del hero', whatsapp: 'WhatsApp', currency: 'Moneda', shippingText: 'Texto de envÃ­o', warrantyText: 'Texto de garantÃ­a', deliveryText: 'Tiempo de entrega', email: 'Email', developerName: 'Desarrollador (nombre)', developerRole: 'Rol / Responsable', developerLocation: 'Ubicación principal', developerPhone: 'Teléfono', footerLegend: 'Leyenda del footer', copyrightYear: 'Año de copyright'
    }).map(([key, label]) => key === 'heroText'
      ? `<label>${label}<textarea name="${key}" rows="3">${esc(state.settings[key] || '')}</textarea></label>`
      : `<label>${label}<input name="${key}" value="${esc(state.settings[key] || '')}" /></label>`).join('') + '<button class="primary" type="submit">Guardar ajustes</button><span id="settingsStatus" class="form-status"></span>';
    bindSettings();
  }

  async function loadAll() {
    const [productsData, categoriesData, ordersData, settingsData] = await Promise.all([
      api('/api/admin/store/products'), api('/api/admin/store/categories'), api('/api/admin/store/orders'), api('/api/admin/store/settings')
    ]);
    state.products = productsData.products || [];
    state.categories = categoriesData.categories || [];
    state.orders = ordersData.orders || [];
    state.settings = settingsData.settings || {};
    renderAll();
  }

  function openProduct(id = null) {
    state.editingProduct = id ? state.products.find(product => product.id === id) : null;
    const product = state.editingProduct;
    $('#productModalTitle').textContent = product ? 'Editar producto' : 'Nuevo producto';
    $('#productStatus').textContent = '';
    const form = $('#productForm');
    form.reset();
    form.elements.id.value = product?.id || '';
    form.elements.name.value = product?.name || '';
    form.elements.sku.value = product?.sku || '';
    form.elements.categoryId.value = product?.categoryId || state.categories[0]?.id || '';
    form.elements.brand.value = product?.brand || 'NEXUS';
    form.elements.price.value = product?.price || '';
    form.elements.compareAtPrice.value = product?.compareAtPrice || '';
    form.elements.model.value = product?.model || '';
    form.elements.warranty.value = product?.warranty || '';
    form.elements.sourceUrl.value = product?.sourceUrl || '';
    form.elements.shortDescription.value = product?.shortDescription || '';
    form.elements.description.value = product?.description || '';
    form.elements.highlights.value = (product?.highlights || []).join('\n');
    form.elements.boxContents.value = (product?.boxContents || []).join('\n');
    form.elements.specs.value = (product?.specs || []).map(spec => `${spec.label}: ${spec.value}`).join('\n');
    form.elements.videos.value = (product?.videos || []).map(video => [video.title, video.url, video.poster].filter(Boolean).join(' | ')).join('\n');
    form.elements.pricePending.checked = Boolean(product?.pricePending);
    form.elements.stockPending.checked = Boolean(product?.stockPending);
    form.elements.featured.checked = Boolean(product?.featured);
    form.elements.active.checked = product ? product.active !== false : true;
    state.images = product?.images ? [...product.images] : [];
    state.variants = product?.variants ? product.variants.map(variant => ({ ...variant })) : [{ name: 'EstÃ¡ndar', sku: '', price: product?.price || '', stock: 0 }];
    renderVariants(); renderImages();
    openModal('productModal');
  }

  function renderVariants() {
    const box = $('#variantsBody');
    box.innerHTML = state.variants.map((variant, index) => `<div class="variant-row">
      <input data-variant-field="name" data-index="${index}" value="${esc(variant.name)}" placeholder="Nombre" />
      <input data-variant-field="sku" data-index="${index}" value="${esc(variant.sku)}" placeholder="SKU" />
      <input data-variant-field="price" data-index="${index}" type="number" min="0" value="${esc(variant.price)}" placeholder="Precio" />
      <input data-variant-field="stock" data-index="${index}" type="number" min="0" value="${esc(variant.stock)}" placeholder="Stock" />
      <button class="remove-variant" data-remove-variant="${index}" type="button">Ã—</button>
    </div>`).join('');
    $$('[data-variant-field]').forEach(input => input.addEventListener('input', () => {
      const index = Number(input.dataset.index);
      state.variants[index][input.dataset.variantField] = input.value;
    }));
    $$('[data-remove-variant]').forEach(button => button.addEventListener('click', () => {
      if (state.variants.length <= 1) return;
      state.variants.splice(Number(button.dataset.removeVariant), 1);
      renderVariants();
    }));
  }

  function renderImages() {
    $('#imageList').innerHTML = state.images.map((image, index) => `<div class="image-preview"><img src="${esc(image)}" alt=""><button data-remove-image="${index}" type="button">Ã—</button></div>`).join('');
    $$('[data-remove-image]').forEach(button => button.addEventListener('click', () => {
      state.images.splice(Number(button.dataset.removeImage), 1);
      renderImages();
    }));
  }

  async function saveProduct(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const status = $('#productStatus');
    status.textContent = '';
    const payload = {
      name: form.elements.name.value,
      sku: form.elements.sku.value,
      categoryId: form.elements.categoryId.value,
      brand: form.elements.brand.value,
      price: Number(form.elements.price.value) || 0,
      pricePending: form.elements.pricePending.checked,
      stockPending: form.elements.stockPending.checked,
      compareAtPrice: Number(form.elements.compareAtPrice.value) || null,
      model: form.elements.model.value,
      warranty: form.elements.warranty.value,
      sourceUrl: form.elements.sourceUrl.value,
      shortDescription: form.elements.shortDescription.value,
      description: form.elements.description.value,
      highlights: form.elements.highlights.value.split('\n').map(item => item.trim()).filter(Boolean),
      boxContents: form.elements.boxContents.value.split('\n').map(item => item.trim()).filter(Boolean),
      specs: form.elements.specs.value.split('\n').map(line => line.split(':')).filter(parts => parts.length > 1).map(parts => ({ label: parts.shift().trim(), value: parts.join(':').trim() })),
      videos: form.elements.videos.value.split('\n').map(line => line.split('|').map(part => part.trim())).filter(parts => parts[1]).map(parts => ({ title: parts[0] || 'Video', url: parts[1], poster: parts[2] || '' })),
      featured: form.elements.featured.checked,
      active: form.elements.active.checked,
      images: state.images,
      variants: state.variants.map(variant => ({ ...variant, price: Number(variant.price), stock: Number(variant.stock) }))
    };
    try {
      const id = form.elements.id.value;
      await api(id ? `/api/admin/store/products/${id}` : '/api/admin/store/products', {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      await loadAll();
      closeModal('productModal');
      toast('Producto guardado');
    } catch (error) {
      status.textContent = error.message;
    }
  }

  async function deleteProduct(id) {
    if (!confirm('Â¿Eliminar este producto?')) return;
    try { await api(`/api/admin/store/products/${id}`, { method: 'DELETE' }); await loadAll(); toast('Producto eliminado'); }
    catch (error) { alert(error.message); }
  }

  function openCategory(id = null) {
    const category = id ? state.categories.find(item => item.id === id) : null;
    $('#categoryModalTitle').textContent = category ? 'Editar categorÃ­a' : 'Nueva categorÃ­a';
    $('#categoryStatus').textContent = '';
    const form = $('#categoryForm');
    form.reset();
    form.elements.id.value = category?.id || '';
    form.elements.name.value = category?.name || '';
    form.elements.description.value = category?.description || '';
    form.elements.accent.value = category?.accent || '#d9ff57';
    form.elements.active.checked = category ? category.active !== false : true;
    openModal('categoryModal');
  }

  async function saveCategory(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const id = form.elements.id.value;
    try {
      await api(id ? `/api/admin/store/categories/${id}` : '/api/admin/store/categories', {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: form.elements.name.value, description: form.elements.description.value, accent: form.elements.accent.value, active: form.elements.active.checked })
      });
      await loadAll();
      closeModal('categoryModal');
      toast('CategorÃ­a guardada');
    } catch (error) { $('#categoryStatus').textContent = error.message; }
  }

  async function deleteCategory(id) {
    if (!confirm('Â¿Eliminar esta categorÃ­a?')) return;
    try { await api(`/api/admin/store/categories/${id}`, { method: 'DELETE' }); await loadAll(); toast('CategorÃ­a eliminada'); }
    catch (error) { alert(error.message); }
  }

  async function updateOrder(id, status) {
    try {
      await api(`/api/admin/store/orders/${id}/status`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status })
      });
      await loadAll();
      toast(`Pedido actualizado: ${status}`);
    } catch (error) { alert(error.message); }
  }

  function bindSettings() {
    const form = $('#settingsForm');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const status = $('#settingsStatus');
      try {
        const payload = {};
        for (const el of form.elements) if (el.name) payload[el.name] = el.value;
        await api('/api/admin/store/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        await loadAll();
        toast('Ajustes guardados');
      } catch (error) { if (status) status.textContent = error.message; }
    });
  }

  function openModal(id) { const modal = document.getElementById(id); modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false'); }
  function closeModal(id) { const modal = document.getElementById(id); modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true'); }

  $('#tabs').addEventListener('click', event => {
    const button = event.target.closest('[data-tab]');
    if (button) switchTab(button.dataset.tab);
  });
  $('#newProductBtn').addEventListener('click', () => openProduct());
  $('#newCategoryBtn').addEventListener('click', () => openCategory());
  $('#addVariantBtn').addEventListener('click', () => {
    state.variants.push({ name: '', sku: '', price: '', stock: 0 });
    renderVariants();
  });
  $('#productForm').addEventListener('submit', saveProduct);
  $('#categoryForm').addEventListener('submit', saveCategory);
  $('#productSearch').addEventListener('input', event => { state.search = event.target.value; renderProducts(); });
  $('#imageInput').addEventListener('change', async event => {
    for (const file of Array.from(event.target.files || [])) {
      if (file.size > 8 * 1024 * 1024) { alert('La imagen supera 8 MB'); continue; }
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      try {
        const result = await api('/api/admin/store/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dataUrl, filename: file.name }) });
        state.images.push(result.url);
        renderImages();
      } catch (error) { alert(error.message); }
    }
    event.target.value = '';
  });
  $$('[data-close]').forEach(button => button.addEventListener('click', () => closeModal(button.dataset.close)));
  $$('.modal').forEach(modal => modal.addEventListener('click', event => { if (event.target === modal) closeModal(modal.id); }));
  $('#logoutBtn').addEventListener('click', async () => { try { await fetch('/api/logout', { method: 'POST' }); } catch (e) {} window.location.href = '/login'; });

  loadAll().catch(error => {
    document.body.insertAdjacentHTML('beforeend', `<div style="position:fixed;bottom:20px;left:20px;padding:10px 14px;background:#3a1010;color:#fff;border-radius:8px">${esc(error.message)}</div>`);
  });
})();

