async function renderInventario(c) {
    // 1. Inicializamos estado de paginación y filtros si no existen
    state.inventarioPage = state.inventarioPage || 0;
    state.inventarioFilter = state.inventarioFilter || { search: '', category: 'Todos' };

    // 2. Traemos las categorías para el filtro
    const categorias = await api.getCategorias();

    // 3. Traemos SOLO la página actual desde el servidor (paginación real)
    const pageData = await api.getProductsPaginated(
        state.inventarioPage, 
        10, 
        state.inventarioFilter.search, 
        state.inventarioFilter.category === 'Todos' ? '' : state.inventarioFilter.category
    );
    
    state.caches.products = pageData.content || [];

    // 4. Cálculos de Paginación
    const startRecord = pageData.totalElements === 0 ? 0 : (pageData.number * 10) + 1;
    const endRecord = Math.min((pageData.number + 1) * 10, pageData.totalElements);

    // 5. Renderizado de filas
    const rows = state.caches.products.map(p => `
        <tr class="hover:bg-[#111827]/40 transition-colors border-b border-[#334155] last:border-0">
            <td class="p-4 whitespace-nowrap">
                <strong class="text-[#F8FAFC]">${p.codigo_unico || 'S/C'}</strong><br>
                <small class="text-[#CBD5E1]"><i class="bi bi-barcode"></i> ${p.codigo_barras || 'S/B'}</small>
            </td>
            <td class="p-4">
                <strong class="text-[#F8FAFC]">${p.nombre_descripcion || 'Sin nombre'}</strong><br>
                <small class="text-[#CBD5E1]">${p.categoria && p.categoria.nombreCategoria ? p.categoria.nombreCategoria : 'General'}</small>
            </td>
            <td class="p-4 whitespace-nowrap text-[#F8FAFC] font-medium">${formatMoney(p.precio_venta || 0)}</td>
            <td class="p-4 whitespace-nowrap">
                <span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${p.stock <= p.stock_minimo ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'}">
                    ${p.stock} ${p.unidad && p.unidad.nombre ? p.unidad.nombre : 'Unid'}
                </span>
                ${p.maneja_lote ? '<br><span class="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 text-[10px] border border-blue-500/30 font-bold"><i class="bi bi-layers-half"></i> Lotes</span>' : ''}
            </td>
            <td class="p-4 whitespace-nowrap text-right">
                <button class="p-2 text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-[#334155] rounded-lg transition-colors" onclick="openProductModal(${p.id_producto})" title="Editar">
                    <i class="bi bi-pencil-square text-lg"></i>
                </button>
                ${p.maneja_lote ? `
                    <button class="p-2 text-blue-400 hover:text-blue-300 hover:bg-blue-600/20 rounded-lg transition-colors ml-1" onclick="openLotesModal(${p.id_producto}, '${(p.nombre_descripcion || '').replace(/'/g, "\\'")}')" title="Ver Lotes">
                        <i class="bi bi-boxes text-lg"></i>
                    </button>
                ` : ''}
                <button class="p-2 text-sky-400 hover:text-sky-300 hover:bg-sky-600/20 rounded-lg transition-colors ml-1" onclick="openKardexModal(${p.id_producto})" title="Kardex">
                    <i class="bi bi-file-earmark-spreadsheet text-lg"></i>
                </button>
            </td>
        </tr>
    `).join('');

    c.innerHTML = `
        <div class="mb-6 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4" data-aos="fade-down">
            <div>
                <h2 class="text-2xl font-bold text-[#F8FAFC] tracking-tight">Inventario y Catálogo</h2>
                <p class="text-sm text-[#CBD5E1] mt-1">Administración del catálogo, lotes y Kardex.</p>
            </div>
            <div class="flex gap-2">
                <button class="bg-[#1E293B] border border-[#334155] text-[#CBD5E1] hover:bg-[#334155] hover:text-emerald-400 px-3 py-2 rounded-xl font-semibold transition-all flex items-center gap-2 shadow-sm" onclick="exportProducts()" title="Exportar a Excel">
                    <i class="bi bi-file-earmark-spreadsheet"></i> <span class="hidden sm:inline">Exportar</span>
                </button>
                <button class="bg-[#1E293B] border border-[#334155] text-[#CBD5E1] hover:bg-[#334155] hover:text-blue-400 px-3 py-2 rounded-xl font-semibold transition-all flex items-center gap-2 shadow-sm" onclick="importProducts()" title="Importar masivamente">
                    <i class="bi bi-cloud-arrow-up"></i> <span class="hidden sm:inline">Importar</span>
                </button>
                <button class="bg-blue-600 hover:bg-blue-700 text-[#F8FAFC] px-4 py-2 rounded-xl font-semibold shadow-sm shadow-blue-600/20 transition-all flex items-center gap-2" onclick="openProductModal()">
                    <i class="bi bi-plus-lg"></i> Nuevo Producto
                </button>
            </div>
        </div>

        <div class="bg-[#1E293B] rounded-2xl shadow-sm border border-[#334155] overflow-hidden" data-aos="fade-up">
            <!-- Toolbar de Filtros -->
            <div class="p-4 border-b border-[#334155] bg-[#111827] flex flex-col sm:flex-row gap-4">
                <div class="relative w-full sm:max-w-md">
                    <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <i class="bi bi-search text-slate-400"></i>
                    </div>
                    <input type="text" id="i-search" class="block w-full pl-10 pr-4 py-2.5 border border-[#334155] rounded-xl leading-5 bg-[#1F2937] text-[#F8FAFC] placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-shadow" placeholder="Buscar por código, barras o nombre..." value="${state.inventarioFilter.search}">
                </div>
                
                <div class="w-full sm:max-w-xs">
                    <select id="i-category" class="block w-full py-2.5 px-3 border border-[#334155] rounded-xl leading-5 bg-[#1F2937] text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-shadow" onchange="setInventarioFilter('category', this.value)">
                        <option value="Todos" ${state.inventarioFilter.category === 'Todos' ? 'selected' : ''}>Todas las Categorías</option>
                        ${categorias.map(c => `<option value="${c}" ${state.inventarioFilter.category === c ? 'selected' : ''}>${c}</option>`).join('')}
                    </select>
                </div>
            </div>

            <!-- Tabla -->
            <div class="overflow-x-auto custom-scrollbar">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="bg-[#111827] border-b border-[#334155]">
                            <th class="p-4 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Código / Barras</th>
                            <th class="p-4 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Producto / Categoría</th>
                            <th class="p-4 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Precio</th>
                            <th class="p-4 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Stock</th>
                            <th class="p-4 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider text-right">Acciones</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-[#334155]">
                        ${rows || '<tr><td colspan="5" class="p-12 text-center text-[#CBD5E1]"><i class="bi bi-inbox text-3xl opacity-50 block mb-2"></i>No hay productos registrados en el inventario.</td></tr>'}
                    </tbody>
                </table>
            </div>

            <!-- Controles de Paginación -->
            <div class="flex justify-between items-center p-4 border-t border-[#334155] bg-[#111827]">
                <span class="text-xs text-[#CBD5E1]">Mostrando del ${startRecord} al ${endRecord} de ${pageData.totalElements || 0} productos</span>
                <div class="flex gap-2">
                    <button onclick="window.cambiarPaginaInventario(${pageData.number - 1})" class="px-3 py-1.5 rounded-lg border border-[#334155] text-xs text-[#F8FAFC] hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed" ${pageData.first ? 'disabled' : ''}>Anterior</button>
                    <button onclick="window.cambiarPaginaInventario(${pageData.number + 1})" class="px-3 py-1.5 rounded-lg border border-[#334155] text-xs text-[#F8FAFC] hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed" ${pageData.last ? 'disabled' : ''}>Siguiente</button>
                </div>
            </div>
        </div>
    `;

    // Lógica de Retardo (Debounce) para la barra de búsqueda
    setTimeout(() => {
        const searchInput = document.getElementById('i-search');
        if (searchInput) {
            if (state.inventarioFilter.search !== '') {
                searchInput.focus();
                searchInput.setSelectionRange(searchInput.value.length, searchInput.value.length);
            }
            
            searchInput.addEventListener('input', e => {
                clearTimeout(window.inventarioSearchTimeout);
                window.inventarioSearchTimeout = setTimeout(() => {
                    state.inventarioPage = 0; // Regresamos a la página 0 al buscar
                    state.inventarioFilter.search = e.target.value;
                    renderInventario(c); // Recargamos para traer datos de la BD
                }, 450);
            });
        }
    }, 50);
}

// Controladores de Paginación y Filtros
window.cambiarPaginaInventario = (newPage) => {
    if (newPage < 0) return;
    state.inventarioPage = newPage;
    renderInventario(document.getElementById('main-area'));
};

window.setInventarioFilter = (key, val) => {
    state.inventarioFilter[key] = val;
    state.inventarioPage = 0; // Regresamos a la primera página al cambiar un filtro
    renderInventario(document.getElementById('main-area'));
};

// ==========================================
// EXPORTAR / IMPORTAR PRODUCTOS
// ==========================================
window.exportProducts = async () => {
    Swal.fire({
        title: 'Preparando documento...',
        text: 'Descargando el catálogo de productos. Por favor, espera.',
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading(); }
    });

    try {
        // Usamos el endpoint /todos para traer toda la data sin paginación
        const allProducts = await api.getProducts();
        
        // Filtramos localmente igual que en pantalla
        const f = state.inventarioFilter;
        const fullData = allProducts.filter(p => {
            const catName = p.categoria?.nombreCategoria || 'General';
            const matchCat = f.category === 'Todos' || catName === f.category;
            const s = f.search.toLowerCase();
            const matchSearch = !s || 
                                (p.nombre_descripcion || '').toLowerCase().includes(s) || 
                                (p.codigo_unico || '').toLowerCase().includes(s) || 
                                (p.codigo_barras || '').toLowerCase().includes(s);
            return matchCat && matchSearch;
        });

        if (fullData.length === 0) {
            return Swal.fire('Sin Datos', 'No hay productos para exportar con este filtro.', 'warning');
        }

        const headers = ['CODIGO INTERNO', 'CODIGO BARRAS', 'NOMBRE / DESCRIPCION', 'CATEGORIA', 'PRECIO MINORISTA', 'PRECIO MAYORISTA', 'PRECIO DISTRIBUIDOR', 'STOCK', 'STOCK MINIMO', 'UNIDAD MEDIDA', 'MANEJA LOTE'];
        const csvRows = [];
        
        fullData.forEach(p => {
            csvRows.push([
                `"${String(p.codigo_unico || '')}"`,
                `"${String(p.codigo_barras || '')}"`,
                `"${String(p.nombre_descripcion || '').replace(/"/g, '""')}"`,
                `"${String(p.categoria?.nombreCategoria || '')}"`,
                `"${p.precio_venta || 0}"`,
                `"${p.precio_mayorista || 0}"`,
                `"${p.precio_distribuidor || 0}"`,
                `"${p.stock || 0}"`,
                `"${p.stock_minimo || 0}"`,
                `"${String(p.unidad?.nombre || '')}"`,
                `"${p.maneja_lote ? 'SI' : 'NO'}"`
            ]);
        });

        const csvContent = "\uFEFF" + [headers.join(','), ...csvRows.map(r => r.join(','))].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `Catalogo_Productos_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        Swal.close();
    } catch (e) {
        console.error("Error al exportar:", e);
        Swal.fire({
            title: 'Error de Exportación',
            text: e.message || 'Hubo un problema al crear el archivo Excel.',
            icon: 'error',
            customClass: { popup: 'rounded-2xl' }
        });
    }
};

window.importProducts = () => {
    Swal.fire({
        title: 'Importar Productos',
        html: `
            <div class="text-left text-sm text-slate-600 mb-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <p class="font-bold text-slate-800 mb-1">Formato admitido: Archivo CSV (separado por comas)</p>
                El archivo debe tener las siguientes columnas en este orden exacto:<br>
                <code class="text-[10px] sm:text-[11px] text-blue-600 block mt-2 p-2 bg-blue-50 rounded">ID_CATEGORIA, ID_MEDIDA, COD_UNICO, COD_BARRAS, NOMBRE, P_MINORISTA, P_MAYORISTA, P_DISTRIBUIDOR, STOCK, STOCK_MIN</code>
                <p class="text-[10px] text-slate-500 mt-2">* ID_CATEGORIA y ID_MEDIDA: Usa el ID numérico de la BD.<br>* Los precios deben usar punto (.) para los decimales.</p>
            </div>
            <input type="file" id="file-import" class="w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer" accept=".csv">
        `,
        showCancelButton: true,
        confirmButtonText: '<i class="bi bi-cloud-arrow-up"></i> Iniciar Importación',
        cancelButtonText: 'Cancelar',
        customClass: { popup: 'rounded-2xl' },
        preConfirm: () => {
            const file = document.getElementById('file-import').files[0];
            if (!file) Swal.showValidationMessage('Por favor selecciona un archivo CSV.');
            return file;
        }
    }).then((result) => {
        if (result.isConfirmed) {
            const file = result.value;
            const reader = new FileReader();
            
            reader.onload = async (e) => {
                const content = e.target.result;
                const lines = content.split(/\r?\n/).filter(line => line.trim() !== '');
                
                let importados = 0;
                let errores = 0;

                Swal.fire({
                    title: 'Procesando archivo...',
                    html: `Subiendo registro <b id="csv-progress">0</b> de ${lines.length}`,
                    allowOutsideClick: false,
                    didOpen: () => { Swal.showLoading(); }
                });

                for (let i = 0; i < lines.length; i++) {
                    const line = lines[i];
                    const cols = line.split(',').map(c => c.trim().replace(/^"|"$/g, ''));
                    
                    // Saltar headers
                    if (i === 0 && isNaN(parseInt(cols[0]))) continue; 

                    // Se exigen al menos las columnas básicas
                    if (cols.length >= 8) {
                        const prodDTO = {
                            idProducto: 0,
                            idCategoria: parseInt(cols[0]) || 1, // Por defecto 1 si falla
                            idUnidadMedida: parseInt(cols[1]) || 1,
                            codigoUnico: cols[2] || '',
                            codigoBarras: cols[3] || '',
                            nombreDescripcion: cols[4] || 'Sin Nombre',
                            precioVenta: parseFloat(cols[5]) || 0.0,
                            precioMayorista: parseFloat(cols[6]) || parseFloat(cols[5]) || 0.0,
                            precioDistribuidor: parseFloat(cols[7]) || parseFloat(cols[5]) || 0.0,
                            stock: parseInt(cols[8]) || 0,
                            stockMinimo: parseInt(cols[9]) || 0,
                            manejaLote: false, // Por defecto al importar básico no manejamos lotes
                            idEstado: 19 // 19 = Activo (ajústalo según tu BD)
                        };

                        try {
                            await api.saveProduct(prodDTO, null, null);
                            importados++;
                        } catch (err) {
                            console.error(`Error al importar línea ${i + 1}:`, err);
                            errores++;
                        }
                    } else {
                        errores++;
                    }

                    const progEl = document.getElementById('csv-progress');
                    if (progEl) progEl.innerText = i + 1;
                }

                Swal.fire({
                    title: 'Importación Completada',
                    text: `Se registraron ${importados} productos correctamente.${errores > 0 ? ` (Hubo ${errores} filas con errores o incompletas).` : ''}`,
                    icon: errores === 0 ? 'success' : 'warning',
                    customClass: { popup: 'rounded-2xl' }
                });

                if (typeof window.renderInventario === 'function') {
                    window.renderInventario(document.getElementById('main-area'));
                }
            };

            reader.readAsText(file);
        }
    });
};

// ==========================================
// FORMULARIO MODAL DE PRODUCTO (CREAR / EDITAR)
// ==========================================
window.openProductModal = async (id = null) => {
    let p;

    if (id) {
        try {
            p = await api.getProductById(id)
        } catch (error) {
            Swal.fire('Error', 'No se pudo cargar el producto.', 'error');
            return;
        }
    } else {

        p = {
            codigo_unico: '',
            codigo_barras: '',
            nombre_descripcion: '',
            categoria: { nombreCategoria: '' },
            unidad: { nombre: '' },
            precio_venta: 0,
            precio_mayorista: 0,
            precio_distribuidor: 0,
            stock: 0,
            stock_minimo: 0,
            maneja_lote: false,
            imagen_url: ''
        };
    }

    const categorias = await api.getCategorias();
    const medidas = await api.getMedidas();
    const isNew = !id;
    const catName = p.categoria && p.categoria.nombreCategoria ? p.categoria.nombreCategoria : '';
    const unitName = p.unidad && p.unidad.nombre ? p.unidad.nombre : '';

    showModal(`
        <div class="p-6 text-[#F8FAFC]">
            <div class="flex justify-between items-center mb-6">
                <h3 class="text-xl font-bold text-[#F8FAFC]">${id ? 'Editar' : 'Nuevo'} Maestro de Producto</h3>
                <button class="text-[#CBD5E1] hover:text-[#F8FAFC] bg-[#111827] hover:bg-[#334155] rounded-lg p-2 transition-colors" onclick="closeModal(event)"><i class="bi bi-x-lg"></i></button>
            </div>

            <form id="prod-form" class="space-y-4">
                <input type="hidden" id="p-id" value="${id || ''}">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div class="space-y-4">
                        <div class="p-4 bg-[#111827] border border-[#334155] rounded-2xl space-y-3">
                            <h4 class="text-xs font-bold text-[#CBD5E1] uppercase tracking-wide flex items-center gap-1.5"><i class="bi bi-info-circle-fill"></i> Datos Principales</h4>

                            <div>
                                <label class="block text-xs font-semibold text-[#CBD5E1] mb-1">Nombre del Producto</label>
                                <input type="text" id="p-name" class="w-full rounded-xl border border-[#334155] focus:border-blue-500 focus:ring-blue-500 py-2 px-3" value="${p.nombre_descripcion || ''}" required>
                            </div>
                            <div class="grid grid-cols-2 gap-3">
                                <div>
                                    <label class="block text-xs font-semibold text-[#CBD5E1] mb-1">Código Único</label>
                                    <input type="text" id="p-code" class="w-full rounded-xl border border-[#334155] focus:border-blue-500 focus:ring-blue-500 py-2 px-3 font-mono" value="${p.codigo_unico || ''}" maxlength="10" required>
                                </div>
                                <div>
                                    <label class="block text-xs font-semibold text-[#CBD5E1] mb-1">Código de Barras</label>
                                    <input type="text" id="p-barcode" class="w-full rounded-xl border border-[#334155] focus:border-blue-500 focus:ring-blue-500 py-2 px-3" value="${p.codigo_barras || ''}">
                                </div>
                            </div>
                            <div class="grid grid-cols-2 gap-3">
                                <div>
                                    <label class="block text-xs font-semibold text-[#CBD5E1] mb-1">Categoría</label>
                                    <input type="text" id="p-cat" class="w-full rounded-xl border border-[#334155] focus:border-blue-500 focus:ring-blue-500 py-2 px-3" value="${catName}" list="cat-list" autocomplete="off" required>
                                    <datalist id="cat-list">${categorias.map(c => `<option value="${c}">${c}</option>`).join('')}</datalist>
                                </div>
                                <div>
                                    <label class="block text-xs font-semibold text-[#CBD5E1] mb-1">Unidad de Medida</label>
                                    <input type="text" id="p-unit" class="w-full rounded-xl border border-[#334155] focus:border-blue-500 focus:ring-blue-500 py-2 px-3" value="${unitName}" list="unit-list" autocomplete="off" required>
                                    <datalist id="unit-list">${medidas.map(u => `<option value="${u}">${u}</option>`).join('')}</datalist>
                                </div>
                            </div>

                            <div class="${isNew ? 'hidden' : 'mt-3'}">
                                <label class="block text-xs font-semibold text-[#CBD5E1] mb-1">Estado del Producto</label>
                                <select id="p-estado" class="w-full rounded-xl border border-[#334155] focus:border-blue-500 focus:ring-blue-500 py-2 px-3">
                                    <option value="19" ${(!p.estado || p.estado.id_estado === 19) ? 'selected' : ''}>Activo</option>
                                    <option value="20" ${p.estado && p.estado.id_estado === 20 ? 'selected' : ''}>Inactivo</option>
                                </select>
                            </div>
                        </div>

                        <div class="p-4 bg-[#111827] border border-[#334155] rounded-2xl space-y-3">
                            <h4 class="text-xs font-bold text-[#CBD5E1] uppercase tracking-wide flex items-center gap-1.5"><i class="bi bi-tag-fill"></i> Precios y Stock</h4>
                            <div class="grid grid-cols-3 gap-2">
                                <div>
                                    <label class="block text-[10px] font-semibold text-[#CBD5E1] mb-1">P. Minorista</label>
                                    <input type="text" inputmode="decimal" step="0.01" id="p-price" class="w-full rounded-xl border border-[#334155] focus:border-blue-500 focus:ring-blue-500 py-1.5 px-3" value="${p.precio_venta || 0}" required>
                                </div>
                                <div>
                                    <label class="block text-[10px] font-semibold text-[#CBD5E1] mb-1">P. Mayorista</label>
                                    <input type="text" inputmode="decimal" step="0.01" id="p-price-may" class="w-full rounded-xl border border-[#334155] focus:border-blue-500 focus:ring-blue-500 py-1.5 px-3" value="${p.precio_mayorista || p.precio_venta || 0}" required>
                                </div>
                                <div>
                                    <label class="block text-[10px] font-semibold text-[#CBD5E1] mb-1">P. Distribuidor</label>
                                    <input type="text" inputmode="decimal" step="0.01" id="p-price-dist" class="w-full rounded-xl border border-[#334155] focus:border-blue-500 focus:ring-blue-500 py-1.5 px-3" value="${p.precio_distribuidor || p.precio_venta || 0}" required>
                                </div>
                            </div>
                            <div class="grid grid-cols-2 gap-3">
                                <div>
                                    <label class="block text-xs font-semibold text-[#CBD5E1] mb-1">Stock Mínimo</label>
                                    <input type="text" inputmode="numeric" id="p-min" class="w-full rounded-xl border border-[#334155] focus:border-blue-500 focus:ring-blue-500 py-2 px-3" value="${p.stock_minimo || 0}" required>
                                </div>
                                <div>
                                    <label class="block text-xs font-semibold text-[#CBD5E1] mb-1">Stock Actual</label>
                                    <input type="text" inputmode="numeric" id="p-stock" class="w-full rounded-xl border border-[#334155] py-2 px-3" value="${p.stock || 0}" ${!isNew ? 'disabled' : ''} ${isNew && p.maneja_lote ? 'disabled' : ''}>
                                    <small id="stock-lote-msg" class="${isNew && p.maneja_lote ? '' : 'hidden'} text-[10px] text-[#CBD5E1] mt-1 block">Gestionado por lotes/compras</small>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="space-y-4">
                        <div class="p-4 bg-[#111827] border border-[#334155] rounded-2xl space-y-3">
                            <h4 class="text-xs font-bold text-[#CBD5E1] uppercase tracking-wide flex items-center gap-1.5"><i class="bi bi-image-fill"></i> Imagen del Producto</h4>
                            <div class="border-2 border-dashed border-[#334155] rounded-2xl p-6 text-center hover:bg-[#1E293B] transition-colors cursor-pointer relative overflow-hidden" id="img-drop-zone" style="min-height: 120px;">
                                <input type="file" id="p-img-file" accept="image/jpeg, image/png" style="display:none">
                                <div class="space-y-1 relative z-10" id="img-dz-content">
                                    <i class="bi bi-cloud-arrow-up text-3xl text-[#CBD5E1]"></i>
                                    <p class="text-xs text-[#CBD5E1]">Clic para cambiar imagen</p>
                                </div>
                                <img class="absolute inset-0 w-full h-full object-contain bg-[#1E293B] rounded-2xl ${p.imagen_url ? '' : 'hidden'}" id="img-preview" src="${p.imagen_url || ''}">
                                <input type="hidden" id="p-img-data" value="${p.imagen_url || ''}">
                            </div>
                        </div>

                        <div class="p-4 bg-[#111827] border border-[#334155] rounded-2xl space-y-4">
                            <h4 class="text-xs font-bold text-[#CBD5E1] uppercase tracking-wide flex items-center gap-1.5"><i class="bi bi-shield-fill-check"></i> Certificación y Lotes</h4>

                            <div class="flex justify-between items-center bg-[#1E293B] p-2.5 rounded-xl border border-[#334155]">
                                <span class="text-xs font-semibold text-[#CBD5E1]">Maneja Lote</span>
                                <label class="relative inline-flex items-center cursor-pointer">
                                    <input type="checkbox" id="p-lote" onchange="toggleLoteSection(); toggleStockPorLote()" class="sr-only peer" ${p.maneja_lote ? 'checked' : ''} ${!isNew ? 'disabled' : ''}>
                                    <div class="w-11 h-6 bg-[#334155] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-350 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600 peer-disabled:opacity-50"></div>
                                </label>
                            </div>

                            <div id="lote-section" class="${p.maneja_lote && isNew ? '' : 'hidden'} p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 space-y-2">
                                <div class="grid grid-cols-1 md:grid-cols-3 gap-2">
                                    <div>
                                        <label class="block text-[10px] font-bold text-blue-400 uppercase mb-1">N° de Lote Inicial</label>
                                        <input type="text" id="l-num" class="w-full rounded-lg border border-blue-500/30 py-1 text-xs px-2 font-mono uppercase" placeholder="LOTE-001">
                                    </div>
                                    <div>
                                        <label class="block text-[10px] font-bold text-blue-400 uppercase mb-1">Stock Inicial Lote</label>
                                        <input type="text" inputmode="numeric" id="l-stock" class="w-full rounded-lg border border-blue-500/30 py-1 text-xs px-2 font-bold text-center" value="0" min="0" onchange="document.getElementById('p-stock').value = this.value">
                                    </div>
                                    <div>
                                        <label class="block text-[10px] font-bold text-blue-400 uppercase mb-1">Fecha Entrada Lote</label>
                                        <input type="date" id="l-date" class="w-full rounded-lg border border-blue-500/30 py-1 text-xs px-2" value="${new Date().toISOString().split('T')[0]}">
                                    </div>
                                </div>
                            </div>

                            <div id="cert-toggle-wrapper" class="${p.maneja_lote && isNew ? '' : 'hidden'} space-y-3">
                                <div class="flex justify-between items-center bg-[#1E293B] p-2.5 rounded-xl border border-[#334155]">
                                    <span class="text-xs font-semibold text-[#CBD5E1]">Requiere Certificado</span>
                                    <label class="relative inline-flex items-center cursor-pointer">
                                        <input type="checkbox" id="p-cert" onchange="toggleCertSection()" class="sr-only peer">
                                        <div class="w-11 h-6 bg-[#334155] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-350 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                                    </label>
                                </div>

                                <div id="cert-section" class="hidden p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 space-y-3">
                                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                                        <div>
                                            <label class="block text-[10px] font-bold text-amber-400 uppercase mb-1">N° de Certificado</label>
                                            <input type="text" id="c-num" class="w-full rounded-lg border border-amber-500/30 py-1 text-xs px-2 uppercase" placeholder="CERT-0001">
                                        </div>
                                        <div>
                                            <label class="block text-[10px] font-bold text-amber-400 uppercase mb-1">Fecha de Emisión</label>
                                            <input type="date" id="c-date" class="w-full rounded-lg border border-amber-500/30 py-1 text-xs px-2" value="${new Date().toISOString().split('T')[0]}">
                                        </div>
                                    </div>
                                    <div>
                                        <label class="block text-[10px] font-bold text-amber-400 uppercase mb-1">Documento del Certificado (PDF)</label>
                                        <div class="border-2 border-dashed border-amber-500/30 rounded-xl p-4 text-center hover:bg-amber-500/10 transition-colors cursor-pointer" id="pdf-drop-zone">
                                            <input type="file" id="p-pdf-file" accept="application/pdf" style="display:none">
                                            <p class="text-xs text-[#CBD5E1]" id="pdf-file-name"><i class="bi bi-file-earmark-pdf-fill text-amber-400 mr-1"></i> Seleccionar Certificado PDF</p>
                                            <input type="hidden" id="p-pdf-data" value="">
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="flex justify-end gap-3 pt-6 border-t border-[#334155]">
                    <button type="button" class="px-5 py-2.5 rounded-xl border border-[#334155] text-[#CBD5E1] font-semibold hover:bg-[#111827] transition-colors" onclick="closeModal()">Cancelar</button>
                    <button type="submit" class="px-6 py-2.5 rounded-xl bg-blue-600 text-white font-bold shadow-md shadow-blue-600/20 hover:bg-blue-700 transition-all flex items-center gap-1.5">
                        <i class="bi bi-save"></i> ${isNew ? 'Guardar Producto' : 'Actualizar Cambios'}
                    </button>
                </div>
            </form>
        </div>
    `, 'max-w-4xl');
    function sanitizeIntegerInput(input) {
        input.value = input.value.replace(/[^\d]/g, '');
    }

    function sanitizeDecimalInput(input) {
        let v = input.value.replace(/[^\d.]/g, '');
        const parts = v.split('.');
        if (parts.length > 2) v = parts[0] + '.' + parts.slice(1).join('');
        input.value = v;
    }

    ['p-price', 'p-price-may', 'p-price-dist'].forEach(id => {
        const input = document.getElementById(id);
        input.addEventListener('input', () => sanitizeDecimalInput(input));
    });

    ['p-min', 'p-stock', 'l-stock'].forEach(id => {
        const input = document.getElementById(id);
        if (input) input.addEventListener('input', () => sanitizeIntegerInput(input));
    });

    const pCodeInput = document.getElementById('p-code');
    pCodeInput.addEventListener('input', () => {
        pCodeInput.value = pCodeInput.value.replace(/\D/g, '').slice(0, 10);
    });

    // ─── Controladores visuales dinámicos ───────────────────────────────────
    window.toggleLoteSection = () => {
        const checked = document.getElementById('p-lote').checked;
        const isNewLocal = !document.getElementById('p-id').value;
        document.getElementById('lote-section').classList.toggle('hidden', !(checked && isNewLocal));
        document.getElementById('cert-toggle-wrapper').classList.toggle('hidden', !(checked && isNewLocal));
        if (!checked) {
            document.getElementById('p-cert').checked = false;
            document.getElementById('cert-section').classList.add('hidden');
        }
    };

    window.toggleCertSection = () => {
        const checked = document.getElementById('p-cert').checked;
        document.getElementById('cert-section').classList.toggle('hidden', !checked);
    };

    window.toggleStockPorLote = () => {
        const manejaLote = document.getElementById('p-lote').checked;
        const stockInput = document.getElementById('p-stock');
        const stockMsg = document.getElementById('stock-lote-msg');
        const isNewLocal = !document.getElementById('p-id').value;

        if (!isNewLocal) { stockInput.disabled = true; return; }

        if (manejaLote) {
            stockInput.disabled = true;
            stockInput.value = document.getElementById('l-stock').value || '';
            stockInput.required = false;
            stockMsg.classList.remove('hidden');
        } else {
            stockInput.disabled = false;
            stockInput.required = true;
            stockMsg.classList.add('hidden');
        }
    };


    // ─── Drag & Drop Image ──────────────────────────────────────────────────
    const imgDz   = document.getElementById('img-drop-zone');
    const imgFile = document.getElementById('p-img-file');
    const imgPreview = document.getElementById('img-preview');
    const imgData = document.getElementById('p-img-data');

    if (imgDz) {
        imgDz.addEventListener('click', () => imgFile.click());
        imgDz.addEventListener('dragover', e => { e.preventDefault(); imgDz.classList.add('bg-[#1E293B]'); });
        imgDz.addEventListener('dragleave', e => { e.preventDefault(); imgDz.classList.remove('bg-[#1E293B]'); });
        imgDz.addEventListener('drop', e => {
            e.preventDefault(); imgDz.classList.remove('bg-[#1E293B]');
            if (e.dataTransfer.files.length) handleImageFile(e.dataTransfer.files[0]);
        });
        imgFile.addEventListener('change', e => {
            if (e.target.files.length) handleImageFile(e.target.files[0]);
        });
    }

    function handleImageFile(file) {
        if (!file.type.match('image.*')) return Swal.fire('Error', 'Solo imágenes JPG/PNG', 'error');
        const reader = new FileReader();
        reader.onload = e => {
            imgPreview.src = e.target.result;
            imgPreview.classList.remove('hidden');
            imgData.value = e.target.result;
        };
        reader.readAsDataURL(file);
    }

    // ─── Drag & Drop PDF ────────────────────────────────────────────────────
    const pdfDz   = document.getElementById('pdf-drop-zone');
    const pdfFile = document.getElementById('p-pdf-file');
    const pdfName = document.getElementById('pdf-file-name');
    const pdfData = document.getElementById('p-pdf-data');

    if (pdfDz) {
        pdfDz.addEventListener('click', () => pdfFile.click());
        pdfDz.addEventListener('dragover', e => { e.preventDefault(); pdfDz.classList.add('bg-amber-500/10'); });
        pdfDz.addEventListener('dragleave', e => { e.preventDefault(); pdfDz.classList.remove('bg-amber-500/10'); });
        pdfDz.addEventListener('drop', e => {
            e.preventDefault(); pdfDz.classList.remove('bg-amber-500/10');
            if (e.dataTransfer.files.length) handlePdfFile(e.dataTransfer.files[0]);
        });
        pdfFile.addEventListener('change', e => {
            if (e.target.files.length) handlePdfFile(e.target.files[0]);
        });
    }

    function handlePdfFile(file) {
        if (file.type !== 'application/pdf') return Swal.fire('Error', 'Solo archivos PDF', 'error');
        pdfName.innerHTML = `<i class="bi bi-file-pdf-fill text-red-400"></i> ${file.name}`;
        pdfData.value = file.name;
    }

    document.getElementById('prod-form').addEventListener('submit', async ev => {
        ev.preventDefault();

        const pid = document.getElementById('p-id').value;
        const isNewP = !pid;
        const manejaLote = document.getElementById('p-lote').checked;
        const reqCert = document.getElementById('p-cert').checked;

        let initialStock = 0;
        if (!isNewP && !manejaLote) initialStock = parseInt(document.getElementById('p-stock').value) || 0;
        if (!isNewP && manejaLote) initialStock = p.stock;

        if (isNewP && manejaLote) {
            initialStock = parseInt(document.getElementById('l-stock')?.value) || 0;
            if (initialStock > 0) {
                if (!document.getElementById('l-num').value)
                    return Swal.fire('Error', 'Debe ingresar un número de lote inicial si el stock es mayor a cero.', 'error');
                if (reqCert && !document.getElementById('c-num').value)
                    return Swal.fire('Error', 'Debe ingresar el número de certificado.', 'error');
            }
        }

        if (isNewP && !manejaLote) {
            initialStock = parseInt(document.getElementById('p-stock').value) || 0;
        }

        const catVal   = document.getElementById('p-cat').value.trim();
        const unitVal  = document.getElementById('p-unit').value.trim();
        const basePrice = parseFloat(document.getElementById('p-price').value) || 0;
        const estadoId = isNewP ? 19 : parseInt(document.getElementById('p-estado').value);

        const prod = {
            idProducto:        isNewP ? 0 : parseInt(pid),
            codigoUnico:       document.getElementById('p-code').value,
            codigoBarras:       document.getElementById('p-barcode').value,
            nombreDescripcion: document.getElementById('p-name').value,
            precioVenta:       basePrice,
            precioMayorista:   parseFloat(document.getElementById('p-price-may').value) || basePrice,
            precioDistribuidor: parseFloat(document.getElementById('p-price-dist').value) || basePrice,
            stock:              initialStock,
            stockMinimo:        parseInt(document.getElementById('p-min').value) || 0,
            manejaLote:         manejaLote,
            imagenUrl:          document.getElementById('p-img-data').value,
            idCategoria:       catVal,
            idEstado:          estadoId,
            idUnidadMedida:    unitVal
        };

        let newLote = null;
        let newCertificado = null;
        if (isNewP && manejaLote && initialStock > 0) {
            newLote = {
                numeroLote: document.getElementById('l-num').value,
                stockLote: initialStock,
                fechaEntrada: document.getElementById('l-date').value + 'T00:00:00'
            };

            if (reqCert) {
                newCertificado = {
                    numero: document.getElementById('c-num')?.value || 'N/A',
                    fechaEmision: document.getElementById('c-date').value,
                    archivoUrl: document.getElementById('p-pdf-data').value || 'Certificado.pdf'
                };
            }
        }

        try {
           if (isNewP) {
                await api.saveProduct(prod, newLote, newCertificado);
            } else {
                await api.updateProduct(pid, prod);
            }

            closeModal();

            await renderInventario(document.getElementById('main-area'));

            await Swal.fire('¡Éxito!', isNewP ?
                            'Producto registrado en la Base de Datos' : 'Producto actualizado correctamente'
                            , 'success');
        } catch (error) {
            Swal.fire('Error del Servidor', error.message || 'No se pudo guardar el producto', 'error');
        }
    });
};

window.openKardexModal = async (productId) => {
    let p;

    try {
        p = await api.getProductById(productId);
    } catch (error) {
        Swal.fire('Error', 'No se pudo cargar el producto.', 'error');
        return;
    }

    let rawMovements = await api.getKardexProduct(productId);

    let movements = rawMovements.map(m => {
        const tipoNombre = m.idTipoMovimiento?.nombre?.toUpperCase() || 'AJUSTE';
        return {
            date: m.fecha || new Date().toISOString(),
            type: tipoNombre,
            quantity: m.cantidad || 0,
            lote: m.idLote?.numeroLote || 'Sin lote',
            reason: m.referencia || 'Sin referencia',
            cumulativeStock: 0
        };
    });

    movements.sort((a, b) => new Date(a.date) - new Date(b.date));

    let calculatedStock = 0;
    movements.forEach(m => {
        if (m.type === 'ENTRADA') calculatedStock += m.quantity;
        if (m.type === 'SALIDA')  calculatedStock -= m.quantity;
        if (m.type === 'AJUSTE')  calculatedStock  = m.quantity;
        m.cumulativeStock = calculatedStock;
    });

    window.currentKardexData = movements;

    const catName  = p.categoria && p.categoria.nombreCategoria ? p.categoria.nombreCategoria : 'General';
    const unitName = p.unidad && p.unidad.nombre ? p.unidad.nombre : 'Unid';

    showModal(`
        <div class="p-6 text-[#F8FAFC]">
            <div class="flex justify-between items-center mb-6 print-hidden">
                <h3 class="text-xl font-bold text-[#F8FAFC] flex items-center gap-2"><i class="bi bi-file-earmark-spreadsheet-fill text-sky-400"></i> Kardex de Producto</h3>
                <button class="text-[#CBD5E1] hover:text-[#F8FAFC] bg-[#111827] hover:bg-[#334155] rounded-lg p-2 transition-colors" onclick="closeModal(event)"><i class="bi bi-x-lg"></i></button>
            </div>

            <div id="kardex-print-area" class="space-y-4">
                <div class="border-b border-[#334155] pb-4">
                    <div class="flex justify-between items-start">
                        <div>
                            <h2 class="text-lg font-black text-[#F8FAFC]">${p.nombre_descripcion || 'Sin Nombre'}</h2>
                            <p class="text-xs text-[#CBD5E1] mt-1"><strong>Código:</strong> ${p.codigo_unico || 'N/A'} | <strong>Categoría:</strong> ${catName}</p>
                        </div>
                        <div class="text-right">
                            <span class="text-[10px] uppercase font-bold text-[#CBD5E1] tracking-wider">Stock Calculado</span>
                            <h2 class="text-2xl font-black text-emerald-400 leading-none mt-1">${calculatedStock} <span class="text-xs text-[#CBD5E1] font-medium">${unitName}</span></h2>
                        </div>
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-4 gap-3 bg-[#111827] p-4 border border-[#334155] rounded-2xl items-end print-hidden">
                    <div>
                        <label class="block text-[10px] font-bold text-[#CBD5E1] uppercase mb-1">Desde</label>
                        <input type="date" id="k-date-from" class="w-full rounded-xl border border-[#334155] py-1.5 text-xs">
                    </div>
                    <div>
                        <label class="block text-[10px] font-bold text-[#CBD5E1] uppercase mb-1">Hasta</label>
                        <input type="date" id="k-date-to" class="w-full rounded-xl border border-[#334155] py-1.5 text-xs">
                    </div>
                    <div>
                        <label class="block text-[10px] font-bold text-[#CBD5E1] uppercase mb-1">Tipo de Mov.</label>
                        <select id="k-type" class="w-full rounded-xl border border-[#334155] py-1.5 text-xs">
                            <option value="Todos">Todos</option>
                            <option value="ENTRADA">ENTRADA</option>
                            <option value="SALIDA">SALIDA</option>
                            <option value="AJUSTE">AJUSTE</option>
                        </select>
                    </div>
                    <div class="flex gap-2">
                        <button class="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-4 py-2 rounded-xl transition-all flex-grow shadow-sm flex items-center justify-center gap-1.5" onclick="filtrarKardex()">
                            <i class="bi bi-filter"></i> Filtrar
                        </button>
                        <button class="border border-[#334155] hover:bg-[#1E293B] text-[#CBD5E1] px-3 py-2 rounded-xl transition-colors" onclick="window.print()" title="Imprimir / PDF">
                            <i class="bi bi-printer-fill"></i>
                        </button>
                    </div>
                </div>

                <div class="grid grid-cols-3 gap-3 text-center" id="kardex-summary"></div>

                <div class="overflow-x-auto rounded-xl border border-[#334155]">
                    <table class="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr class="bg-[#111827] border-b border-[#334155]">
                                <th class="p-2.5 font-bold text-[#CBD5E1]">Fecha y Hora</th>
                                <th class="p-2.5 font-bold text-[#CBD5E1]">Tipo</th>
                                <th class="p-2.5 font-bold text-[#CBD5E1]">Referencia</th>
                                <th class="p-2.5 font-bold text-[#CBD5E1] text-right">Entrada</th>
                                <th class="p-2.5 font-bold text-[#CBD5E1] text-right">Salida</th>
                                <th class="p-2.5 font-bold text-[#CBD5E1] text-right bg-[#0B1120] border-l border-[#334155]">Stock Acum.</th>
                            </tr>
                        </thead>
                        <tbody id="kardex-tbody" class="divide-y divide-[#334155]">
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    `, 'max-w-4xl');

    filtrarKardex();
};

window.filtrarKardex = () => {
    const from = document.getElementById('k-date-from').value;
    const to   = document.getElementById('k-date-to').value;
    const type = document.getElementById('k-type').value;

    let filtered = window.currentKardexData;
    if (from) filtered = filtered.filter(m => new Date(m.date) >= new Date(from));
    if (to)   filtered = filtered.filter(m => new Date(m.date) <= new Date(to + 'T23:59:59'));
    if (type !== 'Todos') filtered = filtered.filter(m => m.type === type);

    let totIn = 0, totOut = 0;
    const finalStock = filtered.length > 0 ? filtered[filtered.length - 1].cumulativeStock : 0;

    filtered.forEach(m => {
        if (m.type === 'ENTRADA') totIn  += m.quantity;
        if (m.type === 'SALIDA')  totOut += m.quantity;
    });

    document.getElementById('kardex-summary').innerHTML = `
        <div class="bg-emerald-500/10 rounded-2xl p-3 border border-emerald-500/20">
            <span class="text-[9px] uppercase font-bold text-emerald-400 tracking-wide block">Entradas (Filtro)</span>
            <span class="text-lg font-black text-emerald-400 block mt-1">+${totIn}</span>
        </div>
        <div class="bg-red-500/10 rounded-2xl p-3 border border-red-500/20">
            <span class="text-[9px] uppercase font-bold text-red-400 tracking-wide block">Salidas (Filtro)</span>
            <span class="text-lg font-black text-red-400 block mt-1">-${totOut}</span>
        </div>
        <div class="bg-blue-500/10 rounded-2xl p-3 border border-blue-500/20">
            <span class="text-[9px] uppercase font-bold text-blue-400 tracking-wide block">Stock Final</span>
            <span class="text-lg font-black text-blue-400 block mt-1">${finalStock}</span>
        </div>
    `;

    document.getElementById('kardex-tbody').innerHTML = filtered.map(m => `
        <tr class="hover:bg-black/10 transition-colors">
            <td class="p-2.5 font-mono text-[#CBD5E1] whitespace-nowrap">${m.date.replace('T', ' ').substring(0, 19)}</td>
            <td class="p-2.5">
                <span class="inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${m.type === 'ENTRADA' ? 'bg-emerald-500/20 text-emerald-400' : m.type === 'SALIDA' ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'}">${m.type}</span>
            </td>
            <td class="p-2.5 text-[#CBD5E1]">${m.reason}</td>
            <td class="p-2.5 text-right font-semibold text-emerald-400">${m.type === 'ENTRADA' ? '+' + m.quantity : '-'}</td>
            <td class="p-2.5 text-right font-semibold text-red-400">${m.type === 'SALIDA' ? '-' + m.quantity : '-'}</td>
            <td class="p-2.5 text-right font-bold text-[#F8FAFC] bg-[#0B1120] border-l border-[#334155]">${m.cumulativeStock}</td>
        </tr>
    `).join('') || `<tr><td colspan="6" class="p-6 text-center text-[#CBD5E1] text-xs">No hay movimientos que coincidan con los filtros</td></tr>`;
};

// ─── Lotes ──────────────────────────────────────────────────────────────────
window.openLotesModal = async (productId, productName) => {
    state.currentLotesProductId   = productId;
    state.currentLotesProductName = productName;
    await renderLotesModalContent();
};

window.renderLotesModalContent = async () => {
    const lotes = await api.getLotesProduct(state.currentLotesProductId);

    const rows = lotes.map(l => `
        <tr class="hover:bg-black/10 transition-colors">
            <td class="p-3 font-mono font-bold text-[#F8FAFC]">${l.numero_lote || '-'}</td>
            <td class="p-3 text-[#CBD5E1]">${l.fecha_entrada ? new Date(l.fecha_entrada).toLocaleDateString('es-PE') : '-'}</td>
            <td class="p-3 text-[#F8FAFC] font-bold">${l.stock_lote} unid.</td>
            <td class="p-3">
                ${l.certi
                    ? `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-400"><i class="bi bi-file-pdf"></i> Certificado</span><br>
                       <small class="text-[#CBD5E1] text-[10px] font-mono block mt-0.5">${l.certi.archivo_url}</small>`
                    : '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-400"><i class="bi bi-exclamation-triangle"></i> Faltante</span>'}
            </td>
            <td class="p-3 text-right">
                ${l.certi
                    ? `<button class="p-1.5 text-blue-400 hover:bg-blue-500/10 rounded-lg transition-all"
                            onclick="alert('Descargando certificado ${l.certi.archivo_url}')"
                            title="Descargar">
                        <i class="bi bi-download"></i>
                    </button>`
                    : `<button
                        class="p-1.5 text-[#CBD5E1] hover:bg-[#334155] rounded-lg transition-all"
                        onclick="openCertificateForm(${l.id_lote})"
                        title="Subir certificado">
                        <i class="bi bi-upload"></i>
                    </button>`
                }
            </td>
        </tr>
    `).join('');

    const html = `
        <div class="p-6 text-[#F8FAFC]">
            <div class="flex justify-between items-center mb-6">
                <h3 class="text-xl font-bold text-[#F8FAFC]">Gestión de Lotes: ${state.currentLotesProductName}</h3>
                <button class="text-[#CBD5E1] hover:text-[#F8FAFC] bg-[#111827] hover:bg-[#334155] rounded-lg p-2 transition-colors" onclick="closeModal(event); renderInventario(document.getElementById('main-area'))"><i class="bi bi-x-lg"></i></button>
            </div>

            <div class="bg-[#111827] border border-[#334155] rounded-2xl p-4 mb-6">
                <h4 class="text-xs font-bold text-[#CBD5E1] uppercase tracking-wide mb-3"><i class="bi bi-plus-circle-fill text-blue-400"></i> Registrar Entrada de Nuevo Lote</h4>
                <div class="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                    <div>
                        <label class="block text-[10px] text-[#CBD5E1] mb-1">N° Lote (Alfanumérico)</label>
                        <input type="text" id="nl-number" class="w-full rounded-xl border border-[#334155] py-1.5 text-xs font-mono" placeholder="L-2026-002">
                    </div>
                    <div>
                        <label class="block text-[10px] text-[#CBD5E1] mb-1">Fecha de Ingreso</label>
                        <input type="date" id="nl-date" class="w-full rounded-xl border border-[#334155] py-1.5 text-xs" value="${new Date().toISOString().split('T')[0]}">
                    </div>
                    <div>
                        <label class="block text-[10px] text-[#CBD5E1] mb-1">Stock Inicial</label>
                        <div class="flex gap-2">
                            <input type="text" inputmode="numeric" id="nl-stock" class="w-full rounded-xl border border-[#334155] py-1.5 text-xs font-bold text-center" min="1" value="10">
                            <button class="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-4 rounded-xl transition-all whitespace-nowrap" onclick="addNewLote()">
                                + Añadir
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <h4 class="text-xs font-bold text-[#CBD5E1] uppercase tracking-wide mb-3"><i class="bi bi-list-stars"></i> Lotes Registrados en Sistema</h4>
            <div class="overflow-x-auto rounded-xl border border-[#334155]">
                <table class="w-full text-left text-xs border-collapse">
                    <thead>
                        <tr class="bg-[#111827] border-b border-[#334155]">
                            <th class="p-3 font-bold text-[#CBD5E1]">Número de Lote</th>
                            <th class="p-3 font-bold text-[#CBD5E1]">Fecha de Ingreso</th>
                            <th class="p-3 font-bold text-[#CBD5E1]">Stock Disponible</th>
                            <th class="p-3 font-bold text-[#CBD5E1]">Estado Certificado</th>
                            <th class="p-3 font-bold text-[#CBD5E1] text-right">Acciones</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-[#334155]">
                        ${rows || '<tr><td colspan="5" class="p-6 text-center text-[#CBD5E1]">No hay lotes registrados para este producto</td></tr>'}
                    </tbody>
                </table>
            </div>
        </div>
    `;
    const nlStockInput = document.getElementById('nl-stock');
    if (nlStockInput) {
        nlStockInput.addEventListener('input', () => {
            nlStockInput.value = nlStockInput.value.replace(/[^\d]/g, '');
        });
    }

    if (!document.getElementById('lotes-modal-container')) {
        showModal(`<div id="lotes-modal-container">${html}</div>`, 'max-w-3xl');
    } else {
        document.getElementById('lotes-modal-container').innerHTML = html;
    }
};

window.addNewLote = async () => {
    const num   = document.getElementById('nl-number').value.trim();
    const date  = document.getElementById('nl-date').value;
    const stock = parseInt(document.getElementById('nl-stock').value);

    if (!num || stock <= 0) {
        return Swal.fire(
            'Error',
            'Por favor ingrese un número de lote válido y stock mayor a cero.',
            'error'
        );
    }

    try {
        await api.saveLote({
            productId: state.currentLotesProductId,
            loteNumber: num,
            dateIn: date,
            stock: stock
        });

        await Swal.fire(
            '¡Éxito!',
            'Lote registrado y stock actualizado.',
            'success'
        );

        await renderLotesModalContent();

    } catch (error) {
        Swal.fire(
            'Error',
            error.message || 'No se pudo registrar el lote.',
            'error'
        );
    }
};

window.openCertificateForm = (loteId) => {

    const html = `
        <div class="p-6 text-[#F8FAFC]">

            <div class="flex justify-between items-center mb-6">
                <h3 class="text-xl font-bold text-[#F8FAFC] flex items-center gap-2">
                    <i class="bi bi-file-earmark-pdf-fill text-red-400"></i>
                    Registrar Certificado
                </h3>
                <button class="text-[#CBD5E1] hover:text-[#F8FAFC] bg-[#111827] hover:bg-[#334155] rounded-lg p-2 transition-colors" onclick="closeModal(event)">
                    <i class="bi bi-x-lg"></i>
                </button>
            </div>

            <div class="p-4 bg-[#111827] border border-[#334155] rounded-2xl space-y-4">
                <h4 class="text-xs font-bold text-[#CBD5E1] uppercase tracking-wide flex items-center gap-1.5">
                    <i class="bi bi-shield-fill-check"></i> Datos del Certificado
                </h4>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                        <label class="block text-xs font-semibold text-[#CBD5E1] mb-1">N° de Certificado</label>
                        <input
                            type="text"
                            id="cert-number"
                            class="w-full rounded-xl border border-[#334155] focus:border-blue-500 focus:ring-blue-500 py-2 px-3 text-sm"
                            placeholder="CERT-2026-001"
                        >
                    </div>

                    <div>
                        <label class="block text-xs font-semibold text-[#CBD5E1] mb-1">Fecha de Emisión</label>
                        <input
                            type="date"
                            id="cert-date"
                            class="w-full rounded-xl border border-[#334155] focus:border-blue-500 focus:ring-blue-500 py-2 px-3 text-sm"
                            value="${new Date().toISOString().split('T')[0]}"
                        >
                    </div>
                </div>

                <div>
                    <label class="block text-xs font-semibold text-[#CBD5E1] mb-1">Documento del Certificado (PDF)</label>
                    <div
                        class="border-2 border-dashed border-amber-500/30 rounded-xl p-4 text-center hover:bg-amber-500/10 transition-colors cursor-pointer"
                        id="cert-drop-zone"
                    >
                        <input type="file" id="cert-file" accept=".pdf,application/pdf" style="display:none">
                        <p class="text-xs text-[#CBD5E1]" id="cert-file-name">
                            <i class="bi bi-cloud-arrow-up text-amber-400 mr-1"></i> Seleccionar o arrastrar Certificado PDF
                        </p>
                    </div>
                </div>
            </div>

            <div class="flex justify-end gap-3 pt-4 mt-6 border-t border-[#334155]">
                <button
                    type="button"
                    onclick="closeModal(event)"
                    class="px-5 py-2.5 rounded-xl border border-[#334155] text-[#CBD5E1] font-semibold hover:bg-[#111827] transition-colors">
                    Cancelar
                </button>

                <button
                    onclick="submitCertificate(${loteId})"
                    class="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold shadow-md shadow-blue-600/20 hover:bg-blue-700 transition-colors flex items-center gap-2">
                    <i class="bi bi-upload"></i>
                    Subir certificado
                </button>
            </div>

        </div>
    `;

    showModal(html, 'sm');

    // Drag & drop, igual que el patrón usado en el formulario de producto
    const dz = document.getElementById('cert-drop-zone');
    const fileInput = document.getElementById('cert-file');
    const fileName = document.getElementById('cert-file-name');

    dz.addEventListener('click', () => fileInput.click());
    dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('bg-amber-500/10'); });
    dz.addEventListener('dragleave', e => { e.preventDefault(); dz.classList.remove('bg-amber-500/10'); });
    dz.addEventListener('drop', e => {
        e.preventDefault();
        dz.classList.remove('bg-amber-500/10');
        if (e.dataTransfer.files.length) {
            fileInput.files = e.dataTransfer.files;
            updateCertFileName(e.dataTransfer.files[0]);
        }
    });
    fileInput.addEventListener('change', e => {
        if (e.target.files.length) updateCertFileName(e.target.files[0]);
    });

    function updateCertFileName(file) {
        fileName.innerHTML = `<i class="bi bi-file-earmark-pdf-fill text-amber-400 mr-1"></i> ${file.name}`;
    }
};

window.submitCertificate = async (loteId) => {

    const numero = document.getElementById('cert-number').value.trim();
    const fechaEmision = document.getElementById('cert-date').value;
    const file = document.getElementById('cert-file').files[0];

    if (!numero) {
        return Swal.fire({ title: 'Falta información', text: 'Ingresa el número del certificado.', icon: 'warning', customClass: { popup: 'rounded-2xl' } });
    }
    if (!fechaEmision) {
        return Swal.fire({ title: 'Falta información', text: 'Ingresa la fecha de emisión.', icon: 'warning', customClass: { popup: 'rounded-2xl' } });
    }
    if (!file) {
        return Swal.fire({ title: 'Falta archivo', text: 'Selecciona el certificado PDF.', icon: 'warning', customClass: { popup: 'rounded-2xl' } });
    }
    if (file.type !== 'application/pdf') {
        return Swal.fire({ title: 'Archivo inválido', text: 'El certificado debe ser un PDF.', icon: 'warning', customClass: { popup: 'rounded-2xl' } });
    }

    const certificado = { numero, fechaEmision, archivoUrl: file.name };

    try {
        await api.uploadCertificateToLote(loteId, certificado);
        closeModal();
        await Swal.fire({ title: '¡Éxito!', text: 'Certificado subido correctamente.', icon: 'success', customClass: { popup: 'rounded-2xl' } });
        await renderLotesModalContent();
    } catch (error) {
        console.error('Error al subir certificado:', error);
        Swal.fire({ title: 'Error', text: error.message || 'No se pudo subir el certificado.', icon: 'error', customClass: { popup: 'rounded-2xl' } });
    }
};

window.renderInventario = renderInventario;