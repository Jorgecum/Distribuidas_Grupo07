// =========================================================
// 1. FUNCIONES AUXILIARES GLOBALES
// =========================================================

function comboHtml(id, placeholder) {
    return `
        <div class="relative">
            <div class="relative">
                <i class="bi bi-search absolute left-3 top-1/2 -translate-y-1/2 text-[#CBD5E1] text-sm z-10"></i>
                <input type="text" id="${id}-input" autocomplete="off" placeholder="${placeholder}" class="w-full pl-9 rounded-xl border py-2.5 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all" />
            </div>
            <input type="hidden" id="${id}">
            <div id="${id}-list" class="hidden absolute z-20 mt-1 w-full max-h-56 overflow-y-auto bg-[#1E293B] border border-[#334155] rounded-xl shadow-lg"></div>
        </div>
    `;
}

const activeCombos = new Map();
let comboOutsideClickBound = false;

function setupCombo(id, items, onSelect) {
    const input = document.getElementById(id + '-input');
    const hidden = document.getElementById(id);
    const list = document.getElementById(id + '-list');
    if (!input || !hidden || !list) return;

    activeCombos.set(id, { input, list });

    function renderList(filter) {
        const f = (filter || '').toLowerCase().trim();
        
        if (!f) {
            list.innerHTML = `<div class="px-4 py-3 text-sm text-[#CBD5E1] italic">Escriba para buscar...</div>`;
            list.classList.remove('hidden');
            return;
        }

        const filtered = items.filter(it => it.searchText.toLowerCase().includes(f));
        
        if (!filtered.length) {
            list.innerHTML = `<div class="px-4 py-3 text-sm text-[#CBD5E1]">No se encontraron resultados</div>`;
        } else {
            list.innerHTML = filtered.slice(0, 15).map(it => `
                <div class="px-4 py-2.5 text-sm cursor-pointer text-[#F8FAFC] hover:bg-[#111827]/40 transition-colors border-b border-[#334155] last:border-0" data-id="${it.id}">${it.label}</div>
            `).join('');
        }
        list.classList.remove('hidden');
    }

    input.addEventListener('focus', () => renderList(input.value));
    
    input.addEventListener('input', () => {
        hidden.value = '';
        renderList(input.value);
    });

    list.addEventListener('mousedown', (e) => {
        e.preventDefault();
        const row = e.target.closest('[data-id]');
        if (!row) return;
        const item = items.find(it => String(it.id) === row.dataset.id);
        if (!item) return;
        input.value = item.label;
        hidden.value = item.id;
        list.classList.add('hidden');
        if (onSelect) onSelect(item);
    });

    if (!comboOutsideClickBound) {
        comboOutsideClickBound = true;
        document.addEventListener('click', (e) => {
            activeCombos.forEach(({ input, list }) => {
                if (document.body.contains(list) && !list.contains(e.target) && e.target !== input) {
                    list.classList.add('hidden');
                }
            });
        });
    }
}

function sumItemsTotal(items) {
    return items.reduce((s, i) => s + (getItemCantidad(i) * getItemCosto(i)), 0);
}

function toSoles(amount, currency) {
    return currency === 'USD' ? amount * (state.exchangeRate || 1) : amount;
}

function currencyLabel(currency) {
    return currency === 'USD' ? '$' : 'S/';
}

function kpiCard(label, value, valueClass) {
    return `
        <div class="bg-[#1E293B] rounded-2xl border border-[#334155] p-4">
            <span class="text-xs font-bold text-[#CBD5E1] uppercase tracking-wider block mb-1">${label}</span>
            <span class="text-2xl font-black ${valueClass || 'text-[#F8FAFC]'}">${value}</span>
        </div>
    `;
}

function sanitizeIntegerInput(input) {
    input.value = input.value.replace(/[^\d]/g, '');
}

function sanitizeDecimalInput(input) {
    let v = input.value.replace(/[^\d.]/g, '');
    const parts = v.split('.');
    if (parts.length > 2) {
        v = parts[0] + '.' + parts.slice(1).join('');
    }
    input.value = v;
}

function getItemCantidad(i) {
    return i.dto.cantidadPedida ?? i.dto.cantidad ?? 0;
}
function getItemCosto(i) {
    return i.dto.precio_costo_unitario ?? i.dto.precioUnitarioPactado ?? 0;
}

function statusBadge(status) {
    const s = String(status || 'PENDIENTE').toUpperCase();
    const map = {
        PENDIENTE: ['bg-amber-500/20 text-amber-400 border border-amber-500/30', 'bg-amber-500'],
        APROBADA: ['bg-emerald-500/20 text-emerald-400 border border-emerald-500/30', 'bg-emerald-500'],
        CANCELADA: ['bg-red-500/20 text-red-400 border border-red-500/30', 'bg-red-500'],
        RECHAZADA: ['bg-red-500/20 text-red-400 border border-red-500/30', 'bg-red-500']
    };
    const [b, dot] = map[s] || map.PENDIENTE;
    return `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${b}"><span class="w-1.5 h-1.5 rounded-full ${dot}"></span>${s}</span>`;
}

// ===========================
// 2. MODAL REGISTRAR COMPRA 
// ============================

window.openCompraModal = () => {
    window.compraModalState = { tempItems: [], currentProduct: null };

    showModal(`
        <div class="p-6">
            <div class="flex justify-between items-center mb-6">
                <h3 class="text-xl font-bold text-[#F8FAFC]">Registrar Compra Real (Recepción)</h3>
                <button class="text-[#CBD5E1] hover:text-[#F8FAFC] bg-[#1E293B] hover:bg-[#334155] rounded-lg p-2 transition-colors border border-[#334155]" onclick="closeModal(event)"><i class="bi bi-x-lg"></i></button>
            </div>
            <form id="compra-form" class="space-y-4">
                <div class="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                    <label class="block text-xs font-bold text-emerald-500 uppercase tracking-wider mb-2">Vincular a OC Pendiente (Opcional)</label>
                    ${comboHtml('c-order-link', 'Buscar OC pendiente por N° o proveedor...')}
                </div>
                <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                        <label class="block text-sm font-semibold text-[#F8FAFC] mb-1">Proveedor</label>
                        ${comboHtml('c-prov', 'Buscar por nombre o documento...')}
                    </div>
                    <div>
                        <label class="block text-sm font-semibold text-[#F8FAFC] mb-1">Factura N°</label>
                        <input type="text" id="c-fac" class="w-full rounded-xl border py-2.5 px-3 outline-none" required placeholder="001-00021">
                    </div>
                    <div>
                        <label class="block text-sm font-semibold text-[#F8FAFC] mb-1">Fecha Factura</label>
                        <input type="date" id="c-date" class="w-full rounded-xl border py-2.5 px-3 outline-none" value="${new Date().toISOString().split('T')[0]}" required>
                    </div>
                    <div>
                        <label class="block text-sm font-semibold text-[#F8FAFC] mb-1">Moneda</label>
                        <select id="c-moneda" class="w-full rounded-xl border py-2.5 px-3 outline-none" required>
                            <option value="PEN">Soles (PEN)</option>
                            <option value="USD">Dólares (USD)</option>
                        </select>
                    </div>
                </div>
                <div class="p-4 rounded-xl bg-[#1E293B] border border-[#334155]">
                    <h4 class="text-sm font-bold text-[#F8FAFC] mb-3 uppercase tracking-wider">Agregar Producto</h4>
                    <div class="grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
                        <div class="md:col-span-2">
                            <label class="block text-sm font-semibold text-[#CBD5E1] mb-1">Producto</label>
                            ${comboHtml('c-prod', 'Buscar por código o nombre...')}
                        </div>
                        <div id="c-lote-container" class="hidden md:col-span-1">
                            <label class="block text-sm font-bold text-emerald-400 mb-1"><i class="bi bi-layers"></i> N° Lote</label>
                            <input type="text" id="c-lote" class="w-full rounded-xl border py-2.5 px-2 outline-none font-mono text-sm" placeholder="Lote...">
                        </div>
                        <div class="md:col-span-1">
                            <label class="block text-sm font-semibold text-[#CBD5E1] mb-1">Cant. Real</label>
                            <input type="number" id="c-cant" class="w-full rounded-xl border py-2.5 px-3 outline-none" value="1" min="1">
                        </div>
                        <div class="md:col-span-2">
                            <label class="block text-sm font-semibold text-[#CBD5E1] mb-1">Costo U. Real</label>
                            <div class="flex gap-2">
                               <input type="text" inputmode="decimal" id="c-cost" class="w-full rounded-xl border py-2.5 px-3 outline-none" placeholder="0.00">
                                <button type="button" class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl font-bold transition-all whitespace-nowrap" onclick="window.addCompraItemModal()">
                                    <i class="bi bi-plus-lg"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="overflow-x-auto rounded-xl border border-[#334155]">
                    <table class="w-full text-left border-collapse" id="c-table">
                        <thead>
                            <tr class="bg-[#111827] border-b border-[#334155]">
                                <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Producto / Lote</th>
                                <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Cant</th>
                                <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Costo U.</th>
                                <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Subtotal</th>
                                <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider text-right">Acción</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-[#334155]"></tbody>
                    </table>
                </div>
                <div class="flex justify-between items-center border-t border-[#334155] pt-4 mt-2">
                    <div>
                        <span class="text-xs font-bold text-[#CBD5E1] uppercase tracking-wider block">Total de Compra (Soles)</span>
                        <span class="text-2xl font-black text-emerald-400" id="c-total">S/ 0.00</span>
                    </div>
                    <div class="flex gap-2">
                        <button type="button" class="px-5 py-2.5 rounded-xl border border-[#334155] text-[#CBD5E1] font-semibold hover:bg-[#334155] transition-colors" onclick="closeModal()">Cancelar</button>
                        <button type="submit" class="px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold shadow-md shadow-emerald-600/20 hover:bg-emerald-700 transition-colors flex items-center gap-2">
                            <i class="bi bi-box-arrow-in-down"></i> Ingresar al Almacén
                        </button>
                    </div>
                </div>
            </form>
        </div>
    `, 'max-w-4xl');

    const cLoteContainer = document.getElementById('c-lote-container');
    const cLoteInput = document.getElementById('c-lote');
    const cCostInput = document.getElementById('c-cost');
    const cCantInput = document.getElementById('c-cant');

    cCantInput.addEventListener('input', () => sanitizeIntegerInput(cCantInput));
    cCostInput.addEventListener('input', () => sanitizeDecimalInput(cCostInput));

    setupCombo('c-order-link', window.comprasContext?.ocItems || [], () => window.linkOCModal());
    setupCombo('c-prov', window.comprasContext?.proveedoresItems || []);
    setupCombo('c-prod', window.comprasContext?.productosItems || [], (item) => {
        window.compraModalState.currentProduct = item;
        if (cCostInput) {
            cCostInput.value = '';
            cCostInput.focus();
        }
        if (cLoteContainer && cLoteInput) {
            if (item.manejaLote) {
                cLoteContainer.classList.remove('hidden');
            } else {
                cLoteContainer.classList.add('hidden');
                cLoteInput.value = '';
            }
        }
    });

    window.linkOCModal = async () => {
        const ocId = document.getElementById('c-order-link').value;
        if (!ocId) return;

        const ocCompleta = await api.getPurchaseOrderById(ocId)
        if (!ocCompleta) return;

        const providerId = ocCompleta.idProveedor?.idEntidad;  
        const provItem = window.comprasContext.proveedoresItems.find(p => p.id === providerId);
        document.getElementById('c-prov').value = providerId ?? '';
        if (provItem) document.getElementById('c-prov-input').value = provItem.label;

        window.compraModalState.tempItems = (ocCompleta.listaDetalles || []).map(i => {
            const objProducto = i.idProducto || i.producto || {};
            const prodId = objProducto.idProducto;
            const cantidad = i.cantidadPedida;
            const costo = i.precioUnitarioPactado;
            
            return {
                 dto: {
                    producto: { idProducto: prodId },
                    lote: { numero_lote: null },
                    cantidad: cantidad,
                    precio_costo_unitario: costo
                },
                costoOriginal: costo,
                monedaOriginal: 'S/',
                nombre: objProducto.nombreDescripcion || 'Producto',
                manejaLote: !!objProducto.manejaLote,
                subTotal: cantidad * costo,
            };
        });
        
        renderCompraTable();
    };

    window.addCompraItemModal = () => {
        const item = window.compraModalState.currentProduct;
        const cant = parseInt(document.getElementById('c-cant').value);
        let cost = parseFloat(document.getElementById('c-cost').value);
        const loteNum = document.getElementById('c-lote').value.trim();
        const moneda = document.getElementById('c-moneda').value;

        if (!item || cant <= 0 || isNaN(cost) || cost <= 0) {
            return Swal.fire('Error', 'Por favor seleccione un producto e ingrese una cantidad y costo válidos.', 'error');
        }

        if (item.manejaLote && !loteNum) {
            return Swal.fire('Atención', 'Este producto requiere registrar un Número de Lote.', 'warning');
        }

        const costInSoles = toSoles(cost, moneda);
        window.compraModalState.tempItems.push({
            dto: {
                producto: { idProducto: parseInt(item.id) },
                lote: { numero_lote: item.manejaLote ? loteNum : null },
                cantidad: cant,
                precio_costo_unitario: costInSoles
            },  
            costoOriginal: cost,
            monedaOriginal: currencyLabel(moneda),
            nombre: item.label,
            manejaLote: item.manejaLote,
            subTotal: cant * costInSoles
        });

        document.getElementById('c-lote').value = '';
        renderCompraTable();
    };

    window.removeCompraItem = (idx) => {
        window.compraModalState.tempItems.splice(idx, 1);
        renderCompraTable();
    };

    window.renderCompraTable = () => {
        document.querySelector('#c-table tbody').innerHTML = window.compraModalState.tempItems.map((i, idx) => `
            <tr class="hover:bg-[#111827]/40 transition-colors border-b border-[#334155] last:border-0">
                <td class="p-3 text-[#F8FAFC]">
                    ${i.nombre}
                    ${i.manejaLote && !i.dto.lote.numero_lote
                        ? `<br><input type="text" placeholder="Escriba Lote..." class="mt-1 w-full max-w-[150px] text-[10px] font-mono rounded bg-red-500/10 border border-red-500/30 text-red-400 px-2 py-1 outline-none" onchange="window.compraModalState.tempItems[${idx}].dto.lote.numero_lote = this.value; window.renderCompraTable();">`
                        : (i.dto.lote.numero_lote ? `<br><span class="inline-block mt-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/20 px-1.5 py-0.5 rounded border border-emerald-500/30">LOTE: ${i.dto.lote.numero_lote}</span>` : '')}
                </td>
                <td class="p-3 text-[#CBD5E1]">${i.dto.cantidad}</td>
                <td class="p-3 text-[#CBD5E1]">${i.monedaOriginal || 'S/'} ${(i.costoOriginal ?? i.dto.precio_costo_unitario).toFixed(2)}</td>
                <td class="p-3 text-[#F8FAFC] font-semibold">${formatMoney(i.subTotal)}</td>
                <td class="p-3 text-right">
                    <button type="button" class="p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg transition-all" onclick="removeCompraItem(${idx})">
                        <i class="bi bi-trash"></i>
                    </button>
                </td>
            </tr>
        `).join('');
        document.getElementById('c-total').textContent = formatMoney(sumItemsTotal(window.compraModalState.tempItems));
    };

    document.getElementById('compra-form').addEventListener('submit', async e => {
        e.preventDefault();
        const btn = e.target.querySelector('button[type="submit"]');
        btn.disabled = true;
        btn.classList.add('opacity-50', 'cursor-not-allowed');
        const originalText = btn.innerHTML;
        btn.innerHTML = '<i class="bi bi-hourglass-split animate-spin"></i> Procesando...';

        if (window.compraModalState.tempItems.length === 0) {
            btn.disabled = false; btn.classList.remove('opacity-50', 'cursor-not-allowed'); btn.innerHTML = originalText;
            return Swal.fire('Error', 'La tabla de compra está vacía.', 'error');
        }

        if (window.compraModalState.tempItems.some(i => i.manejaLote && !i.dto.lote.numero_lote)) {
            btn.disabled = false; btn.classList.remove('opacity-50', 'cursor-not-allowed'); btn.innerHTML = originalText;
            return Swal.fire('Error', 'Falta ingresar el número de Lote en algunos productos.', 'error');
        }

        try {
            const ocValue = parseInt(document.getElementById('c-order-link').value);
            
            const payloadCompra = {
                tipoComprobante: "Factura",
                serieCorrelativa: document.getElementById('c-fac').value,
                fechaCompra: document.getElementById('c-date').value + "T00:00:00", 
                montoTotal: sumItemsTotal(window.compraModalState.tempItems),
                idOrden: isNaN(ocValue) ? null : ocValue,
                idProveedor: parseInt(document.getElementById('c-prov').value),
                idUsuario: state.user ? state.user.idUsuario : null,
                
                listaDetalleCompra: window.compraModalState.tempItems.map(i => ({
                    idProducto: i.dto.producto.idProducto,
                    cantidad: i.dto.cantidad,
                    precioCostoUnitario: i.dto.precio_costo_unitario,
                    numeroLote: i.dto.lote.numero_lote || null,
                    idLote: null
                }))
            };

            await api.savePurchase(payloadCompra);
            await Swal.fire({ icon: 'success', title: 'Compra registrada', confirmButtonColor: '#10B981' });
            closeModal();
            
            if (typeof window.fetchAndRenderOCHistory === 'function') window.fetchAndRenderOCHistory();
            if (typeof window.fetchAndRenderCRHistory === 'function') window.fetchAndRenderCRHistory();
            if (typeof window.updateComprasKPIs === 'function') window.updateComprasKPIs(); // <-- ACTUALIZA KPIs
        } catch (error) {
            btn.disabled = false; btn.classList.remove('opacity-50', 'cursor-not-allowed'); btn.innerHTML = originalText;
            Swal.fire('Error', 'Hubo un problema al guardar la compra.', 'error');
        }
    });
};

// =========================================================
// 3. MODAL ORDEN DE COMPRA
// =========================================================
window.openOCModal = () => {
    window.tempOCItems = [];
    showModal(`
        <div class="p-6">
            <div class="flex justify-between items-center mb-6">
                <h3 class="text-xl font-bold text-[#F8FAFC]">Emitir Orden de Compra</h3>
                <button class="text-[#CBD5E1] hover:text-[#F8FAFC] bg-[#1E293B] hover:bg-[#334155] rounded-lg p-2 transition-colors border border-[#334155]" onclick="closeModal(event)"><i class="bi bi-x-lg"></i></button>
            </div>
            <p class="text-xs text-[#CBD5E1] mb-4 bg-[#1E293B] border border-[#334155] rounded-xl p-3">
                <i class="bi bi-info-circle text-blue-400 mr-1"></i> Cotiza con tu proveedor. Esto <strong>no aumenta</strong> el stock hasta que se registre la compra real.
            </p>
            <form id="oc-form" class="space-y-4">
                <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                        <label class="block text-sm font-semibold text-[#F8FAFC] mb-1">Proveedor</label>
                        ${comboHtml('oc-prov', 'Buscar por nombre o documento...')}
                    </div>
                    <div>
                        <label class="block text-sm font-semibold text-[#F8FAFC] mb-1">Fecha Estimada</label>
                        <input type="date" id="oc-date" class="w-full rounded-xl border py-2.5 px-3 outline-none" required value="${new Date().toISOString().split('T')[0]}">
                    </div>
                    <div>
                        <label class="block text-sm font-semibold text-[#F8FAFC] mb-1">Moneda de Cotización</label>
                        <select id="oc-moneda" class="w-full rounded-xl border py-2.5 px-3 outline-none" required>
                            <option value="PEN">Soles (PEN)</option>
                            <option value="USD">Dólares (USD)</option>
                        </select>
                    </div>
                </div>
                <div class="p-4 bg-[#1E293B] border border-[#334155] rounded-2xl">
                    <h4 class="text-xs font-bold text-[#CBD5E1] mb-2 uppercase tracking-wide">Añadir Producto a Cotizar</h4>
                    <div class="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
                        <div class="md:col-span-3">
                            <label class="block text-xs text-[#CBD5E1] mb-1">Producto</label>
                            ${comboHtml('oc-prod', 'Buscar por código o nombre...')}
                        </div>
                        <div class="md:col-span-1">
                            <label class="block text-xs text-[#CBD5E1] mb-1">Cant. Pedida</label>
                            <input type="number" id="oc-cant" class="w-full rounded-xl border py-2.5 px-3 outline-none" value="1" min="1">
                        </div>
                        <div class="md:col-span-2">
                            <label class="block text-xs text-[#CBD5E1] mb-1">Costo U. Pactado</label>
                            <div class="flex gap-2">
                                <input type="text" inputmode="decimal" id="oc-cost" class="w-full rounded-xl border py-2.5 px-3 outline-none" placeholder="0.00">
                                <button type="button" class="bg-blue-600 hover:bg-blue-700 text-white px-4 rounded-xl transition-all font-bold" onclick="window.addProductoOc()">
                                    <i class="bi bi-plus-lg"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="overflow-x-auto rounded-xl border border-[#334155]">
                    <table class="w-full text-left text-xs border-collapse" id="oc-table">
                        <thead>
                            <tr class="bg-[#111827] border-b border-[#334155]">
                                <th class="p-2.5 font-bold text-[#CBD5E1]">Producto a Cotizar</th>
                                <th class="p-2.5 font-bold text-[#CBD5E1]">Cant</th>
                                <th class="p-2.5 font-bold text-[#CBD5E1]">Costo U. Est.</th>
                                <th class="p-2.5 font-bold text-[#CBD5E1]">Subtotal</th>
                                <th class="p-2.5 font-bold text-[#CBD5E1] text-right">Acción</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-[#334155]"></tbody>
                    </table>
                </div>
                <div class="flex justify-between items-center pt-4 border-t border-[#334155]">
                    <div>
                        <span class="text-xs text-[#CBD5E1] uppercase tracking-wide block">Total Estimado (Soles)</span>
                        <span class="text-2xl font-bold text-[#F8FAFC]" id="oc-total">S/ 0.00</span>
                    </div>
                    <div class="flex gap-2">
                        <button type="button" class="px-5 py-2.5 rounded-xl border border-[#334155] text-[#CBD5E1] font-semibold hover:bg-[#334155] transition-colors" onclick="closeModal()">Cancelar</button>
                        <button type="submit" class="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold shadow-md shadow-blue-600/20 hover:bg-blue-700 transition-colors">Emitir Orden</button>
                    </div>
                </div>
            </form>
        </div>
    `, 'max-w-4xl');

    setupCombo('oc-prov', window.comprasContext.proveedoresItems);
    setupCombo('oc-prod', window.comprasContext.productosItems, (item) => {
        window.productoSeleccionado = item;
        document.getElementById('oc-cost').value = '';
        document.getElementById('oc-cost').focus();
    });

    const ocCantInput = document.getElementById('oc-cant');
    const ocCostInput = document.getElementById('oc-cost');
    if (ocCantInput) ocCantInput.addEventListener('input', () => sanitizeIntegerInput(ocCantInput));
    if (ocCostInput) ocCostInput.addEventListener('input', () => sanitizeDecimalInput(ocCostInput));

    window.addProductoOc = () => {
        const item = window.productoSeleccionado;
        const cant = parseInt(document.getElementById('oc-cant').value);
        let costEst = parseFloat(document.getElementById('oc-cost').value);
        const moneda = document.getElementById('oc-moneda').value;

        if (!item || cant <= 0 || isNaN(costEst) || costEst <= 0) return Swal.fire('Error', 'Datos inválidos', 'error');

        const costInSoles = toSoles(costEst, moneda);
        window.tempOCItems.push({
            costoOriginal: costEst,
            monedaOriginal: currencyLabel(moneda),
            nombre: item.label,
            dto: {
                idProducto: parseInt(item.id),
                cantidadPedida: cant,
                precioUnitarioPactado: costInSoles
            }
        });
        renderOCTable();
    };

    window.removeProductoOc = (idx) => {
        window.tempOCItems.splice(idx, 1);
        renderOCTable();
    };

    window.renderOCTable = () => {
        document.querySelector('#oc-table tbody').innerHTML = window.tempOCItems.map((i, idx) => `
            <tr class="hover:bg-[#111827]/40">
                <td class="p-2.5 font-medium text-[#F8FAFC]">${i.nombre}</td>
                <td class="p-2.5 text-[#CBD5E1]">${i.dto.cantidadPedida}</td>
                <td class="p-2.5 text-[#CBD5E1]">${i.monedaOriginal} ${i.costoOriginal.toFixed(2)}</td>
                <td class="p-2.5 text-[#F8FAFC] font-bold">${formatMoney(i.dto.cantidadPedida * i.dto.precioUnitarioPactado)}</td>
                <td class="p-2.5 text-right">
                    <button type="button" class="text-red-400 hover:bg-red-500/10 p-1.5 rounded-lg transition-colors" onclick="removeProductoOc(${idx})">
                        <i class="bi bi-trash"></i>
                    </button>
                </td>
            </tr>
        `).join('');
        document.getElementById('oc-total').textContent = formatMoney(sumItemsTotal(window.tempOCItems));
    };

    document.getElementById('oc-form').addEventListener('submit', async e => {
        e.preventDefault();
        if (window.tempOCItems.length === 0) return Swal.fire('Error', 'La orden está vacía.', 'error');
        
        const btn = e.target.querySelector('button[type="submit"]');
        btn.disabled = true; btn.classList.add('opacity-50', 'cursor-not-allowed');
        const originalText = btn.innerHTML;
        btn.innerHTML = '<i class="bi bi-hourglass-split animate-spin"></i> Emitiendo...';

        const requestPayload = {
            idUsuario: state.user ? state.user.idUsuario : null, 
            idProveedor: parseInt(document.getElementById('oc-prov').value),
            fechaPedido: new Date().toISOString(),
            fechaEntrega: document.getElementById('oc-date').value,
            totalEstimado: sumItemsTotal(window.tempOCItems),
            idEstadoOrden: 3, 
            listaDetalles: window.tempOCItems.map(i => i.dto) 
        };

        try {
            await api.savePurchaseOrder(requestPayload);
            await Swal.fire({ icon: 'success', title: 'Orden emitida', confirmButtonColor: '#3b82f6' });
            closeModal(); 
            if (typeof window.fetchAndRenderOCHistory === 'function') window.fetchAndRenderOCHistory();
            if (typeof window.updateComprasKPIs === 'function') window.updateComprasKPIs(); // <-- ACTUALIZA KPIs
        } catch (error) {
            btn.disabled = false; btn.classList.remove('opacity-50', 'cursor-not-allowed'); btn.innerHTML = originalText;
            Swal.fire('Error', 'Hubo un problema.', 'error');
        }
    });
};

// =========================================================
// 4. VISTA PRINCIPAL (renderCompras) CON PAGINACIÓN
// =========================================================
async function renderCompras(c) {
    window.estadoVistaCompras = {
        activeTab: 'oc', 
        busquedaOC: '', 
        filtroEstadoOC: '', 
        busquedaCR: '', 
        pageOC: 0,     
        sizeOC: 10,    
        pageCR: 0,     
        sizeCR: 10     
    };

    const [entidades, productos] = await Promise.all([
        api.getEntitiesList ? api.getEntitiesList().catch(() => []) : [], 
        api.getProducts ? api.getProducts().catch(() => []) : []
    ]);

    const proveedoresItems = entidades.filter(e => {
        const tipoStr = String(e.idTipoEntidad?.nombre || e.nombreTipoEntidad || '').toUpperCase();
        return tipoStr === 'PROVEEDOR';
    }).map(p => ({
        id: p.idEntidad, 
        label: `${p.tipoDocumento ?? ''} ${p.numeroDocumento ?? ''} - ${p.nombreRazonSocial ?? p.nombre_RazonSocial ?? 'Proveedor sin nombre'}`,
        searchText: `${p.tipoDocumento ?? ''} ${p.numeroDocumento ?? ''} ${p.nombreRazonSocial ?? p.nombre_RazonSocial ?? ''}`
    }));

    const productosItems = productos.map(p => ({
        id: p.idProducto || p.id_producto, 
        label: `${p.codigoUnico ?? p.codigo_unico ?? 's/c'} - ${p.nombreDescripcion ?? p.nombre_descripcion ?? 'Producto sin nombre'}`,
        searchText: `${p.codigoUnico ?? p.codigo_unico ?? ''} ${p.nombreDescripcion ?? p.nombre_descripcion ?? ''}`, 
        manejaLote: !!(p.manejaLote || p.maneja_lote)
    }));

    window.comprasContext = { proveedoresItems, productosItems, ocItems: [], prodsRef: productos };

    c.innerHTML = `
        <div class="mb-6 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4" data-aos="fade-down">
            <div>
                <h2 class="text-2xl font-bold text-[#F8FAFC] tracking-tight">Gestión de Compras y Abastecimiento</h2>
                <p class="text-sm text-[#CBD5E1] mt-1">Registra facturas reales de compra o genera cotizaciones/órdenes de compra (OC).</p>
            </div>
            <div class="flex gap-2">
                <button class="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl font-semibold shadow-sm transition-all flex items-center gap-2" onclick="openCompraModal()">
                    <i class="bi bi-box-arrow-in-down"></i> Registrar Compra
                </button>
                <button class="bg-[#1E293B] border border-[#334155] hover:bg-[#334155] text-[#F8FAFC] px-4 py-2 rounded-xl font-semibold shadow-sm transition-all flex items-center gap-2" onclick="openOCModal()">
                    <i class="bi bi-file-earmark-plus"></i> Generar OC
                </button>
            </div>
        </div>
        
        <!-- CONTENEDOR DE KPIs DINÁMICO -->
        <div id="compras-kpi-container" class="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6" data-aos="fade-up">
            <!-- Se llenará automáticamente por la función updateComprasKPIs() -->
        </div>

        <div class="bg-[#1E293B] rounded-2xl shadow-sm border border-[#334155] overflow-hidden" data-aos="fade-up">
            <div class="flex border-b border-[#334155] px-2">
                <button id="tab-btn-oc" class="px-4 py-3 text-sm font-bold border-b-2 border-emerald-500 text-[#F8FAFC] transition-colors" onclick="switchComprasTab('oc')">
                    Órdenes de Compra
                </button>
                <button id="tab-btn-cr" class="px-4 py-3 text-sm font-bold border-b-2 border-transparent text-slate-400 hover:text-[#F8FAFC] transition-colors" onclick="switchComprasTab('cr')">
                    Compras Registradas
                </button>
            </div>
            <div class="p-4 flex flex-col sm:flex-row gap-3 bg-transparent">
                <div class="relative flex-1">
                    <i class="bi bi-search absolute left-3 top-1/2 -translate-y-1/2 text-[#CBD5E1]"></i>
                    <input type="text" id="compras-search-input" placeholder="Buscar por N° OC o proveedor..." class="w-full pl-9 rounded-xl border py-2.5 outline-none transition-all" oninput="onComprasSearchInput(this.value)">
                </div>
            </div>
            
            <!-- PANEL OCs -->
            <div id="tab-panel-oc" class="overflow-x-auto flex flex-col">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="bg-[#111827] border-b border-[#334155]">
                            <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">OC N°</th>
                            <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Proveedor</th>
                            <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Fecha</th>
                            <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Total</th>
                            <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Estado</th>
                            <th class="p-3 w-8"></th>
                        </tr>
                    </thead>
                    <tbody id="oc-history-tbody" class="divide-y divide-[#334155]"></tbody>
                </table>
                <div id="oc-pagination-container"></div>
            </div>

            <!-- PANEL COMPRAS (FACTURAS) -->
            <div id="tab-panel-cr" class="overflow-x-auto flex flex-col hidden">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="bg-[#111827] border-b border-[#334155]">
                            <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Factura</th>
                            <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Proveedor</th>
                            <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Fecha</th>
                            <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Total</th>
                            <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Estado</th>
                            <th class="p-3 w-8"></th>
                        </tr>
                    </thead>
                    <tbody id="cr-history-tbody" class="divide-y divide-[#334155]"></tbody>
                </table>
                <div id="cr-pagination-container"></div>
            </div>
        </div>
    `;

    // ==========================================
    // FUNCIÓN PARA ACTUALIZAR KPIs EN TIEMPO REAL
    // ==========================================
    window.updateComprasKPIs = async () => {
        const ordenesPendientesLista = await (api.getPendingPurchaseOrders ? api.getPendingPurchaseOrders().catch(() => []) : []);
        const totalEstimadoPendiente = ordenesPendientesLista.reduce((s, o) => s + (parseFloat(o.totalEstimado) || 0), 0);
        
        const container = document.getElementById('compras-kpi-container');
        if (container) {
            container.innerHTML = `
                ${kpiCard('OCs Pendientes', ordenesPendientesLista.length)}
                ${kpiCard('Total Est. Pendiente', formatMoney(totalEstimadoPendiente), 'text-amber-400')}
            `;
        }

        if (window.comprasContext) {
            window.comprasContext.ocItems = ordenesPendientesLista.map(o => ({    
                id: o.idOrden, 
                label: `OC ${o.idOrden} - ${o.idProveedor?.nombreRazonSocial ?? o.proveedor?.nombre_RazonSocial ?? 'Sin proveedor'}`, 
                searchText: `${o.idOrden} ${o.idProveedor?.nombreRazonSocial ?? o.proveedor?.nombre_RazonSocial ?? ''}`
            }));
        }
    };

    // -------------------------------------------------------------
    // FUNCIONES DINÁMICAS (OCs)
    // -------------------------------------------------------------
    window.fetchAndRenderOCHistory = async () => {
        const st = window.estadoVistaCompras;
        const tbody = document.getElementById('oc-history-tbody');
        tbody.innerHTML = `<tr><td colspan="6" class="p-8 text-center text-[#CBD5E1]"><i class="bi bi-arrow-repeat animate-spin mr-2 inline-block"></i> Cargando...</td></tr>`;
        
        const pageData = await api.getPurchaseOrders(st.pageOC, st.sizeOC, st.busquedaOC);
        const ordenesData = pageData.content || [];

        if (ordenesData.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="p-8 text-center text-[#CBD5E1]">No hay Órdenes de Compra.</td></tr>`;
        } else {
            tbody.innerHTML = ordenesData.map(o => {
                const estadoRender = String(o.idEstadoOrden?.nombre || o.idEstadoOrden?.nombreEstado || o.estado?.nombreEstado || 'PENDIENTE').toUpperCase();
                return `
                    <tr class="hover:bg-[#111827]/40 transition-colors border-b border-[#334155] last:border-0">
                        <td class="p-4 whitespace-nowrap font-medium text-[#F8FAFC]">${o.idOrden ?? o.id}</td>
                        <td class="p-4 whitespace-nowrap text-[#CBD5E1]">${o.idProveedor?.nombreRazonSocial ?? o.proveedor?.nombre_RazonSocial ?? 'N/A'}</td>
                        <td class="p-4 whitespace-nowrap text-[#CBD5E1]">${o.fechaPedido ? new Date(o.fechaPedido).toLocaleDateString() : (o.fechaEntrega ?? '')}</td>
                        <td class="p-4 whitespace-nowrap text-[#F8FAFC] font-bold">${formatMoney(o.totalEstimado ?? 0)}</td>
                        <td class="p-4 whitespace-nowrap">${statusBadge(estadoRender)}</td>
                        <td class="p-4 whitespace-nowrap text-right">
                            <div class="flex items-center justify-end gap-1">
                                <button type="button" class="p-1.5 text-blue-400 hover:bg-blue-500/10 rounded-lg transition-all" onclick="viewOrdenDetalle(${o.idOrden ?? o.id})">
                                    <i class="bi bi-eye"></i>
                                </button>
                                ${estadoRender === 'PENDIENTE' ? `
                                <button type="button" class="p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg transition-all" onclick="rechazarOrdenCompra(${o.idOrden ?? o.id})">
                                    <i class="bi bi-x-circle"></i>
                                </button>` : ''}
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');
        }

        document.getElementById('oc-pagination-container').innerHTML = `
            <div class="flex justify-between items-center p-4 border-t border-[#334155] bg-[#1E293B]">
                <span class="text-sm text-[#CBD5E1]">Mostrando pág ${pageData.number + 1} de ${pageData.totalPages || 1} (${pageData.totalElements || 0} totales)</span>
                <div class="flex gap-2">
                    <button onclick="cambiarPaginaOC(${pageData.number - 1})" class="px-3 py-1.5 rounded-lg border border-[#334155] text-[#F8FAFC] hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed" ${pageData.first ? 'disabled' : ''}>Anterior</button>
                    <button onclick="cambiarPaginaOC(${pageData.number + 1})" class="px-3 py-1.5 rounded-lg border border-[#334155] text-[#F8FAFC] hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed" ${pageData.last ? 'disabled' : ''}>Siguiente</button>
                </div>
            </div>
        `;
    };

    window.cambiarPaginaOC = (newPage) => { window.estadoVistaCompras.pageOC = newPage; window.fetchAndRenderOCHistory(); };

    // -------------------------------------------------------------
    // FUNCIONES DINÁMICAS (COMPRAS REALES)
    // -------------------------------------------------------------
    window.fetchAndRenderCRHistory = async () => {
        const st = window.estadoVistaCompras;
        const tbody = document.getElementById('cr-history-tbody');
        tbody.innerHTML = `<tr><td colspan="6" class="p-8 text-center text-[#CBD5E1]"><i class="bi bi-arrow-repeat animate-spin mr-2 inline-block"></i> Cargando compras...</td></tr>`;
        
        const pageData = await api.getPurchases(st.pageCR, st.sizeCR, st.busquedaCR);
        const comprasData = pageData.content || [];

        if (comprasData.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="p-8 text-center text-[#CBD5E1]">No hay Compras registradas.</td></tr>`;
        } else {
            tbody.innerHTML = comprasData.map(o => `
                <tr class="hover:bg-[#111827]/40 transition-colors border-b border-[#334155] last:border-0">
                    <td class="p-4 whitespace-nowrap font-medium text-[#F8FAFC]">${o.serieCorrelativa ?? 'N/A'}</td>
                    <td class="p-4 whitespace-nowrap text-[#CBD5E1]">${o.idProveedor?.nombreRazonSocial ?? o.proveedor?.nombre_RazonSocial ?? 'N/A' }</td>
                    <td class="p-4 whitespace-nowrap text-[#CBD5E1]">${o.fechaCompra ? new Date(o.fechaCompra).toLocaleDateString() : ''}</td>
                    <td class="p-4 whitespace-nowrap text-[#F8FAFC] font-bold">${formatMoney(o.montoTotal ?? 0)}</td>
                    <td class="p-4 whitespace-nowrap">
                        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border bg-emerald-500/20 text-emerald-400 border-emerald-500/30">
                            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Ingresado
                        </span>
                    </td>
                    <td class="p-4 whitespace-nowrap text-right">
                        <button type="button" class="p-1.5 text-blue-400 hover:bg-blue-500/10 rounded-lg transition-all" onclick="viewCompraDetalle(${o.idCompra})">
                            <i class="bi bi-eye"></i>
                        </button>
                    </td>
                </tr>
            `).join('');
        }

        document.getElementById('cr-pagination-container').innerHTML = `
            <div class="flex justify-between items-center p-4 border-t border-[#334155] bg-[#1E293B]">
                <span class="text-sm text-[#CBD5E1]">Mostrando pág ${pageData.number + 1} de ${pageData.totalPages || 1} (${pageData.totalElements || 0} totales)</span>
                <div class="flex gap-2">
                    <button onclick="cambiarPaginaCR(${pageData.number - 1})" class="px-3 py-1.5 rounded-lg border border-[#334155] text-[#F8FAFC] hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed" ${pageData.first ? 'disabled' : ''}>Anterior</button>
                    <button onclick="cambiarPaginaCR(${pageData.number + 1})" class="px-3 py-1.5 rounded-lg border border-[#334155] text-[#F8FAFC] hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed" ${pageData.last ? 'disabled' : ''}>Siguiente</button>
                </div>
            </div>
        `;
    };

    window.cambiarPaginaCR = (newPage) => { window.estadoVistaCompras.pageCR = newPage; window.fetchAndRenderCRHistory(); };

    // -------------------------------------------------------------
    // MODALES Y EVENTOS
    // -------------------------------------------------------------
    window.viewOrdenDetalle = async (idOrden) => {
        const orden = await api.getPurchaseOrderById(idOrden);
        if (!orden) return Swal.fire('Error', 'No se pudo cargar el detalle.', 'error');

        const detallesHtml = (orden.listaDetalles || []).map(d => {
            const objProd = d.idProducto || d.producto || {};
            return `
            <tr class="border-b border-[#334155] last:border-0">
                <td class="p-3 text-[#CBD5E1]">${objProd.nombreDescripcion ?? objProd.nombre_descripcion ?? `Producto #${objProd.idProducto ?? objProd.id_producto ?? 'N/A'}`}</td>
                <td class="p-3 text-slate-400">${d.cantidadPedida}</td>
                <td class="p-3 text-slate-400">${formatMoney(d.precioUnitarioPactado)}</td>
                <td class="p-3 text-[#F8FAFC] font-semibold">${formatMoney(d.cantidadPedida * d.precioUnitarioPactado)}</td>
            </tr>`;
        }).join('');

        const estadoRender = String(orden.idEstadoOrden?.nombre || orden.idEstadoOrden?.nombreEstado || orden.estado?.nombreEstado || 'PENDIENTE').toUpperCase();

        showModal(`
            <div class="p-6">
                <div class="flex justify-between items-center mb-6">
                    <h3 class="text-xl font-bold text-[#F8FAFC]">Detalle de OC #${orden.idOrden}</h3>
                    <button class="text-[#CBD5E1] hover:text-[#F8FAFC] bg-[#1E293B] hover:bg-[#334155] rounded-lg p-2 transition-colors border border-[#334155]" onclick="closeModal(event)"><i class="bi bi-x-lg"></i></button>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4 text-sm">
                    <div><span class="block text-slate-400 text-xs uppercase font-bold mb-1">Proveedor</span><span class="text-[#CBD5E1] font-semibold">${orden.idProveedor?.nombreRazonSocial ?? orden.proveedor?.nombre_RazonSocial ?? 'N/A'}</span></div>
                    <div><span class="block text-slate-400 text-xs uppercase font-bold mb-1">Fecha</span><span class="text-[#CBD5E1] font-semibold">${orden.fechaPedido ? new Date(orden.fechaPedido).toLocaleDateString() : ''}</span></div>
                    <div><span class="block text-slate-400 text-xs uppercase font-bold mb-1">Estado</span>${statusBadge(estadoRender)}</div>
                </div>
                <div class="overflow-x-auto rounded-xl border border-[#334155]">
                    <table class="w-full text-left border-collapse">
                        <thead>
                            <tr class="bg-[#1E293B] border-b border-[#334155]">
                                <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Producto</th>
                                <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Cant.</th>
                                <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Costo U.</th>
                                <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Subtotal</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-[#334155]">
                            ${detallesHtml || `<tr><td colspan="4" class="p-4 text-center text-slate-400">Sin productos.</td></tr>`}
                        </tbody>
                    </table>
                </div>
                <div class="flex justify-end items-center border-t border-[#334155] pt-4 mt-4">
                    <div class="text-right">
                        <span class="text-xs font-bold text-slate-400 uppercase tracking-wider block">Total Estimado</span>
                        <span class="text-2xl font-black text-[#F8FAFC]">${formatMoney(orden.totalEstimado ?? 0)}</span>
                    </div>
                </div>
            </div>
        `, 'max-w-3xl');
    };

    window.rechazarOrdenCompra = async (idOrden) => {
        const confirm = await Swal.fire({ icon: 'warning', title: '¿Rechazar esta orden?', text: 'Pasará a estado CANCELADA/RECHAZADA.', showCancelButton: true, confirmButtonColor: '#EF4444' });
        if (!confirm.isConfirmed) return;
        try {
            await api.rejectPurchaseOrder(idOrden);
            Swal.fire('Rechazada', '', 'success'); 
            fetchAndRenderOCHistory(); 
            if (typeof window.updateComprasKPIs === 'function') window.updateComprasKPIs(); // <-- ACTUALIZA KPIs
        } catch (e) { Swal.fire('Error', '', 'error'); }
    };

    window.viewCompraDetalle = async (idCompra) => {
        const compra = await api.getPurchaseById(idCompra);
        if (!compra) return Swal.fire('Error', 'No se pudo cargar.', 'error');

        const detallesHtml = (compra.listaDetalleCompra || compra.detallesCom || []).map(d => {
            const objProd = d.idProducto || d.producto || {};
            const costoU = d.precioCostoUnitario ?? d.precio_costo_unitario ?? 0;
            const loteNum = d.lote?.numeroLote ?? d.lote?.numero_lote ?? d.numeroLote ?? '';
            
            return `
            <tr class="border-b border-[#334155] last:border-0">
                <td class="p-3 text-[#CBD5E1]">${objProd.nombreDescripcion ?? objProd.nombre_descripcion ?? 'Producto'}${loteNum ? ` &middot; Lote: ${loteNum}` : ''}</td>
                <td class="p-3 text-slate-400">${d.cantidad ?? 0}</td>
                <td class="p-3 text-slate-400">${formatMoney(costoU)}</td>
                <td class="p-3 text-[#F8FAFC] font-semibold">${formatMoney((d.cantidad ?? 0) * costoU)}</td>
            </tr>
            `;
        }).join('');

        showModal(`
            <div class="p-6">
                <div class="flex justify-between items-center mb-6">
                    <h3 class="text-xl font-bold text-[#F8FAFC]">Detalle de Compra FAC-${compra.serieCorrelativa}</h3>
                    <button class="text-[#CBD5E1] hover:text-[#F8FAFC] bg-[#1E293B] hover:bg-[#334155] rounded-lg p-2 transition-colors border border-[#334155]" onclick="closeModal(event)"><i class="bi bi-x-lg"></i></button>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4 text-sm">
                    <div><span class="block text-slate-400 text-xs uppercase font-bold mb-1">Proveedor</span><span class="text-[#CBD5E1] font-semibold">${compra.idProveedor?.nombreRazonSocial ?? compra.proveedor?.nombre_RazonSocial ?? 'N/A'}</span></div>
                    <div><span class="block text-slate-400 text-xs uppercase font-bold mb-1">Fecha</span><span class="text-[#CBD5E1] font-semibold">${compra.fechaCompra ? new Date(compra.fechaCompra).toLocaleDateString() : ''}</span></div>
                    <div><span class="block text-slate-400 text-xs uppercase font-bold mb-1">Total</span><span class="text-[#CBD5E1] font-semibold">${formatMoney(compra.montoTotal ?? 0)}</span></div>
                </div>
                <div class="overflow-x-auto rounded-xl border border-[#334155]">
                    <table class="w-full text-left border-collapse">
                        <thead>
                            <tr class="bg-[#1E293B] border-b border-[#334155]">
                                <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Producto</th>
                                <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Cant.</th>
                                <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Costo U.</th>
                                <th class="p-3 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Subtotal</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-[#334155]">
                            ${detallesHtml || `<tr><td colspan="4" class="p-4 text-center text-slate-400">Sin productos.</td></tr>`}
                        </tbody>
                    </table>
                </div>
            </div>
        `, 'max-w-3xl');
    };

    window.switchComprasTab = (tab) => {
        window.estadoVistaCompras.activeTab = tab;
        const isOC = tab === 'oc';
        document.getElementById('tab-panel-oc').classList.toggle('hidden', !isOC);
        document.getElementById('tab-panel-cr').classList.toggle('hidden', isOC);
        
        const btnOc = document.getElementById('tab-btn-oc');
        btnOc.classList.toggle('border-emerald-500', isOC);
        btnOc.classList.toggle('text-[#F8FAFC]', isOC);
        btnOc.classList.toggle('border-transparent', !isOC);
        btnOc.classList.toggle('text-slate-400', !isOC);
        
        const btnCr = document.getElementById('tab-btn-cr');
        btnCr.classList.toggle('border-emerald-500', !isOC);
        btnCr.classList.toggle('text-[#F8FAFC]', !isOC);
        btnCr.classList.toggle('border-transparent', isOC);
        btnCr.classList.toggle('text-slate-400', isOC);

        const searchInput = document.getElementById('compras-search-input');
        searchInput.value = isOC ? window.estadoVistaCompras.busquedaOC : window.estadoVistaCompras.busquedaCR;
        searchInput.placeholder = isOC ? 'Buscar por N° OC o proveedor...' : 'Buscar por N° Factura o proveedor...';
    };

    let searchTimeout;
    window.onComprasSearchInput = (value) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            if (window.estadoVistaCompras.activeTab === 'oc') {
                window.estadoVistaCompras.busquedaOC = value;
                window.estadoVistaCompras.pageOC = 0; 
                window.fetchAndRenderOCHistory();
            } else {
                window.estadoVistaCompras.busquedaCR = value;
                window.estadoVistaCompras.pageCR = 0; 
                window.fetchAndRenderCRHistory();
            }
        }, 400);
    };

    // Llamadas iniciales
    fetchAndRenderOCHistory();
    fetchAndRenderCRHistory();
    updateComprasKPIs(); // <-- LLAMADA INICIAL A LOS KPIs DINÁMICOS
}

window.renderCompras = renderCompras;