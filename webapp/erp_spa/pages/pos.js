window.sanitizeNumericField = function(input, mode) {
    if (mode === 'integer') {
        input.value = input.value.replace(/[^\d]/g, '');
    } else { // decimal
        let v = input.value.replace(/[^\d.]/g, '');
        const parts = v.split('.');
        if (parts.length > 2) v = parts[0] + '.' + parts.slice(1).join('');
        input.value = v;
    }
};

function posNewSale() {
    state.cart = [];
    state.globalDiscount = 0;
    state.globalDiscountType = 'S/';
    state.posPayments = [];
    state.posInstallments = [];
    state.posCategoryFilter = 'Todos';
    state.posSelectedClient = null;
    state.posProductSearch = '';
    state.posPage = 0;

    const clientIdEl = document.getElementById('pos-client-id');
    if (clientIdEl) clientIdEl.value = '';

    const clientSelectedEl = document.getElementById('pos-client-selected');
    if (clientSelectedEl) clientSelectedEl.classList.add('hidden');

    const clientWrapperEl = document.getElementById('pos-client-wrapper');
    if (clientWrapperEl) clientWrapperEl.classList.remove('hidden');

    const clientSearchEl = document.getElementById('buscadorCliente');
    if (clientSearchEl) clientSearchEl.value = '';

    const productSearchEl = document.getElementById('pos-product-search');
    if (productSearchEl) productSearchEl.value = '';

    updateCartUI();
    renderPOSProductsOnly();
}

async function renderPOS(c) {
    state.posPage = state.posPage || 0;
    state.posCategoryFilter = state.posCategoryFilter || 'Todos';
    state.posProductSearch = state.posProductSearch || '';

    const categoriasBase = await api.getCategorias();
    state.caches.clients  = await api.getEntitiesList();
    state.caches.posProducts = [];

    const categories = ['Todos', ...categoriasBase];
    const categoryPillsHtml = categories.map(cat => `
        <button class="px-4 py-2 rounded-xl font-semibold text-xs transition-all whitespace-nowrap border
            ${state.posCategoryFilter === cat
                ? 'bg-blue-600 text-[#F8FAFC] border-blue-600 shadow-sm shadow-blue-600/10 font-bold pos-cat-btn-active'
                : 'bg-[#1E293B] border-[#334155] text-[#CBD5E1] hover:bg-[#334155] pos-cat-btn'}"
            onclick="window.setPOSCategoryFilter('${cat}')" data-cat="${cat}">
            ${cat}
        </button>
    `).join('');

    c.innerHTML = `
        <div class="flex flex-col lg:flex-row gap-6 h-[calc(100vh-6rem)] relative">
            <div class="flex-1 flex flex-col min-w-0 bg-[#1E293B] rounded-2xl shadow-sm border border-[#334155] overflow-hidden">
                <div class="p-4 border-b border-[#334155] flex flex-col sm:flex-row gap-3 justify-between items-center bg-[#111827]">
                    <div class="flex gap-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0 hide-scrollbar">
                        <button id="btnNuevaVenta" class="bg-blue-600 hover:bg-blue-700 text-[#F8FAFC] px-4 py-2 rounded-xl font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shadow-sm shadow-blue-600/20" onclick="posNewSale()">
                            <i class="bi bi-plus-circle"></i> Nueva Venta
                        </button>
                        <button id="btnCotizar" class="bg-amber-600/20 text-amber-400 hover:bg-amber-600/30 px-4 py-2 rounded-xl font-semibold transition-colors flex items-center gap-2 whitespace-nowrap" onclick="generarCotizacion()">
                            <i class="bi bi-file-earmark-text"></i> Cotizar
                        </button>
                        <button class="bg-[#1E293B] border border-[#334155] text-[#CBD5E1] hover:bg-[#334155] px-4 py-2 rounded-xl font-semibold transition-colors flex items-center gap-2 whitespace-nowrap" onclick="navigate('sales')">
                            <i class="bi bi-clock-history"></i> Historial
                        </button>
                    </div>

                    <div class="relative w-full sm:max-w-xs" id="pos-client-wrapper">
                        <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <i class="bi bi-search text-slate-400"></i>
                        </div>
                        <input type="text" id="buscadorCliente"
                            class="w-full pl-10 pr-4 py-2 rounded-xl border-[#334155] bg-[#1F2937] text-[#F8FAFC] focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none text-sm"
                            placeholder="Buscar cliente..." autocomplete="off">
                        <div id="pos-client-dropdown"
                            class="absolute z-50 w-full mt-1 bg-[#1E293B] rounded-xl shadow-xl border border-[#334155] max-h-60 overflow-y-auto hidden"></div>
                    </div>
                </div>

                <div class="px-5 py-3 border-b border-[#334155] flex flex-col md:flex-row gap-4 items-center justify-between bg-[#111827]/40">
                    <div id="listaCategorias" class="flex gap-2 overflow-x-auto pb-1 w-full md:w-auto hide-scrollbar">
                        ${categoryPillsHtml}
                    </div>
                    <div class="relative w-full md:max-w-xs shrink-0">
                        <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <i class="bi bi-upc-scan text-slate-400"></i>
                        </div>
                        <input type="text" id="pos-product-search" value="${state.posProductSearch}"
                            class="w-full pl-10 pr-4 py-1.5 rounded-xl border-[#334155] bg-[#1F2937] text-[#F8FAFC] focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none text-xs"
                            placeholder="Código de barras, interno o nombre...">
                    </div>
                </div>

                <div class="px-5 py-2.5 border-b border-[#334155] flex items-center gap-3 overflow-x-auto hide-scrollbar" id="pos-sugeridos">
                    <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                        <i class="bi bi-lightbulb-fill text-amber-400"></i> Cargando...
                    </span>
                </div>

                <div class="flex-1 p-5 overflow-y-auto bg-[#111827]/20 custom-scrollbar flex flex-col">
                    <div id="productosContainer" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4 mb-4">
                    </div>
                    <div id="pos-pagination" class="mt-auto flex justify-between items-center pt-4 border-t border-[#334155]">
                        <span id="pos-page-info" class="text-xs text-[#CBD5E1]">Cargando...</span>
                        <div class="flex gap-2">
                            <button id="pos-btn-prev" onclick="window.cambiarPaginaPOS(state.posPage - 1)" class="px-3 py-1.5 rounded-lg border border-[#334155] text-xs text-[#F8FAFC] hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed">Anterior</button>
                            <button id="pos-btn-next" onclick="window.cambiarPaginaPOS(state.posPage + 1)" class="px-3 py-1.5 rounded-lg border border-[#334155] text-xs text-[#F8FAFC] hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed">Siguiente</button>
                        </div>
                    </div>
                </div>
            </div>

            <div id="carritoContainer" class="w-full lg:w-[400px] flex flex-col bg-[#1E293B] rounded-2xl shadow-sm border border-[#334155] overflow-hidden flex-shrink-0">
                <div class="p-4 border-b border-[#334155] bg-[#111827] text-[#F8FAFC]">
                    <div class="flex justify-between items-center mb-3">
                        <h3 class="font-bold text-lg flex items-center gap-2">
                            <i class="bi bi-cart3 text-blue-400"></i> Carrito
                        </h3>
                        <span id="pos-cart-count" class="bg-white/10 px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-sm text-[#F8FAFC]">
                            ${state.cart.length} ítems
                        </span>
                    </div>

                    <input type="hidden" id="pos-client-id">
                    <div id="pos-client-selected" class="hidden bg-[#1E293B]/40 rounded-xl p-3 flex justify-between items-start backdrop-blur-sm border border-[#334155]">
                        <div>
                            <div class="text-[10px] uppercase font-bold tracking-wider text-blue-400 mb-0.5">Cliente Seleccionado</div>
                            <strong id="pos-client-name" class="block leading-tight text-sm text-[#F8FAFC]"></strong>
                            <small id="pos-client-doc" class="text-[#CBD5E1] text-xs"></small>
                        </div>
                        <button class="text-slate-400 hover:text-white transition-colors" onclick="clearClientPOS()">
                            <i class="bi bi-x-lg"></i>
                        </button>
                    </div>
                </div>

                <div class="flex-1 overflow-y-auto p-2 bg-[#111827]/50 custom-scrollbar" id="pos-items"></div>

                <div class="p-5 border-t border-[#334155] bg-[#1E293B]">
                    <div class="space-y-2 text-sm mb-4">
                        <div class="flex justify-between text-[#CBD5E1]">
                            <span>Subtotal</span>
                            <span class="font-semibold text-[#F8FAFC]" id="pos-sub">0.00</span>
                        </div>
                        <div class="flex items-center bg-[#1F2937] rounded-lg p-0.5 border border-[#334155]">
                            <input type="text" inputmode="decimal" id="pos-desc" value="${state.globalDiscount}" min="0"
                            oninput="window.sanitizeNumericField(this, 'decimal')"
                                class="w-16 bg-transparent border-none text-right py-1 text-sm font-semibold text-[#F8FAFC] focus:ring-0">
                            <div class="relative flex items-center">
                                <select id="pos-desc-type" onchange="updGlobalDiscountType(this.value)"
                                    class="bg-transparent border-none py-1 pl-1 pr-6 text-sm font-bold text-blue-400 focus:ring-0 appearance-none cursor-pointer">
                                    <option value="S/" ${state.globalDiscountType === 'S/' ? 'selected' : ''}>S/</option>
                                    <option value="%"  ${state.globalDiscountType === '%'  ? 'selected' : ''}>%</option>
                                </select>
                                <i class="bi bi-chevron-down text-[8px] text-blue-400 absolute right-2 pointer-events-none"></i>
                            </div>
                        </div>
                        <div class="flex justify-between text-[#CBD5E1]">
                            <span>IGV (18%)</span>
                            <span class="font-semibold text-[#F8FAFC]" id="pos-igv">0.00</span>
                        </div>
                        <div class="flex justify-between items-end pt-2 border-t border-[#334155] mt-2">
                            <span class="font-bold text-[#F8FAFC] text-lg">TOTAL</span>
                            <div class="text-right">
                                <span class="font-black text-[#3B82F6] text-2xl" id="pos-tot">0.00</span>
                                <div id="pos-tot-usd" class="text-xs text-slate-400 font-medium hidden"></div>
                            </div>
                        </div>
                    </div>

                    <div class="bg-[#111827] rounded-xl p-3 border border-[#334155] mb-4">
                        <div class="flex justify-between items-center mb-2">
                            <span class="text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Pagos</span>
                            <button class="text-blue-400 hover:bg-blue-600/10 px-2 py-1 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1"
                                    onclick="addPaymentModal()">
                                <i class="bi bi-plus"></i> Agregar
                            </button>
                        </div>
                        <div id="pos-payments-list" class="space-y-1 mb-2"></div>
                        <div class="flex justify-between text-sm font-semibold text-emerald-400 mt-2">
                            <span>Pagado</span><span id="pos-paid" class="text-[#F8FAFC]">0.00</span>
                        </div>
                        <div class="flex justify-between text-sm font-bold text-amber-400 mt-1">
                            <span>Saldo</span><span id="pos-balance" class="text-[#F8FAFC]">0.00</span>
                        </div>
                        <div id="pos-installments-btn" class="hidden mt-3">
                            <button class="w-full py-2 border-2 border-dashed border-amber-500/50 text-amber-400 bg-amber-600/10 hover:bg-amber-600/20 rounded-xl text-sm font-bold transition-colors"
                                    onclick="openInstallmentsModal()">
                                Generar Cuotas (Crédito)
                            </button>
                        </div>
                    </div>

                    <div class="grid grid-cols-[1fr_2fr] gap-2">
                        <select id="pos-doc" class="bg-[#1F2937] border border-[#334155] rounded-xl text-[#F8FAFC] font-semibold focus:ring-2 focus:ring-blue-500">
                            <option>Boleta</option>
                            <option>Factura</option>
                        </select>
                        <button id="btnConfirmarVenta"
                            class="bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-3 px-4 rounded-xl shadow-lg shadow-emerald-500/30 transition-all flex justify-center items-center gap-2"
                            onclick="checkout(false)">
                            <i class="bi bi-check-circle-fill"></i> Emitir
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;

    if (state.posSelectedClient) {
        const client = state.posSelectedClient;
        document.getElementById('pos-client-id').value = client.id;
        document.getElementById('pos-client-name').textContent = client.name;
        document.getElementById('pos-client-doc').textContent = `${client.docType}: ${client.doc}`;
        document.getElementById('pos-client-selected')?.classList.remove('hidden');
        document.getElementById('pos-client-wrapper')?.classList.add('hidden');
    }

    const searchInput = document.getElementById('buscadorCliente');
    const dropdown    = document.getElementById('pos-client-dropdown');
    let searchResults = [];
    let selectedIndex = -1;

    const renderResults = () => {
        if (searchResults.length === 0) {
            dropdown.innerHTML = `<div class="p-4 text-center text-sm text-slate-500">No se encontraron clientes.
                <a href="#" onclick="navigate('entities')" class="text-blue-600 font-semibold hover:underline">Crear nuevo</a></div>`;
        } else {
            dropdown.innerHTML = searchResults.map((cl, i) => `
                <div class="p-3 border-b border-[#334155] last:border-0 cursor-pointer transition-colors flex flex-col
                    ${i === selectedIndex ? 'bg-blue-600/20 text-blue-400' : 'hover:bg-[#334155] text-[#CBD5E1]'}"
                    onclick="selectClientPOS(${cl.idEntidad}, '${(cl.nombreRazonSocial || cl.nombre_RazonSocial || '').replace(/'/g, "\\'")}', '${cl.tipoDocumento}', '${cl.numeroDocumento}')">
                    <strong class="text-sm line-clamp-1 text-[#F8FAFC]">${cl.nombreRazonSocial || cl.nombre_RazonSocial}</strong>
                    <small class="text-xs ${i === selectedIndex ? 'text-blue-400' : 'text-slate-400'}">${cl.tipoDocumento}: ${cl.numeroDocumento}</small>
                </div>
            `).join('');
        }
        dropdown.classList.remove('hidden');
    };

    if (searchInput) {
        searchInput.addEventListener('input', function () {
            const text = this.value.toLowerCase().trim();
            selectedIndex = -1;
            if (text.length < 2) { dropdown.classList.add('hidden'); return; }
            
            searchResults = state.caches.clients.filter(cl =>
                (cl.idTipoEntidad?.nombre === 'CLIENTE' || cl.nombreTipoEntidad === 'CLIENTE') &&
                ((cl.nombreRazonSocial || cl.nombre_RazonSocial || '').toLowerCase().includes(text) ||
                 (cl.numeroDocumento || '').includes(text))
            ).slice(0, 5);
            renderResults();
        });

        searchInput.addEventListener('keydown', function (e) {
            if (dropdown.classList.contains('hidden') || searchResults.length === 0) return;
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                selectedIndex = (selectedIndex + 1) % searchResults.length;
                renderResults();
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                selectedIndex = selectedIndex - 1 < 0 ? searchResults.length - 1 : selectedIndex - 1;
                renderResults();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                const target = selectedIndex >= 0 ? searchResults[selectedIndex] : searchResults[0];
                if (target) selectClientPOS(target.idEntidad, target.nombreRazonSocial || target.nombre_RazonSocial, target.tipoDocumento, target.numeroDocumento);
            } else if (e.key === 'Escape') {
                dropdown.classList.add('hidden');
            }
        });
    }

    document.addEventListener('click', e => {
        if (!e.target.closest('#pos-client-wrapper') && dropdown) dropdown.classList.add('hidden');
    });

    const pSearchInput = document.getElementById('pos-product-search');
    if (pSearchInput) {
        pSearchInput.addEventListener('input', e => {
            clearTimeout(window.posSearchTimeout);
            window.posSearchTimeout = setTimeout(() => {
                state.posPage = 0;
                state.posProductSearch = e.target.value;
                renderPOSProductsOnly();
            }, 300);
        });

        pSearchInput.addEventListener('keypress', async e => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const searchVal = pSearchInput.value.trim();
                if(!searchVal) return;

                const res = await api.getProductsPaginated(0, 2, searchVal, '');
                
                if (res.totalElements === 1) {
                    const productHit = res.content[0];
                    addToCart(productHit.id_producto, productHit);
                    pSearchInput.value = '';
                    state.posProductSearch = '';
                    renderPOSProductsOnly();
                } else {
                    state.posProductSearch = searchVal;
                    state.posPage = 0;
                    renderPOSProductsOnly();
                }
            }
        });
    }

    document.getElementById('pos-desc').addEventListener('change', e => {
        aplicarDescuentoGlobal(e.target.value, null);
    });

    await renderPOSProductsOnly();
    updateCartUI();
}

window.cambiarPaginaPOS = (newPage) => {
    state.posPage = newPage;
    renderPOSProductsOnly();
};

window.setPOSCategoryFilter = (cat) => {
    state.posCategoryFilter = cat;
    state.posPage = 0; 
    document.getElementById('pos-product-search').value = '';
    state.posProductSearch = '';
    
    document.querySelectorAll('#listaCategorias button').forEach(b => {
        if (b.dataset.cat === cat) {
            b.className = 'px-4 py-2 rounded-xl text-xs transition-all whitespace-nowrap border bg-blue-600 text-[#F8FAFC] border-blue-600 shadow-sm shadow-blue-600/10 font-bold pos-cat-btn-active';
        } else {
            b.className = 'px-4 py-2 rounded-xl font-semibold text-xs transition-all whitespace-nowrap border bg-[#1E293B] border-[#334155] text-[#CBD5E1] hover:bg-[#334155] pos-cat-btn';
        }
    });

    renderPOSProductsOnly();
};

async function renderPOSProductsOnly() {
    const container = document.getElementById('productosContainer');
    if (!container) return;

    const pageData = await api.getProductsPaginated(
        state.posPage, 
        15, 
        state.posProductSearch, 
        state.posCategoryFilter === 'Todos' ? '' : state.posCategoryFilter
    );

    state.caches.posProducts = pageData.content || [];

    const startR = pageData.totalElements === 0 ? 0 : (pageData.number * 15) + 1;
    const endR   = Math.min((pageData.number + 1) * 15, pageData.totalElements);

    const info = document.getElementById('pos-page-info');
    const btnPrev = document.getElementById('pos-btn-prev');
    const btnNext = document.getElementById('pos-btn-next');

    if(info) info.textContent = `Mostrando ${startR} - ${endR} de ${pageData.totalElements || 0}`;
    if(btnPrev) btnPrev.disabled = pageData.first;
    if(btnNext) btnNext.disabled = pageData.last;

    container.innerHTML = state.caches.posProducts.map(p => `
        <div class="bg-[#1E293B] rounded-2xl p-4 shadow-sm border border-[#334155]
                    hover:shadow-lg hover:-translate-y-1 transition-all cursor-pointer
                    relative group flex flex-col h-full"
            onclick="addToCart(${p.id_producto})">

            <button
                class="absolute top-3 right-3 w-8 h-8 rounded-full
                    bg-blue-600/20 text-[#3B82F6] flex items-center
                    justify-center opacity-0 group-hover:opacity-100
                    transition-opacity z-10 hover:bg-blue-600
                    hover:text-[#F8FAFC]">
                <i class="bi bi-plus-lg text-sm font-bold"></i>
            </button>

            <div class="w-full aspect-square bg-[#111827] rounded-xl mb-3
                        flex items-center justify-center overflow-hidden">
                ${p.imagen_url
                    ? `<img src="${p.imagen_url}" class="w-full h-full object-cover">`
                    : `<i class="bi bi-box-seam text-slate-500 text-4xl"></i>`
                }
            </div>

            <div class="flex-grow flex flex-col justify-between">
                <h4 class="font-semibold text-[#F8FAFC] text-sm mb-1 line-clamp-2">
                    ${p.nombre_descripcion}
                </h4>
                <div class="mt-auto">
                    <p class="font-black text-[#3B82F6] text-lg">
                        ${window.formatMoney(p.precio_venta)}
                    </p>
                    <div class="text-xs font-medium text-[#CBD5E1] mt-1 flex items-center gap-1">
                        <i class="bi bi-box2"></i>
                        ${p.stock} disp.
                    </div>
                </div>
            </div>
        </div>
    `).join('') || `
        <div class="col-span-full text-center text-slate-400 p-8">
            <i class="bi bi-box-seam text-4xl mb-3 block opacity-50"></i>
            No se encontraron productos en esta categoría o búsqueda.
        </div>
    `;

    const sug = document.getElementById('pos-sugeridos');
    if (sug) {
        const cartCategories = [...new Set(state.cart.map(i => i.product.categoria?.nombreCategoria))];
        const recommended = state.caches.posProducts
            .filter(p => p.stock > 0 && (cartCategories.length === 0 || cartCategories.includes(p.categoria?.nombreCategoria)))
            .slice(0, 3);

        sug.innerHTML = `<span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                            <i class="bi bi-lightbulb-fill text-amber-400"></i> Sugeridos:
                         </span>` + 
            (recommended.length > 0 ? recommended.map(p =>
                `<span class="bg-blue-600/20 text-blue-400 font-semibold px-3 py-1 rounded-full text-xs cursor-pointer hover:bg-blue-600/30 transition-colors"
                    onclick="addToCart(${p.id_producto})">
                    <i class="bi bi-plus"></i> ${p.nombre_descripcion}
                </span>`
            ).join(' ') : '<span class="text-xs text-[#CBD5E1]">Añade productos para ver sugerencias</span>');
    }
}

function calcularSubtotalProducto(item) {
    let p = item.product.precio_venta;

    if (item.priceVariant === 'Mayorista') {
        p = item.product.precio_mayorista || p; 
    } else if (item.priceVariant === 'Distribuidor') {
        p = item.product.precio_distribuidor || p; 
    }

    item.price = p;

    const base = p * item.quantity;
    if (item.discountType === '%') return Math.max(0, base - base * (item.discount / 100));
    return Math.max(0, base - item.discount);
}

async function addToCart(productId, productObj = null) {
    let p = productObj || state.caches.posProducts.find(x => Number(x.id_producto) === Number(productId));
    
    if (!p) {
        try {
            p = await api.getProductById(productId);
        } catch (e) {
            return;
        }
    }

    if (!p || p.stock <= 0) {
        return Swal.fire({
            icon: 'error',
            title: 'Sin stock disponible',
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 2500
        });
    }

    const exist = state.cart.find(i => Number(i.product.id_producto) === Number(p.id_producto));
    if (exist) {
        if (exist.quantity + 1 > p.stock) {
            return Swal.fire({
                icon: 'warning',
                title: 'Stock insuficiente',
                text: `Solo quedan ${p.stock} unidades disponibles`,
                toast: true,
                position: 'top-end',
                showConfirmButton: false,
                timer: 2500
            });
        }
        exist.quantity += 1;
    } else {
        state.cart.push({
            product:      p,
            quantity:     1,
            price:        p.precio_venta,
            priceVariant: 'Minorista',
            discount:     0,
            discountType: 'S/'
        });
    }
    updateCartUI();
}

function updCart(productId, field, value) {
    const item = state.cart.find(i => Number(i.product.id_producto) === Number(productId));
    if (!item) return;

    if (field === 'qty') {
        item.quantity += value;
        if (item.quantity <= 0) {
            state.cart = state.cart.filter(i => Number(i.product.id_producto) !== Number(productId));
        } else if (item.quantity > item.product.stock) {
            item.quantity = item.product.stock;
            Swal.fire({
                icon: 'warning',
                title: 'Stock insuficiente',
                text: `Máximo disponible: ${item.product.stock} unidades`,
                toast: true,
                position: 'top-end',
                showConfirmButton: false,
                timer: 2500
            });
        }
    } else if (field === 'priceVariant') {
        item.priceVariant = value;
    }
    updateCartUI();
}

function aplicarDescuentoProducto(productId, val, type) {
    const item = state.cart.find(i => i.product.id_producto === productId);
    if (!item) return;
    if (val  !== null) item.discount     = parseFloat(val) || 0;
    if (type !== null) item.discountType = type;
    updateCartUI();
}

function aplicarDescuentoGlobal(val, type) {
    if (val  !== null) state.globalDiscount     = parseFloat(val) || 0;
    if (type !== null) state.globalDiscountType = type;
    updateCartUI();
}

function updGlobalDiscountType(type) {
    state.globalDiscountType = type;
    updateCartUI();
}

function selectClientPOS(id, name, docType, doc) {
     state.posSelectedClient = {
        id: id,
        name: name,
        docType: docType,
        doc: doc
    };

    const idInput = document.getElementById('pos-client-id');
    if (idInput) idInput.value = id;

    const nameText = document.getElementById('pos-client-name');
    if (nameText) nameText.textContent = name;

    const docText = document.getElementById('pos-client-doc');
    if (docText) docText.textContent = `${docType}: ${doc}`;

    document.getElementById('pos-client-selected')?.classList.remove('hidden');
    document.getElementById('pos-client-wrapper')?.classList.add('hidden');
    document.getElementById('pos-client-dropdown')?.classList.add('hidden');
}

function clearClientPOS() {
    state.posSelectedClient = null;
    const idInput = document.getElementById('pos-client-id');
    if (idInput) idInput.value = '';
    document.getElementById('pos-client-selected')?.classList.add('hidden');
    document.getElementById('pos-client-wrapper')?.classList.remove('hidden');
    const clientSearchInput = document.getElementById('buscadorCliente');
    if (clientSearchInput) clientSearchInput.value = '';
}

function generarCotizacion() { checkout(true); }

function updateCartUI() {
    const countBadge = document.getElementById('pos-cart-count');
    if (countBadge) countBadge.textContent = `${state.cart.length} ítems`;

    const cont = document.getElementById('pos-items');
    if (!cont) return;

    if (state.cart.length === 0) {
        cont.innerHTML = `
            <div class="flex flex-col items-center justify-center text-slate-500 p-8 h-full">
                <i class="bi bi-cart-x text-5xl mb-4 opacity-50"></i>
                <p class="font-medium text-[#CBD5E1]">El carrito está vacío</p>
                <p class="text-xs mt-1 text-slate-500">Selecciona productos del catálogo</p>
            </div>`;
    } else {
        cont.innerHTML = state.cart.map(i => {
            const itemTotal = window.calcularSubtotalProducto(i);
            return `
            <div class="bg-[#1E293B] rounded-xl p-3 shadow-sm border border-[#334155] mb-2 relative group">
                <button class="absolute -right-2 -top-2 w-6 h-6 bg-red-955 text-red-400 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm hover:bg-red-600 hover:text-[#F8FAFC] z-10"
                        onclick="updCart(${i.product.id_producto}, 'qty', -${i.quantity})" title="Eliminar ítem">
                    <i class="bi bi-x text-sm"></i>
                </button>
                <h5 class="text-sm font-bold text-[#F8FAFC] pr-4 line-clamp-2 leading-tight mb-2">${i.product.nombre_descripcion}</h5>
                <div class="flex justify-between items-center mb-2">
                    <div class="flex items-center gap-1 bg-[#1F2937] p-1 rounded-lg border border-[#334155]">
                        <select onchange="updCart(${i.product.id_producto}, 'priceVariant', this.value)"
                                class="text-xs border-none bg-transparent py-0.5 pl-1 pr-6 text-[#CBD5E1] font-semibold focus:ring-0 cursor-pointer">
                            <option value="Minorista"    ${i.priceVariant === 'Minorista'    ? 'selected' : ''}>Min.</option>
                            <option value="Mayorista"    ${i.priceVariant === 'Mayorista'    ? 'selected' : ''}>May.</option>
                            <option value="Distribuidor" ${i.priceVariant === 'Distribuidor' ? 'selected' : ''}>Dist.</option>
                        </select>
                        <span class="text-xs font-black text-[#3B82F6] pr-1">${formatMoney(i.price)}</span>
                    </div>
                </div>
                <div class="flex justify-between items-end">
                    <div class="flex items-center bg-[#1F2937] rounded-lg p-0.5 border border-[#334155]">
                        <button class="w-7 h-7 flex items-center justify-center text-[#CBD5E1] hover:bg-[#334155] hover:text-[#3B82F6] rounded-md transition-colors"
                            onclick="updCart(${i.product.id_producto}, 'qty', -1)" title="Disminuir cantidad">
                            <i class="bi bi-dash"></i>
                        </button>
                        <input type="text" inputmode="numeric" value="${i.quantity}"
                            class="w-10 text-center bg-transparent border-none text-sm font-bold text-[#F8FAFC] focus:ring-0 focus:outline-none p-0"
                            oninput="this.value = this.value.replace(/[^0-9]/g, '')"
                            onchange="changeCartQuantity(${i.product.id_producto}, this.value)"
                            onkeydown="if(event.key === 'Enter') this.blur()">
                        <button class="w-7 h-7 flex items-center justify-center text-[#CBD5E1] hover:bg-[#334155] hover:text-[#3B82F6] rounded-md transition-colors"
                            onclick="updCart(${i.product.id_producto}, 'qty', 1)" title="Aumentar cantidad">
                            <i class="bi bi-plus"></i>
                        </button>
                    </div>
                    <span class="font-black text-[#F8FAFC] text-base">${formatMoney(itemTotal)}</span>
                </div>
                <div class="mt-2 pt-2 border-t border-[#334155] flex items-center gap-2">
                    <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Desc:</span>
                    <div class="flex items-center bg-[#1F2937] rounded text-xs border border-[#334155] flex-1">
                        <input type="text" inputmode="decimal" value="${i.discount}" min="0" step="1"
                                oninput="window.sanitizeNumericField(this, 'decimal')"
                            onchange="aplicarDescuentoProducto(${i.product.id_producto}, this.value, null)"
                            class="w-full bg-transparent border-none text-right py-0.5 text-[#F8FAFC] font-medium focus:ring-0">
                        <div class="relative flex items-center">
                            <select onchange="aplicarDescuentoProducto(${i.product.id_producto}, null, this.value)"
                                    class="bg-transparent border-none py-0.5 pl-1 pr-5 text-[#CBD5E1] font-bold focus:ring-0 appearance-none cursor-pointer">
                                <option value="S/" ${i.discountType === 'S/' ? 'selected' : ''}>S/</option>
                                <option value="%"  ${i.discountType === '%'  ? 'selected' : ''}>%</option>
                            </select>
                            <i class="bi bi-chevron-down text-[8px] text-slate-400 absolute right-1.5 pointer-events-none"></i>
                        </div>
                    </div>
                </div>
            </div>`;
        }).join('');
    }

    const sub = state.cart.reduce((s, i) => s + window.calcularSubtotalProducto(i), 0);

    if (state.globalDiscountType === 'S/' && state.globalDiscount > sub) {
        state.globalDiscount = sub;
        const descInput = document.getElementById('pos-desc');
        if (descInput) descInput.value = state.globalDiscount;
    }

    const gd      = state.globalDiscountType === '%' ? sub * (state.globalDiscount / 100) : state.globalDiscount;
    const subDesc = Math.max(0, sub - gd);
    const igv     = subDesc * 0.18;
    const tot     = subDesc + igv;

    document.getElementById('pos-sub').textContent = formatMoney(sub);
    document.getElementById('pos-igv').textContent = formatMoney(igv);
    document.getElementById('pos-tot').textContent = formatMoney(tot);

    const usdEl = document.getElementById('pos-tot-usd');
    if (usdEl) {
        if (state.displayCurrency === 'USD') {
            usdEl.innerHTML = `&approx; ${formatUSD(tot)} USD`;
            usdEl.classList.remove('hidden');
        } else {
            usdEl.classList.add('hidden');
        }
    }

    const totalPaid = state.posPayments.reduce((s, p) => s + p.amount, 0);
    const balance   = Math.max(0, tot - totalPaid);

    document.getElementById('pos-paid').textContent    = formatMoney(totalPaid);
    document.getElementById('pos-balance').textContent = formatMoney(balance);

    const payList = document.getElementById('pos-payments-list');
    payList.innerHTML = state.posPayments.map((p, idx) => `
        <div class="flex justify-between items-center text-xs bg-[#1F2937] p-1.5 rounded-lg border border-[#334155]">
            <span class="font-medium text-[#CBD5E1]">${p.method}</span>
            <div class="flex items-center gap-2">
                <span class="font-bold text-[#F8FAFC]">${formatMoney(p.amount)}</span>
                <button onclick="removePayment(${idx})"
                        class="text-red-400 hover:text-red-500 hover:bg-red-500/10 p-1 rounded transition-colors">
                    <i class="bi bi-x"></i>
                </button>
            </div>
        </div>
    `).join('');

    if (balance > 0 && tot > 0) {
        document.getElementById('pos-installments-btn').classList.remove('hidden');
    } else {
        document.getElementById('pos-installments-btn').classList.add('hidden');
    }
}

async function addPaymentModal() {
    const tot     = parseFloat(document.getElementById('pos-tot').textContent.replace(/[^\d.-]/g, ''));
    const paid    = state.posPayments.reduce((s, p) => s + p.amount, 0);
    const pending = Math.max(0, tot - paid);

    const metodos = await api.getPaymentMethods();
    const optionsHtml = metodos.length > 0
        ? metodos.map(m => `<option value="${m.idMetodoPago}" data-nombre="${m.nombre}">${m.nombre}</option>`).join('')
        : `<option value="1" data-nombre="Efectivo">Efectivo</option>`;

    showModal(`
        <div class="p-6">
            <div class="flex justify-between items-center mb-6">
                <h3 class="text-xl font-bold text-slate-900">Agregar Pago</h3>
                <button class="text-slate-400 hover:text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg p-2 transition-colors"
                        onclick="closeModal(event)"><i class="bi bi-x-lg"></i></button>
            </div>
            <div class="space-y-4">
                <div>
                    <label class="block text-sm font-semibold text-slate-700 mb-1">Método de Pago</label>
                    <select id="pay-method" class="w-full rounded-xl border-slate-200 bg-slate-50 focus:border-blue-500 focus:ring-blue-500 py-2.5">
                        ${optionsHtml}
                    </select>
                </div>
                <div>
                    <label class="block text-sm font-semibold text-slate-700 mb-1">Monto (S/)</label>
                    <input type="text" inputmode="decimal" id="pay-amount"
                        oninput="window.sanitizeNumericField(this, 'decimal')"
                        class="w-full rounded-xl border-slate-200 bg-slate-50 focus:border-blue-500 focus:ring-blue-500 py-2.5 font-bold text-lg text-blue-600"
                        value="${pending.toFixed(2)}">
                </div>
            </div>
            <div class="flex justify-end mt-6 gap-3">
                <button class="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 transition-colors"
                        onclick="closeModal()">Cancelar</button>
                <button class="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold shadow-md shadow-blue-600/20 hover:bg-blue-700 transition-colors"
                        onclick="confirmAddPayment()">Guardar Pago</button>
            </div>
        </div>
    `, 'max-w-md');
}

function confirmAddPayment() {
    const select = document.getElementById('pay-method');
    const a      = parseFloat(document.getElementById('pay-amount').value);
    if (a > 0) {
        state.posPayments.push({
            idMetodoPago: parseInt(select.value),
            method:       select.options[select.selectedIndex].dataset.nombre,
            amount:       a
        });
        closeModal();
        updateCartUI();
    }
}

function removePayment(idx) {
    state.posPayments.splice(idx, 1);
    updateCartUI();
}

function openInstallmentsModal() {
    const tot     = parseFloat(document.getElementById('pos-tot').textContent.replace(/[^\d.-]/g, ''));
    const paid    = state.posPayments.reduce((s, p) => s + p.amount, 0);
    const pending = Math.max(0, tot - paid);

    showModal(`
        <div class="p-6">
            <div class="flex justify-between items-center mb-6">
                <h3 class="text-xl font-bold text-slate-900">Generar Cuotas</h3>
                <button class="text-slate-400 hover:text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg p-2 transition-colors"
                        onclick="closeModal(event)"><i class="bi bi-x-lg"></i></button>
            </div>
            <div class="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-4">
                <p class="text-amber-800 text-sm font-medium">Saldo a financiar:
                    <strong class="text-amber-900 text-lg ml-1">${window.formatMoney(pending)}</strong>
                </p>
            </div>
            <div class="grid grid-cols-2 gap-4 mb-4">
                <div>
                    <label class="block text-sm font-semibold text-slate-700 mb-1">Número de Cuotas</label>
                    <input type="text" inputmode="numeric" id="inst-count"
                        oninput="window.sanitizeNumericField(this, 'integer')"
                        class="w-full rounded-xl border-slate-200 bg-slate-50 focus:border-blue-500 focus:ring-blue-500 py-2.5"
                        value="1" min="1">
                </div>
                <div>
                    <label class="block text-sm font-semibold text-slate-700 mb-1">Frecuencia</label>
                    <select id="inst-freq"
                        class="w-full rounded-xl border-slate-200 bg-slate-50 focus:border-blue-500 focus:ring-blue-500 py-2.5">
                        <option value="30">Mensual (30 días)</option>
                        <option value="15">Quincenal (15 días)</option>
                        <option value="7">Semanal (7 días)</option>
                    </select>
                </div>
            </div>
            <button class="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-3 rounded-xl transition-colors mb-4"
                    onclick="generateInstallments()">
                <i class="bi bi-calculator"></i> Calcular Cuotas
            </button>
            <div id="inst-preview" class="max-h-60 overflow-y-auto custom-scrollbar border border-slate-100 rounded-xl"></div>
            <div class="flex justify-end mt-6 gap-3">
                <button class="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold shadow-md shadow-blue-600/20 hover:bg-blue-700 transition-colors"
                        onclick="confirmInstallments()">Confirmar Cuotas</button>
            </div>
        </div>
    `, 'max-w-md');
}

function generateInstallments() {
    const tot     = parseFloat(document.getElementById('pos-tot').textContent.replace(/[^\d.-]/g, ''));
    const paid    = state.posPayments.reduce((s, p) => s + p.amount, 0);
    const pending = Math.max(0, tot - paid);
    const count   = parseInt(document.getElementById('inst-count').value);
    const freq    = parseInt(document.getElementById('inst-freq').value);

    state.posInstallments = [];
    const amountPerInst = pending / count;
    let baseDate = new Date();

    for (let i = 1; i <= count; i++) {
        baseDate.setDate(baseDate.getDate() + freq);
        state.posInstallments.push({
            dueDate: baseDate.toISOString().split('T')[0],
            amount:  amountPerInst
        });
    }

    document.getElementById('inst-preview').innerHTML = `
        <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 text-slate-500 sticky top-0">
                <tr>
                    <th class="p-2 font-semibold">N°</th>
                    <th class="p-2 font-semibold">Vencimiento</th>
                    <th class="p-2 font-semibold text-right">Monto (S/)</th>
                </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
                ${state.posInstallments.map((x, i) => `
                <tr class="hover:bg-slate-50">
                    <td class="p-2 text-slate-400 font-medium">${i + 1}</td>
                    <td class="p-2">
                        <input type="date" value="${x.dueDate}"
                               onchange="state.posInstallments[${i}].dueDate = this.value"
                               class="text-sm rounded border-slate-200 py-1 px-2 focus:ring-blue-500 focus:border-blue-500">
                    </td>
                    <td class="p-2 text-right">
                        <input type="text" inputmode="decimal" value="${x.amount.toFixed(2)}"
                                oninput="window.sanitizeNumericField(this, 'decimal')"
                               onchange="state.posInstallments[${i}].amount = parseFloat(this.value) || 0"
                               class="text-sm rounded border-slate-200 py-1 px-2 text-right w-24 focus:ring-blue-500 focus:border-blue-500 font-bold text-slate-700">
                    </td>
                </tr>`).join('')}
            </tbody>
        </table>`;
}

function confirmInstallments() {
    closeModal();
    Swal.fire({ icon: 'success', title: 'Cuotas generadas', toast: true, position: 'top-end', showConfirmButton: false, timer: 3000 });
}

async function checkout(isProforma) {
    if (state.cart.length === 0)
        return Swal.fire({ icon: 'error', title: 'Carrito vacío', text: 'El carrito está vacío' });

    const clientId = state.posSelectedClient?.id || null;
    if (!clientId && !isProforma)
        return Swal.fire({ icon: 'error', title: 'Cliente requerido', text: 'Debe seleccionar un cliente.' });

    const tot  = parseFloat(document.getElementById('pos-tot').textContent.replace(/[^\d.-]/g, ''));
    const sub  = parseFloat(document.getElementById('pos-sub').textContent.replace(/[^\d.-]/g, ''));

    const gd = state.globalDiscountType === '%'
        ? sub * (state.globalDiscount / 100)
        : (state.globalDiscount || 0);

    // ── Lógica exclusiva para COTIZAR (no toca Base de Datos) ──
    if (isProforma) {
        const clienteInfo = state.posSelectedClient;
        const reciboData = {
            tipoDoc: 'COTIZACIÓN',
            serie: 'COT-' + Math.floor(100000 + Math.random() * 900000), // Correlativo temporal para vista
            fecha: new Date().toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' }),
            clienteNombre: clienteInfo ? clienteInfo.name : 'Cliente General',
            clienteDoc: clienteInfo ? `${clienteInfo.docType}: ${clienteInfo.doc}` : '-',
            items: state.cart.map(item => ({
                nombre: item.product.nombre_descripcion,
                cantidad: item.quantity,
                precioUnitario: item.price,
                subtotal: window.calcularSubtotalProducto(item)
            })),
            subtotal: sub,
            descuento: gd,
            igv: tot - (sub - gd),
            total: tot,
            pagos: [] // Las proformas no llevan registro de pago
        };

        window.imprimirComprobantePOS('A4', reciboData);
        
        await Swal.fire({
            icon: 'success',
            title: 'Cotización Generada',
            text: 'El documento se ha preparado para imprimir.',
            confirmButtonColor: '#10B981',
            customClass: { popup: 'rounded-2xl' }
        });

        // Limpiamos el carrito, los descuentos y el cliente seleccionado
        posNewSale(); 
        return; 
    }

    // ── Lógica normal para VENDER ──
    let finalPayments = [...state.posPayments];
    if (finalPayments.length === 0 && state.posInstallments.length === 0) {
        finalPayments.push({ idMetodoPago: 1, method: 'Efectivo', amount: tot });
    }

    const totalPagado = finalPayments.reduce((s, p) => s + p.amount, 0);
    const totalCuotas = state.posInstallments.reduce((s, c) => s + c.amount, 0);
    const totalCubierto = totalPagado + totalCuotas;

    if (Math.abs(tot - totalCubierto) > 0.05) {
        return Swal.fire({ 
            icon: 'warning', 
            title: 'Montos descuadrados', 
            text: `El total es ${window.formatMoney(tot)}, pero los pagos y cuotas suman ${window.formatMoney(totalCubierto)}.` 
        });
    }

    const venta = {
        idCliente:        parseInt(clientId) || null,
        idUsuario:        state.user ? state.user.idUsuario : null,
        idEstadoVenta:    6, 
        tipoComprobante:  document.getElementById('pos-doc').value,
        serieCorrelativa: null,
        total:            tot,
        subtotal:         sub,
        descuentoGlobal:  gd,
        fechaEmision:    null, 

        detallesVentasList: state.cart.map(item => {
            const baseTotal = item.price * item.quantity;
            const discountAmount = item.discountType === '%' 
                                     ? baseTotal * (item.discount / 100) 
                                     : (item.discount || 0);

            return {
                idProducto:        item.product.id_producto,
                idLote:            (item.product.maneja_lote && item.product.lote?.id_lote) 
                                     ? item.product.lote.id_lote 
                                     : null,
                cantidad:          item.quantity,
                precioUnitario:    item.price,
                descuentoProducto: discountAmount,
                subTotal:          window.calcularSubtotalProducto(item)
            };
        }),

        pagosList: finalPayments.map(p => ({
            idMetodoPago:   p.idMetodoPago || 1,
            montoTotal:     p.amount,
            referenciaPago: `POS - ${p.method}`
        })),

        cuotasList: state.posInstallments.map((c, i) => ({
            numeroCuota:      i + 1,
            fechaVencimiento: c.dueDate,
            monto:            c.amount,
            idEstadoCuota:    9
        }))
    };

    try {
        const res = await api.saveSale(venta); 

        const clienteInfo = state.posSelectedClient;
        const reciboData = {
            tipoDoc: venta.tipoComprobante.toUpperCase(),
            serie: res?.serieCorrelativa || res?.serie_correlativa || 'S/N',
            fecha: new Date().toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' }),
            clienteNombre: clienteInfo ? clienteInfo.name : 'Cliente Mostrador',
            clienteDoc: clienteInfo ? `${clienteInfo.docType}: ${clienteInfo.doc}` : '-',
            items: state.cart.map(item => ({
                nombre: item.product.nombre_descripcion,
                cantidad: item.quantity,
                precioUnitario: item.price,
                subtotal: window.calcularSubtotalProducto(item)
            })),
            subtotal: sub,
            descuento: gd,
            igv: tot - (sub - gd),
            total: tot,
            pagos: finalPayments
        };

        Swal.fire({
            icon: 'success',
            title: 'Venta Procesada',
            text: res.message || 'La venta se registró correctamente. ¿Deseas imprimir el comprobante?',
            showDenyButton: true,
            showCancelButton: true,
            confirmButtonText: '<i class="bi bi-printer"></i> Imprimir A4',
            denyButtonText: '<i class="bi bi-receipt"></i> Imprimir Ticket',
            cancelButtonText: 'No imprimir',
            confirmButtonColor: '#2563EB',
            denyButtonColor: '#059669',
            customClass: { popup: 'rounded-2xl' }
        }).then((result) => {
            if (result.isConfirmed) {
                window.imprimirComprobantePOS('A4', reciboData);
            } else if (result.isDenied) {
                window.imprimirComprobantePOS('TICKET', reciboData);
            }
            posNewSale(); // Vaciamos para el próximo cliente
        });
    } catch (err) {
        Swal.fire({
            icon: 'error',
            title: 'Error al procesar la venta',
            text: err.message || 'Verifique la consola del servidor.',
            customClass: { popup: 'rounded-2xl' }
        });
    }
}

// ==========================================
// IMPRESIÓN DE COMPROBANTE POS (A4 / TICKET TÉRMICO)
// ==========================================
window.imprimirComprobantePOS = (formato, data) => {
    const printIframe = document.createElement('iframe');
    printIframe.style.position = 'absolute';
    printIframe.style.width = '0px';
    printIframe.style.height = '0px';
    printIframe.style.border = 'none';
    document.body.appendChild(printIframe);

    const iframeDoc = printIframe.contentWindow.document;
    iframeDoc.open();

    if (formato === 'A4') {
        iframeDoc.write(generarHtmlA4(data));
    } else {
        iframeDoc.write(generarHtmlTicket(data));
    }

    iframeDoc.close();

    setTimeout(() => {
        printIframe.contentWindow.focus();
        printIframe.contentWindow.print();
        setTimeout(() => document.body.removeChild(printIframe), 1000);
    }, 300);
};

function generarHtmlA4(data) {
    const EMPRESA = {
        razonSocial: 'DELGADO E.I.R.L.',
        ruc: '20601234567',
        direccion: 'Av. Industrial 123, Trujillo - Perú'
    };

    const filasHtml = data.items.map((it, idx) => `
        <tr>
            <td style="color:#94a3b8;font-size:11px;">${idx + 1}</td>
            <td>${it.nombre}</td>
            <td style="text-align:center;">${it.cantidad}</td>
            <td style="text-align:right;">${formatMoney(it.precioUnitario)}</td>
            <td style="text-align:right;font-weight:600;">${formatMoney(it.subtotal)}</td>
        </tr>
    `).join('');

    const footerText = data.tipoDoc === 'COTIZACIÓN' 
        ? "Documento informativo. No tiene valor tributario. Cotización válida por 15 días."
        : "Representación auxiliar del comprobante de venta. Documento generado por sistema.";

    return `
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <title>${data.tipoDoc} ${data.serie}</title>
            <style>
                @media print {
                    @page { margin: 0; size: A4 portrait; }
                    body { padding: 1.2cm; }
                    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                }
                * { box-sizing: border-box; }
                body { font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; background: #fff; margin: 0; padding: 30px; }
                .doc-container { max-width: 700px; margin: 0 auto; }
                .doc-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 4px solid #2563eb; padding-bottom: 16px; margin-bottom: 24px; }
                .doc-brand { font-size: 22px; font-weight: 900; color: #1d4ed8; margin: 0; }
                .doc-sub { font-size: 11px; color: #64748b; margin: 3px 0 0 0; }
                .doc-badge { text-align: right; border: 2px solid #1e293b; border-radius: 8px; padding: 8px 16px; }
                .doc-badge p:first-child { font-size: 11px; font-weight: 700; text-transform: uppercase; color: #475569; margin: 0; }
                .doc-badge p:last-child { font-size: 16px; font-weight: 900; font-family: monospace; color: #0f172a; margin: 2px 0 0 0; }
                .doc-meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; font-size: 13px; }
                .label { font-size: 10px; text-transform: uppercase; font-weight: 700; color: #94a3b8; margin: 0 0 2px 0; }
                .value { font-weight: 600; color: #1e293b; margin: 0; }
                .small { font-size: 11px; color: #64748b; margin: 2px 0 0 0; }
                .right { text-align: right; }
                table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 16px; }
                thead th { background-color: #f1f5f9; color: #475569; padding: 8px; text-transform: uppercase; font-size: 10px; font-weight: 700; text-align: left; border-bottom: 2px solid #cbd5e1; }
                tbody td { padding: 8px; border-bottom: 1px solid #e2e8f0; color: #334155; }
                .doc-totales { display: flex; justify-content: flex-end; margin-top: 8px; }
                .doc-totales-box { width: 240px; font-size: 13px; }
                .doc-totales-row { display: flex; justify-content: space-between; color: #64748b; padding: 2px 0; }
                .doc-totales-final { display: flex; justify-content: space-between; font-weight: 900; font-size: 17px; color: #0f172a; border-top: 2px solid #1e293b; padding-top: 6px; margin-top: 6px; }
                .doc-pagos { margin-top: 14px; font-size: 12px; color: #64748b; }
                .doc-footer { text-align: center; font-size: 10px; color: #94a3b8; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 10px; }
            </style>
        </head>
        <body>
            <div class="doc-container">
                <div class="doc-header">
                    <div>
                        <p class="doc-brand">${EMPRESA.razonSocial}</p>
                        <p class="doc-sub">RUC: ${EMPRESA.ruc}</p>
                        <p class="doc-sub">${EMPRESA.direccion}</p>
                    </div>
                    <div class="doc-badge">
                        <p>${data.tipoDoc}</p>
                        <p>${data.serie}</p>
                    </div>
                </div>
                <div class="doc-meta-grid">
                    <div>
                        <p class="label">Cliente</p>
                        <p class="value">${data.clienteNombre}</p>
                        <p class="small">${data.clienteDoc}</p>
                    </div>
                    <div class="right">
                        <p class="label">Fecha de Emisión</p>
                        <p class="value">${data.fecha}</p>
                    </div>
                </div>
                <table>
                    <thead>
                        <tr><th>#</th><th>Descripción</th><th style="text-align:center;">Cant.</th><th style="text-align:right;">P. Unit.</th><th style="text-align:right;">Importe</th></tr>
                    </thead>
                    <tbody>${filasHtml}</tbody>
                </table>
                <div class="doc-totales">
                    <div class="doc-totales-box">
                        <div class="doc-totales-row"><span>Subtotal</span><span>${formatMoney(data.subtotal)}</span></div>
                        ${data.descuento > 0 ? `<div class="doc-totales-row"><span>Descuento</span><span>-${formatMoney(data.descuento)}</span></div>` : ''}
                        <div class="doc-totales-row"><span>IGV (18%)</span><span>${formatMoney(data.igv)}</span></div>
                        <div class="doc-totales-final"><span>TOTAL</span><span>${formatMoney(data.total)}</span></div>
                    </div>
                </div>
                <div class="doc-pagos">
                    ${data.pagos.map(p => `<div>${p.method}: ${formatMoney(p.amount)}</div>`).join('')}
                </div>
                <p class="doc-footer">${footerText}</p>
            </div>
        </body>
        </html>
    `;
}

function generarHtmlTicket(data) {
    const EMPRESA_NOMBRE = 'DELGADO E.I.R.L.';
    const EMPRESA_RUC = '20601234567';

    const filasHtml = data.items.map(it => `
        <div class="ticket-item">
            <div class="ticket-item-nombre">${it.nombre}</div>
            <div class="ticket-item-detalle">
                <span>${it.cantidad} x ${formatMoney(it.precioUnitario)}</span>
                <span>${formatMoney(it.subtotal)}</span>
            </div>
        </div>
    `).join('');

    return `
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <title>Ticket ${data.serie}</title>
            <style>
                @media print {
                    @page { size: 80mm auto; margin: 0; }
                    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                }
                * { box-sizing: border-box; }
                body {
                    font-family: 'Courier New', monospace;
                    width: 80mm;
                    margin: 0;
                    padding: 6px 8px;
                    color: #000;
                    font-size: 12px;
                    line-height: 1.35;
                }
                .center { text-align: center; }
                .bold { font-weight: 700; }
                .ticket-brand { font-size: 15px; font-weight: 900; margin: 0; }
                .ticket-sub { font-size: 10px; margin: 1px 0; }
                .divider { border-top: 1px dashed #000; margin: 6px 0; }
                .ticket-meta { font-size: 11px; margin-bottom: 4px; }
                .ticket-meta div { display: flex; justify-content: space-between; }
                .ticket-item { margin-bottom: 3px; }
                .ticket-item-nombre { font-size: 11px; }
                .ticket-item-detalle { display: flex; justify-content: space-between; font-size: 11px; color: #333; }
                .ticket-totales div { display: flex; justify-content: space-between; font-size: 12px; }
                .ticket-total-final { display: flex; justify-content: space-between; font-size: 14px; font-weight: 900; margin-top: 4px; }
                .ticket-footer { text-align: center; font-size: 10px; margin-top: 10px; }
            </style>
        </head>
        <body>
            <p class="ticket-brand center">${EMPRESA_NOMBRE}</p>
            <p class="ticket-sub center">RUC: ${EMPRESA_RUC}</p>
            <p class="ticket-sub center bold">${data.tipoDoc} ${data.serie}</p>
            <div class="divider"></div>
            <div class="ticket-meta">
                <div><span>Fecha:</span><span>${data.fecha}</span></div>
                <div><span>Cliente:</span><span>${data.clienteNombre}</span></div>
                <div><span>Doc:</span><span>${data.clienteDoc}</span></div>
            </div>
            <div class="divider"></div>
            ${filasHtml}
            <div class="divider"></div>
            <div class="ticket-totales">
                <div><span>Subtotal</span><span>${formatMoney(data.subtotal)}</span></div>
                ${data.descuento > 0 ? `<div><span>Descuento</span><span>-${formatMoney(data.descuento)}</span></div>` : ''}
                <div><span>IGV (18%)</span><span>${formatMoney(data.igv)}</span></div>
                <div class="ticket-total-final"><span>TOTAL</span><span>${formatMoney(data.total)}</span></div>
            </div>
            <div class="divider"></div>
            ${data.pagos.map(p => `<div style="display:flex;justify-content:space-between;font-size:11px;"><span>${p.method}</span><span>${formatMoney(p.amount)}</span></div>`).join('')}
            <p class="ticket-footer">¡Gracias por su compra!<br>Este documento no tiene valor tributario.</p>
        </body>
        </html>
    `;
}

function changeCartQuantity(productId, value) {
    const item = state.cart.find(
        i => i.product.id_producto === productId
    );

    if (!item) return;

    if (value.trim() === '') {
        updateCartUI();
        return;
    }

    let quantity = parseInt(value);

    if (isNaN(quantity) || quantity < 1) {
        quantity = 1;
    }

    if (quantity > item.product.stock) {
        quantity = item.product.stock;

        Swal.fire({
            icon: 'warning',
            title: 'Stock insuficiente',
            text: `Solo hay ${item.product.stock} unidades disponibles.`,
            timer: 2000,
            showConfirmButton: false,
            customClass: { popup: 'rounded-2xl' }
        });
    }

    item.quantity = quantity;
    updateCartUI();
}

window.posNewSale                = posNewSale;
window.renderPOS                 = renderPOS;
window.renderPOSProductsOnly     = renderPOSProductsOnly;
window.addToCart                 = addToCart;
window.updCart                   = updCart;
window.aplicarDescuentoProducto  = aplicarDescuentoProducto;
window.aplicarDescuentoGlobal    = aplicarDescuentoGlobal;
window.updGlobalDiscountType     = updGlobalDiscountType;
window.selectClientPOS           = selectClientPOS;
window.clearClientPOS            = clearClientPOS;
window.generarCotizacion         = generarCotizacion;
window.setPOSCategoryFilter      = setPOSCategoryFilter;
window.updateCartUI              = updateCartUI;
window.calcularSubtotalProducto  = calcularSubtotalProducto;
window.addPaymentModal           = addPaymentModal;
window.confirmAddPayment         = confirmAddPayment;
window.removePayment             = removePayment;
window.openInstallmentsModal     = openInstallmentsModal;
window.generateInstallments      = generateInstallments;
window.confirmInstallments       = confirmInstallments;
window.changeCartQuantity        = changeCartQuantity;
window.checkout                  = checkout;
window.cambiarPaginaPOS          = cambiarPaginaPOS;