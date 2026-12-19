async function renderEntidades(c) {
    // 1. Inicializamos estado de paginación y filtros si no existen
    state.entidadesPage = state.entidadesPage || 0;
    state.entitiesFilter = state.entitiesFilter || { search: '', type: 'Todos', docType: 'Todos' };

    // 2. Traemos SOLO la página actual desde el servidor
    const pageData = await api.getEntities(
        state.entidadesPage,
        10,
        state.entitiesFilter.search,
        state.entitiesFilter.type,
        state.entitiesFilter.docType
    );
    state.caches.entities = pageData.content || [];

    // 3. Cálculos de Paginación
    const startRecord = pageData.totalElements === 0 ? 0 : (pageData.number * 10) + 1;
    const endRecord = Math.min((pageData.number + 1) * 10, pageData.totalElements);

    c.innerHTML = `
        <div class="mb-6 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4" data-aos="fade-down">
            <div>
                <h2 class="text-2xl font-bold text-[#F8FAFC] tracking-tight">Directorio de Entidades</h2>
                <p class="text-sm text-[#CBD5E1] mt-1">Gestión de clientes, proveedores y trabajadores</p>
            </div>
            <div class="flex gap-2">
                <button class="bg-[#1E293B] border border-[#334155] text-[#CBD5E1] hover:bg-[#334155] hover:text-emerald-400 px-3 py-2 rounded-xl font-semibold transition-all flex items-center gap-2 shadow-sm" onclick="exportEntities()" title="Exportar a Excel">
                    <i class="bi bi-file-earmark-spreadsheet"></i> <span class="hidden sm:inline">Exportar</span>
                </button>
                <button class="bg-[#1E293B] border border-[#334155] text-[#CBD5E1] hover:bg-[#334155] hover:text-blue-400 px-3 py-2 rounded-xl font-semibold transition-all flex items-center gap-2 shadow-sm" onclick="importEntities()" title="Importar masivamente">
                    <i class="bi bi-cloud-arrow-up"></i> <span class="hidden sm:inline">Importar</span>
                </button>
                <button class="bg-blue-600 hover:bg-blue-700 text-[#F8FAFC] px-4 py-2 rounded-xl font-semibold shadow-sm shadow-blue-600/20 transition-all flex items-center gap-2" onclick="openEntityModal()">
                    <i class="bi bi-plus-lg"></i> Nueva Entidad
                </button>
            </div>
        </div>

        <div class="bg-[#1E293B] rounded-2xl shadow-sm border border-[#334155] overflow-hidden" data-aos="fade-up">
            <!-- Toolbar de Filtros -->
            <div class="p-4 border-b border-[#334155] bg-[#111827]">
                <div class="relative max-w-xl w-full mb-4">
                    <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <i class="bi bi-search text-slate-400"></i>
                    </div>
                    <input type="text" id="e-search" class="block w-full pl-10 pr-4 py-2.5 border border-[#334155] rounded-xl leading-5 bg-[#1F2937] text-[#F8FAFC] placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-shadow" placeholder="Buscar por nombre, DNI o RUC..." value="${state.entitiesFilter.search}">
                </div>

                <div class="flex flex-col sm:flex-row gap-4 justify-between">
                    <div class="flex gap-2 overflow-x-auto hide-scrollbar pb-1" id="e-type-filters">
                        ${['Todos', 'CLIENTE', 'PROVEEDOR', 'TRABAJADOR'].map(t => `
                            <button class="px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${state.entitiesFilter.type === t ? 'bg-blue-600/20 text-blue-400 font-bold border border-blue-500/30' : 'bg-[#1E293B] border border-[#334155] text-[#CBD5E1] hover:bg-[#334155]'}" onclick="setEntityFilter('type', '${t}')">
                                ${t === 'Todos' ? 'Todos' : t.charAt(0) + t.slice(1).toLowerCase() + 's'}
                            </button>
                        `).join('')}
                    </div>

                    <div class="flex gap-2 overflow-x-auto hide-scrollbar pb-1" id="e-doc-filters">
                        ${['Todos', 'DNI', 'RUC'].map(t => `
                            <button class="px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${state.entitiesFilter.docType === t ? 'bg-indigo-600/20 text-indigo-400 font-bold border border-indigo-500/30' : 'bg-[#1E293B] border border-[#334155] text-[#CBD5E1] hover:bg-[#334155]'}" onclick="setEntityFilter('docType', '${t}')">
                                ${t === 'Todos' ? 'Cualquier Doc.' : t}
                            </button>
                        `).join('')}
                    </div>
                </div>
            </div>

            <!-- Tabla -->
            <div class="overflow-x-auto custom-scrollbar">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="bg-[#111827] border-b border-[#334155]">
                            <th class="p-4 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Tipo</th>
                            <th class="p-4 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Documento</th>
                            <th class="p-4 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Razón Social / Nombre</th>
                            <th class="p-4 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Contacto</th>
                            <th class="p-4 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Estado</th>
                            <th class="p-4 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider text-right">Acciones</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-[#334155]" id="e-table-body">
                    </tbody>
                </table>
            </div>

            <!-- Controles de Paginación -->
            <div class="flex justify-between items-center p-4 border-t border-[#334155] bg-[#111827]">
                <span class="text-xs text-[#CBD5E1]">Mostrando del ${startRecord} al ${endRecord} de ${pageData.totalElements || 0} registros</span>
                <div class="flex gap-2">
                    <button onclick="window.cambiarPaginaEntidades(${pageData.number - 1})" class="px-3 py-1.5 rounded-lg border border-[#334155] text-xs text-[#F8FAFC] hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed" ${pageData.first ? 'disabled' : ''}>Anterior</button>
                    <button onclick="window.cambiarPaginaEntidades(${pageData.number + 1})" class="px-3 py-1.5 rounded-lg border border-[#334155] text-xs text-[#F8FAFC] hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed" ${pageData.last ? 'disabled' : ''}>Siguiente</button>
                </div>
            </div>
        </div>
    `;

    // Lógica de Retardo (Debounce) para la barra de búsqueda y foco
    setTimeout(() => {
        const searchInput = document.getElementById('e-search');
        if (searchInput) {
            if (state.entitiesFilter.search !== '') {
                searchInput.focus();
                searchInput.setSelectionRange(searchInput.value.length, searchInput.value.length);
            }

            searchInput.addEventListener('input', e => {
                clearTimeout(window.entidadesSearchTimeout);
                window.entidadesSearchTimeout = setTimeout(() => {
                    state.entidadesPage = 0; // Regresamos a la página 0 al buscar
                    state.entitiesFilter.search = e.target.value.toLowerCase();
                    renderEntidades(c); // Recargamos para traer datos de la BD
                }, 450);
            });
        }
    }, 50);

    updateEntitiesTable();
};

window.cambiarPaginaEntidades = (newPage) => {
    if (newPage < 0) return;
    state.entidadesPage = newPage;
    renderEntidades(document.getElementById('main-area'));
};

window.setEntityFilter = (key, val) => {
    state.entitiesFilter[key] = val;
    state.entidadesPage = 0; // Regresamos a la primera página al cambiar un filtro
    renderEntidades(document.getElementById('main-area'));
};

window.updateEntitiesTable = function () {
    const tbody = document.getElementById('e-table-body');
    const f = state.entitiesFilter;
    const listaOriginal = state.caches.entities || [];

    const filtered = listaOriginal.filter(e => {

        const tipoTexto = (e.idTipoEntidad?.nombre || e.idTipoEntidad?.nombreTipoEntidad || e.nombreTipoEntidad || '').toUpperCase();

        const matchType = f.type === 'Todos' || tipoTexto === f.type;
        const matchDoc = f.docType === 'Todos' || (e.tipoDocumento || '') === f.docType;

        const buscarText = f.search.trim().toLowerCase();
        const nombre = (e.nombre_RazonSocial || '').toLowerCase();
        const documento = (e.numeroDocumento || '').toLowerCase();
        const matchSearch = nombre.includes(buscarText) || documento.includes(buscarText);

        return matchType && matchDoc && matchSearch;
    });

    tbody.innerHTML = filtered.map(e => {

        const tipoTexto = (e.idTipoEntidad?.nombre || e.idTipoEntidad?.nombreTipoEntidad || e.nombreTipoEntidad || '').toUpperCase();

        let typeColor = 'bg-[#1F2937] text-[#CBD5E1] border border-[#334155]';
        if (tipoTexto === 'CLIENTE') typeColor = 'bg-blue-500/20 text-[#3B82F6] border border-blue-500/30';
        if (tipoTexto === 'PROVEEDOR') typeColor = 'bg-amber-500/20 text-amber-400 border border-amber-500/30';
        if (tipoTexto === 'TRABAJADOR') typeColor = 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30';

        const estadoTexto = e.nombreEstado || 'Activo';
        const esActivo = estadoTexto.toLowerCase() === "activo";

        return `
        <tr class="hover:bg-[#111827]/40 transition-colors border-b border-[#334155] last:border-0">
            <td class="p-4 whitespace-nowrap">
                <span class="px-2.5 py-1 rounded-md text-xs font-bold ${typeColor}">${tipoTexto}</span>
            </td>
            <td class="p-4 whitespace-nowrap">
                <div class="font-bold text-[#F8FAFC]">${e.numeroDocumento || '-'}</div>
                <div class="text-xs text-[#CBD5E1]">${e.tipoDocumento}</div>
            </td>
            <td class="p-4">
                <div class="font-bold text-[#F8FAFC]">${e.nombre_RazonSocial}</div>
                <div class="text-xs text-[#CBD5E1] flex items-center gap-1 mt-0.5"><i class="bi bi-geo-alt text-slate-500"></i> ${e.direccion || 'Sin dirección'}</div>
            </td>
            <td class="p-4 whitespace-nowrap text-sm text-[#CBD5E1]">
                ${e.telefono ? `<div class="flex items-center gap-1.5"><i class="bi bi-telephone text-slate-500"></i> ${e.telefono}</div>` : ''}
                ${e.email ? `<div class="flex items-center gap-1.5 mt-0.5"><i class="bi bi-envelope text-slate-500"></i> ${e.email}</div>` : ''}
            </td>
            <td class="p-4 whitespace-nowrap">
                <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${esActivo ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-red-500/20 text-red-400 border border-red-500/30'}">
                    <span class="w-1.5 h-1.5 rounded-full ${esActivo ? 'bg-emerald-500' : 'bg-red-500'}"></span>
                    ${estadoTexto}
                </span>
            </td>
            <td class="p-4 whitespace-nowrap text-right">
                ${tipoTexto === 'CLIENTE' || tipoTexto === 'PROVEEDOR' ? `
                    <button class="p-2 text-blue-400 hover:text-blue-300 hover:bg-blue-600/20 rounded-lg transition-colors" title="Ficha" onclick="openClientHistoryModal(${e.idEntidad}, '${(e.nombre_RazonSocial || '').replace(/'/g, "\\'")}')">
                        <i class="bi bi-clock-history text-lg"></i>
                    </button>
                ` : ''}
                <button class="p-2 text-slate-400 hover:text-[#F8FAFC] hover:bg-[#334155] rounded-lg transition-colors ml-1" title="Editar" onclick="openEntityModal(${e.idEntidad})">
                    <i class="bi bi-pencil-square text-lg"></i>
                </button>
                <button class="p-2 text-red-400 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors ml-1" title="Inhabilitar" onclick="deleteEntity(${e.idEntidad})">
                    <i class="bi bi-trash3 text-lg"></i>
                </button>
            </td>
        </tr>
    `}).join('') || `
        <tr><td colspan="6" class="p-12 text-center text-[#CBD5E1]">
            <i class="bi bi-search text-3xl mb-3 block opacity-50 text-slate-500"></i>
            <p>No se encontraron resultados para la búsqueda actual</p>
        </td></tr>
    `;
};

// ==========================================
// IMPRESIÓN DE COMPROBANTES (SIN ABRIR VENTANA NUEVA)
// ==========================================
window.imprimirComprobante = (tituloDoc, contenidoHtml) => {
    const printIframe = document.createElement('iframe');
    printIframe.style.position = 'absolute';
    printIframe.style.width = '0px';
    printIframe.style.height = '0px';
    printIframe.style.border = 'none';
    document.body.appendChild(printIframe);

    const iframeDoc = printIframe.contentWindow.document;
    iframeDoc.open();
    iframeDoc.write(`
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <title>${tituloDoc}</title>
            <style>
                @media print {
                    @page { margin: 0; size: A4 portrait; }
                    body { padding: 1.2cm; }
                    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                }
                * { box-sizing: border-box; }
                body {
                    font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
                    color: #1e293b;
                    background: #ffffff;
                    margin: 0;
                    padding: 30px;
                }
                .doc-container { max-width: 700px; margin: 0 auto; }
                .doc-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    border-bottom: 4px solid var(--accent, #2563eb);
                    padding-bottom: 16px;
                    margin-bottom: 24px;
                }
                .doc-brand { font-size: 22px; font-weight: 900; color: var(--accent, #1d4ed8); margin: 0; line-height: 1.1; }
                .doc-sub { font-size: 11px; color: #64748b; margin: 3px 0 0 0; }
                .doc-badge {
                    text-align: right;
                    border: 2px solid #1e293b;
                    border-radius: 8px;
                    padding: 8px 16px;
                }
                .doc-badge p:first-child { font-size: 11px; font-weight: 700; text-transform: uppercase; color: #475569; margin: 0; }
                .doc-badge p:last-child { font-size: 16px; font-weight: 900; font-family: monospace; color: #0f172a; margin: 2px 0 0 0; }
                .doc-meta-grid {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 16px;
                    margin-bottom: 24px;
                    font-size: 13px;
                }
                .doc-meta-grid .label { font-size: 10px; text-transform: uppercase; font-weight: 700; color: #94a3b8; margin: 0 0 2px 0; }
                .doc-meta-grid .value { font-weight: 600; color: #1e293b; margin: 0; }
                .doc-meta-grid .small { font-size: 11px; color: #64748b; margin: 2px 0 0 0; }
                .doc-meta-grid .right { text-align: right; }
                table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 16px; }
                thead th {
                    background-color: #f1f5f9;
                    color: #475569;
                    padding: 8px;
                    text-transform: uppercase;
                    font-size: 10px;
                    font-weight: 700;
                    text-align: left;
                    border-bottom: 2px solid #cbd5e1;
                }
                tbody td { padding: 8px; border-bottom: 1px solid #e2e8f0; color: #334155; }
                .txt-right { text-align: right; }
                .txt-center { text-align: center; }
                .txt-idx { color: #94a3b8; font-size: 11px; }
                .lote-tag { display: block; font-size: 9px; color: #94a3b8; font-family: monospace; }
                .doc-totales { display: flex; justify-content: flex-end; margin-top: 8px; }
                .doc-totales-box { width: 220px; font-size: 13px; }
                .doc-totales-row { display: flex; justify-content: space-between; color: #64748b; padding: 2px 0; }
                .doc-totales-final {
                    display: flex; justify-content: space-between;
                    font-weight: 900; font-size: 17px; color: #0f172a;
                    border-top: 2px solid #1e293b; padding-top: 6px; margin-top: 6px;
                }
                .doc-footer {
                    text-align: center; font-size: 10px; color: #94a3b8;
                    margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 10px;
                }
            </style>
        </head>
        <body>
            <div class="doc-container">${contenidoHtml}</div>
        </body>
        </html>
    `);
    iframeDoc.close();

    setTimeout(() => {
        printIframe.contentWindow.focus();
        printIframe.contentWindow.print();
        setTimeout(() => document.body.removeChild(printIframe), 1000);
    }, 300);
};
// ==========================================
// EXPORTAR / IMPORTAR
// ==========================================
window.exportEntities = async () => {
    Swal.fire({
        title: 'Preparando documento...',
        text: 'Descargando todos los registros filtrados. Por favor, espera.',
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading(); }
    });

    try {
        // 1. Usamos tu endpoint /todas que devuelve la lista completa sin paginación
        const allEntities = await api.getEntitiesList();
        
        // 2. Filtramos la data localmente usando exactamente lo que el usuario escribió en pantalla
        const f = state.entitiesFilter;
        const fullData = allEntities.filter(e => {
            const tipoTexto = (e.idTipoEntidad?.nombre || e.idTipoEntidad?.nombreTipoEntidad || e.nombreTipoEntidad || '').toUpperCase();
            const matchType = f.type === 'Todos' || tipoTexto === f.type;
            const matchDoc = f.docType === 'Todos' || (e.tipoDocumento || '') === f.docType;
            
            const buscarText = f.search.trim().toLowerCase();
            const nombre = (e.nombre_RazonSocial || e.nombreRazonSocial || '').toLowerCase();
            const documento = (e.numeroDocumento || '').toLowerCase();
            const matchSearch = nombre.includes(buscarText) || documento.includes(buscarText);
            
            return matchType && matchDoc && matchSearch;
        });

        if (fullData.length === 0) {
            return Swal.fire('Sin Datos', 'No hay registros para exportar con este filtro.', 'warning');
        }

        const headers = ['TIPO ENTIDAD', 'TIPO DOC', 'NRO DOCUMENTO', 'RAZON SOCIAL / NOMBRE', 'DIRECCION', 'TELEFONO', 'EMAIL', 'ESTADO'];
        const csvRows = [];
        
        fullData.forEach(e => {
            const tipoTexto = (e.idTipoEntidad?.nombre || e.idTipoEntidad?.nombreTipoEntidad || e.nombreTipoEntidad || '').toString().toUpperCase();
            
            // Forzamos a String para evitar errores con nulos
            const nombre = String(e.nombre_RazonSocial || e.nombreRazonSocial || '');
            const direccion = String(e.direccion || '');
            const telefono = String(e.telefono || '');
            const email = String(e.email || '');
            const estado = String(e.nombreEstado || 'Activo');
            const tipoDoc = String(e.tipoDocumento || '');
            const numDoc = String(e.numeroDocumento || '');

            csvRows.push([
                `"${tipoTexto}"`,
                `"${tipoDoc}"`,
                `"${numDoc}"`,
                `"${nombre.replace(/"/g, '""')}"`,
                `"${direccion.replace(/"/g, '""')}"`,
                `"${telefono}"`,
                `"${email}"`,
                `"${estado}"`
            ]);
        });

        // 3. Generamos y descargamos el archivo con BOM (\uFEFF) para las tildes en Excel
        const csvContent = "\uFEFF" + [headers.join(','), ...csvRows.map(r => r.join(','))].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `Directorio_Entidades_${new Date().toISOString().split('T')[0]}.csv`);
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

window.importEntities = () => {
    Swal.fire({
        title: 'Importar Entidades',
        html: `
            <div class="text-left text-sm text-slate-600 mb-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <p class="font-bold text-slate-800 mb-1">Formato admitido: Archivo CSV</p>
                Sube un archivo con las siguientes columnas en este orden exacto:<br>
                <code class="text-xs text-blue-600 block mt-2 p-2 bg-blue-50 rounded">ID_TIPO, TIPO_DOC, NUM_DOC, NOMBRE, DIRECCION, TELEFONO, EMAIL</code>
            </div>
            <input type="file" id="file-import" class="w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer" accept=".csv">
        `,
        showCancelButton: true,
        confirmButtonText: '<i class="bi bi-cloud-arrow-up"></i> Subir e Importar',
        cancelButtonText: 'Cancelar',
        customClass: { popup: 'rounded-2xl' },
        preConfirm: () => {
            const file = document.getElementById('file-import').files[0];
            if (!file) Swal.showValidationMessage('Por favor selecciona un archivo CSV.');
            return file;
        }
    }).then(async (result) => {
        if (result.isConfirmed) {
            const file = result.value;
            Swal.fire({
                title: 'En desarrollo',
                text: `El archivo ${file.name} ha sido leído. (Falta conectar el endpoint de Spring Boot para importar).`,
                icon: 'info',
                customClass: { popup: 'rounded-2xl' }
            });
        }
    });
};

window.deleteEntity = async (id) => {
    if (!id) {
        Swal.fire('Error', 'ID de entidad no válido', 'error');
        return;
    }

    const result = await Swal.fire({
        title: '¿Inhabilitar entidad?',
        text: "La entidad pasará a estar en estado Inactivo.",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Sí, inhabilitar',
        cancelButtonText: 'Cancelar',
        customClass: { popup: 'rounded-2xl' }
    });

    if (result.isConfirmed) {
        try {
            const response = await fetch('EntidadesController?action=eliminar', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ idEntidad: parseInt(id) })
            });
            const data = await response.json();

            if (data.success) {
                Swal.fire({
                    title: '¡Inhabilitada!',
                    text: 'La entidad se inhabilitó correctamente.',
                    icon: 'success',
                    timer: 1500,
                    showConfirmButton: false,
                    customClass: { popup: 'rounded-2xl' }
                });
                if (typeof window.renderEntidades === 'function') {
                    window.renderEntidades(document.getElementById('main-area'));
                }
            } else {
                Swal.fire({ title: 'Error', text: data.error || 'No se pudo inhabilitar.', icon: 'error', customClass: { popup: 'rounded-2xl' } });
            }
        } catch (e) {
            Swal.fire({ title: 'Error', text: 'Error de comunicación con el servidor.', icon: 'error', customClass: { popup: 'rounded-2xl' } });
        }
    }
};

window.openEntityModal = async (id = null) => {
    const e = id ? state.caches.entities.find(x => x.idEntidad === id) : {
        idEntidad: null,
        idTipoEntidad: '',
        tipoDocumento: '',
        numeroDocumento: '',
        nombre_RazonSocial: '',
        direccion: '',
        telefono: '',
        email: ''
    };

    const tipoEntidades = await api.getTipoEntities();

    showModal(`
        <div class="p-6">
            <div class="flex justify-between items-center mb-6">
                <h3 class="text-xl font-bold text-slate-900">${id ? 'Editar' : 'Nueva'} Entidad</h3>
                <button class="text-slate-400 hover:text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg p-2 transition-colors" onclick="closeModal(event)"><i class="bi bi-x-lg"></i></button>
            </div>

            <form id="ent-form" class="space-y-4">
                <input type="hidden" id="ent-id" value="${e.idEntidad || ''}"/>

                <div>
                    <label class="block text-sm font-semibold text-slate-700 mb-1">Tipo de Entidad</label>
                    <select id="ent-type" class="w-full rounded-xl border-slate-200 bg-slate-50 focus:border-blue-500 focus:ring-blue-500 py-2.5">
                        <option value="" ${!e.idTipoEntidad ? 'selected' : ''} disabled>
                            Seleccione un tipo ...
                        </option>
                        ${tipoEntidades.map(t => `
                            <option value="${t.idTipoEntidad}" ${e.idTipoEntidad?.idTipoEntidad === t.idTipoEntidad ? 'selected' : ''}>
                                ${t.nombreTipoEntidad.toUpperCase()}
                            </option> 
                            `).join('')}
                    </select>
                </div>

                <div class="grid grid-cols-2 gap-4">
                    <div>
                        <label class="block text-sm font-semibold text-slate-700 mb-1">Tipo de Documento</label>
                        <select id="ent-doctype" class="w-full rounded-xl border-slate-200 bg-slate-50 focus:border-blue-500 focus:ring-blue-500 py-2.5">
                            <option value="" ${!e.tipoDocumento ? 'selected' : ''} disabled>
                                Seleccione un tipo ...
                            </option>
                            <option value="DNI" ${e.tipoDocumento === 'DNI' ? 'selected' : ''}>DNI</option>
                            <option value="RUC" ${e.tipoDocumento === 'RUC' ? 'selected' : ''}>RUC</option>
                        </select>
                    </div>
                    <div>
                        <label class="block text-sm font-semibold text-slate-700 mb-1">Número de Documento</label>
                        <input type="text" id="ent-doc" class="w-full rounded-xl border-slate-200 bg-slate-50 focus:border-blue-500 focus:ring-blue-500 py-2.5" value="${e.numeroDocumento}" required/>
                        <p class="text-xs text-red-500 mt-1 hidden" id="ent-doc-error"></p>
                    </div>
                </div>

                <div>
                    <label class="block text-sm font-semibold text-slate-700 mb-1">Nombre o Razón Social</label>
                    <input type="text" id="ent-name" class="w-full rounded-xl border-slate-200 bg-slate-50 focus:border-blue-500 focus:ring-blue-500 py-2.5" value="${e.nombre_RazonSocial}" required/>
                </div>

                <div>
                    <label class="block text-sm font-semibold text-slate-700 mb-1">Dirección</label>
                    <div class="relative">
                        <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400"><i class="bi bi-geo-alt"></i></div>
                        <input type="text" id="ent-addr" class="w-full pl-9 rounded-xl border-slate-200 bg-slate-50 focus:border-blue-500 focus:ring-blue-500 py-2.5" value="${e.direccion}"/>
                    </div>
                </div>

                <div class="grid grid-cols-2 gap-4">
                    <div>
                        <label class="block text-sm font-semibold text-slate-700 mb-1">Teléfono</label>
                        <div class="relative">
                            <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400"><i class="bi bi-telephone"></i></div>
                            <input type="tel" id="ent-phone" maxlength="9" class="w-full pl-9 rounded-xl border-slate-200 bg-slate-50 focus:border-blue-500 focus:ring-blue-500 py-2.5" value="${e.telefono}"/>
                            <p class="text-xs text-red-500 mt-1 hidden" id="ent-phone-error"></p>
                        </div>
                    </div>
                    <div>
                        <label class="block text-sm font-semibold text-slate-700 mb-1">Email</label>
                        <div class="relative">
                            <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400"><i class="bi bi-envelope"></i></div>
                            <input type="email" id="ent-email" class="w-full pl-9 rounded-xl border-slate-200 bg-slate-50 focus:border-blue-500 focus:ring-blue-500 py-2.5" value="${e.email}"/>
                            <p class="text-xs text-red-500 mt-1 hidden" id="ent-email-error"></p>
                        </div>
                    </div>
                </div>

                <div class="flex justify-end pt-4 mt-6 border-t border-slate-100 gap-3">
                    <button type="button" class="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 transition-colors" onclick="closeModal()">Cancelar</button>
                    <button type="submit" class="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold shadow-md shadow-blue-600/20 hover:bg-blue-700 transition-colors flex items-center gap-2">
                        <i class="bi bi-save"></i> Guardar Entidad
                    </button>
                </div>
            </form>
        </div>
    `, 'max-w-2xl');

    const docTypeSelect = document.getElementById('ent-doctype');
    const docInput = document.getElementById('ent-doc');
    const errorMsg = document.getElementById('ent-doc-error');
    function getMaxLenDoc() {
        if (docTypeSelect.value === 'DNI') return 8;
        if (docTypeSelect.value === 'RUC') return 11;
        return 11;
    }

    function sanitizeDocInput() {
        const maxLen = getMaxLenDoc();
        docInput.value = docInput.value.replace(/\D/g, '').slice(0, maxLen);
    }

    docInput.setAttribute('maxlength', getMaxLenDoc());

    function validateDoc() {
        const t = docTypeSelect.value;
        const v = docInput.value.trim();
        const isNum = /^\d+$/.test(v);

        docInput.classList.remove('border-red-500', 'focus:border-red-500', 'focus:ring-red-500');
        errorMsg.classList.add('hidden');

        if (v.length === 0) return true;

        if (t === 'DNI' && (!isNum || v.length !== 8)) {
            errorMsg.textContent = 'El DNI debe tener exactamente 8 dígitos numéricos.';
            docInput.classList.add('border-red-500', 'focus:border-red-500', 'focus:ring-red-500');
            errorMsg.classList.remove('hidden');
            return false;
        }
        if (t === 'RUC' && (!isNum || v.length !== 11)) {
            errorMsg.textContent = 'El RUC debe tener exactamente 11 dígitos numéricos.';
            docInput.classList.add('border-red-500', 'focus:border-red-500', 'focus:ring-red-500');
            errorMsg.classList.remove('hidden');
            return false;
        }
        return true;
    }

    docInput.addEventListener('input', () => {
        sanitizeDocInput();
        validateDoc();
    });

    docTypeSelect.addEventListener('change', () => {
        docInput.setAttribute('maxlength', getMaxLenDoc());
        sanitizeDocInput();
        validateDoc();
    });

    const phoneInput = document.getElementById('ent-phone');
    const phoneError = document.getElementById('ent-phone-error');

    function sanitizePhoneInput() {
        phoneInput.value = phoneInput.value.replace(/\D/g, '').slice(0, 9);
    }

    function validatePhone() {
        const v = phoneInput.value.trim();
        phoneInput.classList.remove('border-red-500', 'focus:border-red-500', 'focus:ring-red-500');
        phoneError.classList.add('hidden');

        if (v.length === 0) return true; // el teléfono es opcional

        if (!/^\d{9}$/.test(v)) {
            phoneError.textContent = 'El teléfono debe tener exactamente 9 dígitos numéricos.';
            phoneInput.classList.add('border-red-500', 'focus:border-red-500', 'focus:ring-red-500');
            phoneError.classList.remove('hidden');
            return false;
        }
        return true;
    }

    phoneInput.addEventListener('input', () => {
        sanitizePhoneInput();
        validatePhone();
    });

    const emailInput = document.getElementById('ent-email');
    const emailError = document.getElementById('ent-email-error');

    function validateEmail() {
        const v = emailInput.value.trim();
        emailInput.classList.remove('border-red-500', 'focus:border-red-500', 'focus:ring-red-500');
        emailError.classList.add('hidden');

        if (v.length === 0) return true; // el email es opcional

        const formatoValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
        if (!formatoValido) {
            emailError.textContent = 'Ingrese un correo electrónico con un formato válido.';
            emailInput.classList.add('border-red-500', 'focus:border-red-500', 'focus:ring-red-500');
            emailError.classList.remove('hidden');
            return false;
        }
        return true;
    }

    emailInput.addEventListener('input', validateEmail);

    document.getElementById('ent-form').addEventListener('submit', async ev => {
        ev.preventDefault();
        if (!validateDoc() || !validatePhone() || !validateEmail()) return;

        const idValue = document.getElementById('ent-id').value;

        const idEntidad = idValue ? parseInt(idValue) : null;
        let guardadoExitoso;
        const entidadDTO = {
            idTipoEntidad: parseInt(document.getElementById('ent-type').value),
            tipoDocumento: document.getElementById('ent-doctype').value,
            numeroDocumento: document.getElementById('ent-doc').value.trim(),
            nombreRazonSocial: document.getElementById('ent-name').value,
            direccion: document.getElementById('ent-addr').value,
            telefono: document.getElementById('ent-phone').value,
            email: document.getElementById('ent-email').value,
            idEstado: 12
        };

        try {
            if (idEntidad != null) {
                guardadoExitoso = await api.updateEntity(idEntidad, entidadDTO);
            } else {
                guardadoExitoso = await api.saveEntity(entidadDTO);
            }

            if (guardadoExitoso) {
                Swal.fire({
                    title: '¡Operación Exitosa!',
                    text: `La entidad ha sido ${idValue ? 'actualizada' : 'registrada'} correctamente.`,
                    icon: 'success',
                    timer: 2000,
                    showConfirmButton: false,
                    customClass: { popup: 'rounded-2xl' }
                });
                closeModal();
                renderEntidades(document.getElementById('main-area'));
            }
        } catch (e) {
            Swal.fire({
                title: 'Error',
                text: e.message || 'No se pudo guardar la entidad en el servidor.',
                icon: 'error',
                customClass: { popup: 'rounded-2xl' }
            });
        }
    });
};

window.renderEntidades = renderEntidades;


// ==========================================
// MODAL DE FICHA DINÁMICA (CLIENTES Y PROVEEDORES)
// ==========================================
window.openClientHistoryModal = async (clientId, clientName) => {
    window.openClientDetailModal(clientId);
};

window.openClientDetailModal = async (clientId) => {
    let client = state.caches.entities?.find(x => x.idEntidad === clientId);
    if (!client) {
        client = await api.getEntityById(clientId);
        if (!client) {
            return Swal.fire({ icon: 'error', title: 'Error', text: 'No se encontró la información.' });
        }
    }

    const tipoTexto = (client.idTipoEntidad?.nombre || client.idTipoEntidad?.nombreTipoEntidad || client.nombreTipoEntidad || '').toString().toUpperCase();
    const isCliente = tipoTexto === 'CLIENTE';
    const isProveedor = tipoTexto === 'PROVEEDOR';

    let clientSales = [];
    let totalComprado = 0;
    let associatedPurchases = [];
    let totalVendidoAProveedor = 0;

    if (isCliente) {
        try {
            clientSales = await api.getClientSales(clientId);
            totalComprado = clientSales
                .filter(s => s.idEstadoVenta?.nombreEstado !== 'Anulado' && s.idEstadoVenta?.nombre !== 'Anulado' && s.idEstadoVenta?.idEstado !== 7)
                .reduce((sum, s) => sum + (s.total || 0), 0);
        } catch (err) {
            console.error("Error cargando ventas del cliente:", err);
        }
    }

    if (isProveedor) {
        try {
            const resCompras = await api.getSupplierPurchases(clientId);
            associatedPurchases = Array.isArray(resCompras) ? resCompras : (resCompras.content || []);
            totalVendidoAProveedor = associatedPurchases.reduce((sum, p) => {
                const monto = parseFloat(p.montoTotal || p.monto_total || p.total || 0);
                return sum + (isNaN(monto) ? 0 : monto);
            }, 0);
        } catch (err) {
            console.error("Error crítico cargando compras:", err);
            associatedPurchases = [];
            totalVendidoAProveedor = 0;
        }
    }

    // Guardamos referencia para que verDetallesVenta/verDetallesCompra armen el comprobante sin re-consultar
    window.currentClientInfo = client;
    window.currentClientSalesList = clientSales;

    const generalTabHtml = `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="bg-slate-50 rounded-xl p-4 border border-slate-200">
                <span class="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Documento (${client.tipoDocumento || 'DOC'})</span>
                <span class="text-sm font-bold text-slate-800 font-mono">${client.numeroDocumento || '-'}</span>
            </div>
            <div class="bg-slate-50 rounded-xl p-4 border border-slate-200">
                <span class="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Nombre o Razón Social</span>
                <span class="text-sm font-bold text-slate-800">${client.nombreRazonSocial || client.nombre_RazonSocial || '-'}</span>
            </div>
            <div class="bg-slate-50 rounded-xl p-4 border border-slate-200 sm:col-span-2">
                <span class="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Dirección Fiscal</span>
                <span class="text-sm font-semibold text-slate-700">${client.direccion || '-'}</span>
            </div>
            <div class="bg-slate-50 rounded-xl p-4 border border-slate-200">
                <span class="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Teléfono</span>
                <span class="text-sm font-semibold text-slate-700">${client.telefono || '-'}</span>
            </div>
            <div class="bg-slate-50 rounded-xl p-4 border border-slate-200">
                <span class="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Correo Electrónico</span>
                <span class="text-sm font-semibold text-slate-700">${client.email || '-'}</span>
            </div>
        </div>
    `;

    const salesTabHtml = isCliente ? `
        <div class="flex justify-between items-center mb-4 p-4 rounded-xl bg-blue-50 border border-blue-200">
            <span class="text-xs font-bold text-blue-600 uppercase tracking-wider">Volumen Total de Compras del Cliente</span>
            <h3 class="text-xl font-black text-blue-700">${formatMoney(totalComprado)}</h3>
        </div>
        <div class="overflow-x-auto rounded-xl border border-slate-150 max-h-[250px] custom-scrollbar">
            <table class="w-full text-left text-xs border-collapse">
                <thead>
                    <tr class="bg-slate-50 border-b border-slate-200">
                        <th class="p-2.5 font-bold text-slate-600">Fecha</th>
                        <th class="p-2.5 font-bold text-slate-600">Comprobante</th>
                        <th class="p-2.5 font-bold text-slate-600">Serie</th>
                        <th class="p-2.5 font-bold text-slate-600 text-right">Total</th>
                        <th class="p-2.5 font-bold text-slate-600 text-center">Estado</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                    ${clientSales.map(s => {
                        const estadoVenta = s.idEstadoVenta?.nombreEstado || s.idEstadoVenta?.nombre || 'Activo';
                        const fecha = s.fechaEmision || s.fecha_emision || '';
                        return `
                        <tr class="hover:bg-blue-50/50 transition-colors cursor-pointer" onclick="verDetallesVenta(${s.idVenta})">
                            <td class="p-2.5 text-slate-600">${fecha.includes('T') ? new Date(fecha).toLocaleDateString('es-PE') : fecha}</td>
                            <td class="p-2.5 text-slate-800 font-semibold">${s.tipoComprobante || ''}</td>
                            <td class="p-2.5 text-slate-700 font-mono">${s.serieCorrelativa || ''}</td>
                            <td class="p-2.5 font-bold text-slate-900 text-right">${formatMoney(s.total)}</td>
                            <td class="p-2.5 text-center">
                                <span class="inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${estadoVenta === 'Anulado' ? 'bg-red-100 text-red-800':'bg-emerald-100 text-emerald-800'}">${estadoVenta}</span>
                            </td>
                        </tr>
                    `;
                    }).join('') || '<tr><td colspan="5" class="p-4 text-center text-slate-400">No se registran transacciones de venta.</td></tr>'}
                </tbody>
            </table>
        </div>
        <p class="text-[10px] text-slate-400 mt-2 text-center">* Haz clic en una venta para ver el comprobante</p>
    ` : '';

    const purchasesTabHtml = isProveedor ? `
        <div class="flex justify-between items-center mb-4 p-4 rounded-xl bg-amber-50 border border-amber-200">
            <span class="text-xs font-bold text-amber-600 uppercase tracking-wider">Total Adquirido al Proveedor</span>
            <h3 class="text-xl font-black text-amber-700">${formatMoney(totalVendidoAProveedor)}</h3>
        </div>
        <div class="overflow-x-auto rounded-xl border border-slate-150 max-h-[250px] custom-scrollbar">
            <table class="w-full text-left text-xs border-collapse">
                <thead>
                    <tr class="bg-slate-50 border-b border-slate-200">
                        <th class="p-2.5 font-bold text-slate-600">Fecha</th>
                        <th class="p-2.5 font-bold text-slate-600">N° Factura</th>
                        <th class="p-2.5 font-bold text-slate-600 text-right">Monto Total</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                    ${associatedPurchases.map(p => {
                        const fechaRaw = p.fechaCompra || p.fecha_compra || '';
                        const fechaFmt = String(fechaRaw).includes('T') ? new Date(fechaRaw).toLocaleDateString('es-PE') : String(fechaRaw);
                        const serie = p.serieCorrelativa || p.serie_correlativa || '-';
                        const monto = p.montoTotal || p.monto_total || p.total || 0;
                        return `
                        <tr class="hover:bg-amber-50/50 transition-colors cursor-pointer" onclick="verDetallesCompra(${p.idCompra})">
                            <td class="p-2.5 text-slate-600">${fechaFmt}</td>
                            <td class="p-2.5 text-slate-700 font-mono">${serie}</td>
                            <td class="p-2.5 font-bold text-slate-900 text-right">${formatMoney(monto)}</td>
                        </tr>
                    `}).join('') || '<tr><td colspan="3" class="p-4 text-center text-slate-400">No se registran facturas de compra asociadas.</td></tr>'}
                </tbody>
            </table>
        </div>
        <p class="text-[10px] text-slate-400 mt-2 text-center">* Haz clic en una compra para ver el comprobante</p>
    ` : '';

    let tabsButtonsHtml = `<button onclick="window.switchClientTab('general')" id="tab-btn-general" class="px-4 py-2 text-xs font-bold border-b-2 border-blue-600 text-blue-600 focus:outline-none transition-all uppercase tracking-wide">Datos Generales</button>`;
    if (isCliente) tabsButtonsHtml += `<button onclick="window.switchClientTab('ventas')" id="tab-btn-ventas" class="px-4 py-2 text-xs font-bold border-b-2 border-transparent text-slate-500 hover:text-slate-800 focus:outline-none transition-all uppercase tracking-wide">Ventas</button>`;
    if (isProveedor) tabsButtonsHtml += `<button onclick="window.switchClientTab('compras')" id="tab-btn-compras" class="px-4 py-2 text-xs font-bold border-b-2 border-transparent text-slate-500 hover:text-slate-800 focus:outline-none transition-all uppercase tracking-wide">Compras</button>`;

    const modalHtml = `
        <div class="border-b border-slate-150 p-5 bg-slate-50 rounded-t-3xl">
            <div class="flex justify-between items-start">
                <div>
                    <h3 class="text-lg font-bold text-slate-900">Ficha de ${tipoTexto || 'Entidad'}</h3>
                    <p class="text-xs text-blue-600 font-semibold mt-0.5">${client.nombreRazonSocial || client.nombre_RazonSocial || '-'} • ${client.tipoDocumento || ''} ${client.numeroDocumento || ''}</p>
                </div>
                <button class="text-slate-400 hover:text-slate-600 text-2xl font-black" onclick="closeModal(event)">&times;</button>
            </div>
        </div>
        <div class="p-6 text-slate-800">
            <div class="flex border-b border-slate-200 mb-6 gap-2 overflow-x-auto">
                ${tabsButtonsHtml}
            </div>
            <div id="client-tab-general" class="client-tab-panel">${generalTabHtml}</div>
            ${isCliente ? `<div id="client-tab-ventas" class="client-tab-panel hidden">${salesTabHtml}</div>` : ''}
            ${isProveedor ? `<div id="client-tab-compras" class="client-tab-panel hidden">${purchasesTabHtml}</div>` : ''}
        </div>
    `;

    showModal(modalHtml, 'max-w-3xl');

    window.switchClientTab = (tabId) => {
        document.querySelectorAll('.client-tab-panel').forEach(panel => panel.classList.add('hidden'));
        document.getElementById(`client-tab-${tabId}`).classList.remove('hidden');
        const activeClass = ['border-blue-600', 'text-blue-600'];
        const inactiveClass = ['border-transparent', 'text-slate-500', 'hover:text-slate-800'];
        ['general', 'ventas', 'compras'].forEach(t => {
            const btn = document.getElementById(`tab-btn-${t}`);
            if (btn) {
                if (t === tabId) { btn.classList.add(...activeClass); btn.classList.remove(...inactiveClass); }
                else { btn.classList.remove(...activeClass); btn.classList.add(...inactiveClass); }
            }
        });
    };
};

// ==========================================
// COMPROBANTE FORMAL DE VENTA (BOLETA / FACTURA)
// ==========================================
window.verDetallesVenta = async (idVenta) => {
    const venta = (window.currentClientSalesList || []).find(s => s.idVenta === idVenta) || {};
    const client = window.currentClientInfo || {};

    Swal.fire({
        title: 'Generando comprobante...',
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading(); }
    });

    let detalles = [];
    try {
        detalles = await api.getSaleDetails(idVenta);
    } catch (e) {
        detalles = [];
    }

    // Datos de tu empresa — actualizá esto con tus datos reales
    const EMPRESA = {
        razonSocial: 'DELGADO E.I.R.L.',
        ruc: '20601234567',
        direccion: 'Av. Industrial 123, Trujillo - Perú'
    };

    const tipoComprobante = (venta.tipoComprobante || 'BOLETA DE VENTA').toUpperCase();
    const serie = venta.serieCorrelativa || 'S/N';
    const fechaRaw = venta.fechaEmision || venta.fecha_emision || '';
    const fecha = fechaRaw ? new Date(fechaRaw).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' }) : '-';
    const clienteNombre = client.nombreRazonSocial || client.nombre_RazonSocial || 'Cliente Mostrador';
    const clienteDoc = `${client.tipoDocumento || ''} ${client.numeroDocumento || ''}`.trim() || '-';

    const totalGeneral = venta.total ?? detalles.reduce((s, d) => s + (d.subTotal || d.subtotal || 0), 0);
    const opGravada = totalGeneral / 1.18;
    const igv = totalGeneral - opGravada;

    const filasHtml = detalles.map((d, idx) => {
        const prodName = d.idProducto?.nombreDescripcion || d.idProducto?.nombre_descripcion || d.producto?.nombre_descripcion || 'Producto';
        const subtotal = d.subTotal ?? d.subtotal ?? 0;
        return `
            <tr class="border-b border-slate-200">
                <td class="py-2 px-2 text-slate-400 text-xs">${idx + 1}</td>
                <td class="py-2 px-2 text-slate-800">${prodName}</td>
                <td class="py-2 px-2 text-slate-600 text-center">${d.cantidad || 0}</td>
                <td class="py-2 px-2 text-slate-600 text-right">${formatMoney(d.precioUnitario)}</td>
                <td class="py-2 px-2 text-slate-900 font-semibold text-right">${formatMoney(subtotal)}</td>
            </tr>
        `;
    }).join('') || `<tr><td colspan="5" class="py-6 text-center text-slate-400">Sin productos registrados.</td></tr>`;

    const htmlDocumento = `
        <div class="bg-white text-slate-800 rounded-2xl border border-slate-200 p-8 text-left max-w-2xl mx-auto" id="doc-print-area">
            <div class="flex justify-between items-start border-b-4 border-blue-600 pb-4 mb-6">
                <div>
                    <h2 class="text-2xl font-black text-blue-700 tracking-tight leading-none">${EMPRESA.razonSocial}</h2>
                    <p class="text-xs text-slate-500 mt-1">RUC: ${EMPRESA.ruc}</p>
                    <p class="text-xs text-slate-500">${EMPRESA.direccion}</p>
                </div>
                <div class="text-right border-2 border-slate-800 rounded-lg px-4 py-2">
                    <p class="text-xs font-bold uppercase text-slate-600">${tipoComprobante}</p>
                    <p class="text-lg font-mono font-black text-slate-900">${serie}</p>
                </div>
            </div>

            <div class="grid grid-cols-2 gap-4 mb-6 text-sm">
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Cliente</p>
                    <p class="font-semibold text-slate-800">${clienteNombre}</p>
                    <p class="text-slate-500 text-xs">${clienteDoc}</p>
                </div>
                <div class="text-right">
                    <p class="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Fecha de Emisión</p>
                    <p class="font-semibold text-slate-800">${fecha}</p>
                </div>
            </div>

            <table class="w-full text-left text-sm border-collapse mb-4">
                <thead>
                    <tr class="bg-slate-100 border-b-2 border-slate-300">
                        <th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase">#</th>
                        <th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase">Descripción</th>
                        <th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase text-center">Cant.</th>
                        <th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase text-right">P. Unit.</th>
                        <th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase text-right">Importe</th>
                    </tr>
                </thead>
                <tbody>${filasHtml}</tbody>
            </table>

            <div class="flex justify-end">
                <div class="w-56 space-y-1 text-sm">
                    <div class="flex justify-between text-slate-500">
                        <span>Op. Gravada</span><span>${formatMoney(opGravada)}</span>
                    </div>
                    <div class="flex justify-between text-slate-500">
                        <span>IGV (18%)</span><span>${formatMoney(igv)}</span>
                    </div>
                    <div class="flex justify-between font-black text-lg text-slate-900 border-t-2 border-slate-800 pt-1 mt-1">
                        <span>TOTAL</span><span>${formatMoney(totalGeneral)}</span>
                    </div>
                </div>
            </div>

            <p class="text-center text-[10px] text-slate-400 mt-6 border-t border-slate-100 pt-3">
                Representación auxiliar del comprobante de venta. Documento generado por sistema.
            </p>
        </div>
    `;

    Swal.fire({
        html: htmlDocumento,
        width: '650px',
        showCloseButton: true,
        confirmButtonText: '<i class="bi bi-printer"></i> Imprimir',
        confirmButtonColor: '#2563EB',
        showCancelButton: true,
        cancelButtonText: 'Cerrar',
        customClass: { popup: 'rounded-2xl' },
        preConfirm: () => {
            const contenidoPrint = `
                <div class="doc-header" style="--accent:#2563eb">
                    <div>
                        <p class="doc-brand">${EMPRESA.razonSocial}</p>
                        <p class="doc-sub">RUC: ${EMPRESA.ruc}</p>
                        <p class="doc-sub">${EMPRESA.direccion}</p>
                    </div>
                    <div class="doc-badge">
                        <p>${tipoComprobante}</p>
                        <p>${serie}</p>
                    </div>
                </div>
                <div class="doc-meta-grid">
                    <div>
                        <p class="label">Cliente</p>
                        <p class="value">${clienteNombre}</p>
                        <p class="small">${clienteDoc}</p>
                    </div>
                    <div class="right">
                        <p class="label">Fecha de Emisión</p>
                        <p class="value">${fecha}</p>
                    </div>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th>#</th><th>Descripción</th><th class="txt-center">Cant.</th><th class="txt-right">P. Unit.</th><th class="txt-right">Importe</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${detalles.map((d, idx) => {
                            const prodName = d.idProducto?.nombreDescripcion || d.idProducto?.nombre_descripcion || d.producto?.nombre_descripcion || 'Producto';
                            const subtotal = d.subTotal ?? d.subtotal ?? 0;
                            return `<tr><td class="txt-idx">${idx + 1}</td><td>${prodName}</td><td class="txt-center">${d.cantidad || 0}</td><td class="txt-right">${formatMoney(d.precioUnitario)}</td><td class="txt-right">${formatMoney(subtotal)}</td></tr>`;
                        }).join('') || '<tr><td colspan="5" class="txt-center">Sin productos.</td></tr>'}
                    </tbody>
                </table>
                <div class="doc-totales">
                    <div class="doc-totales-box">
                        <div class="doc-totales-row"><span>Op. Gravada</span><span>${formatMoney(opGravada)}</span></div>
                        <div class="doc-totales-row"><span>IGV (18%)</span><span>${formatMoney(igv)}</span></div>
                        <div class="doc-totales-final"><span>TOTAL</span><span>${formatMoney(totalGeneral)}</span></div>
                    </div>
                </div>
                <p class="doc-footer">Representación auxiliar del comprobante de venta. Documento generado por sistema.</p>
            `;
            window.imprimirComprobante(`${tipoComprobante} ${serie}`, contenidoPrint);
            return false; // el Swal no se cierra
        }
    });
};

// ==========================================
// COMPROBANTE FORMAL DE COMPRA
// ==========================================
window.verDetallesCompra = async (idCompra) => {
    Swal.fire({
        title: 'Generando comprobante...',
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading(); }
    });

    let compra;
    try {
        compra = await api.getPurchaseById(idCompra);
    } catch (e) {
        compra = null;
    }
    if (!compra) return Swal.fire('Error', 'No se pudo cargar el detalle de la compra.', 'error');

    const proveedorNombre = compra.idProveedor?.nombreRazonSocial ?? compra.proveedor?.nombre_RazonSocial ?? 'N/A';
    const proveedorDoc = `${compra.idProveedor?.tipoDocumento || compra.proveedor?.tipoDocumento || ''} ${compra.idProveedor?.numeroDocumento || compra.proveedor?.numeroDocumento || ''}`.trim() || '-';
    const fecha = compra.fechaCompra ? new Date(compra.fechaCompra).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' }) : '-';
    const tipoComprobante = (compra.tipoComprobante || 'FACTURA').toUpperCase();
    const serie = compra.serieCorrelativa || 'S/N';
    const totalGeneral = compra.montoTotal ?? 0;
    const opGravada = totalGeneral / 1.18;
    const igv = totalGeneral - opGravada;

    const items = compra.listaDetalleCompra || compra.detallesCom || [];
    const filasHtml = items.map((d, idx) => {
        const objProd = d.idProducto || d.producto || {};
        const costoU = d.precioCostoUnitario ?? d.precio_costo_unitario ?? 0;
        const cant = d.cantidad ?? 0;
        const loteNum = d.lote?.numeroLote ?? d.lote?.numero_lote ?? d.numeroLote ?? '';
        return `
            <tr class="border-b border-slate-200">
                <td class="py-2 px-2 text-slate-400 text-xs">${idx + 1}</td>
                <td class="py-2 px-2 text-slate-800">
                    ${objProd.nombreDescripcion ?? objProd.nombre_descripcion ?? 'Producto'}
                    ${loteNum ? `<span class="block text-[10px] text-slate-400 font-mono">Lote: ${loteNum}</span>` : ''}
                </td>
                <td class="py-2 px-2 text-slate-600 text-center">${cant}</td>
                <td class="py-2 px-2 text-slate-600 text-right">${formatMoney(costoU)}</td>
                <td class="py-2 px-2 text-slate-900 font-semibold text-right">${formatMoney(cant * costoU)}</td>
            </tr>
        `;
    }).join('') || `<tr><td colspan="5" class="py-6 text-center text-slate-400">Sin productos registrados.</td></tr>`;

    const htmlDocumento = `
        <div class="bg-white text-slate-800 rounded-2xl border border-slate-200 p-8 text-left max-w-2xl mx-auto" id="doc-print-area">
            <div class="flex justify-between items-start border-b-4 border-amber-600 pb-4 mb-6">
                <div>
                    <h2 class="text-2xl font-black text-amber-700 tracking-tight leading-none">COMPROBANTE DE COMPRA</h2>
                    <p class="text-xs text-slate-500 mt-1">Ingreso de mercadería al almacén</p>
                </div>
                <div class="text-right border-2 border-slate-800 rounded-lg px-4 py-2">
                    <p class="text-xs font-bold uppercase text-slate-600">${tipoComprobante}</p>
                    <p class="text-lg font-mono font-black text-slate-900">${serie}</p>
                </div>
            </div>

            <div class="grid grid-cols-2 gap-4 mb-6 text-sm">
                <div>
                    <p class="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Proveedor</p>
                    <p class="font-semibold text-slate-800">${proveedorNombre}</p>
                    <p class="text-slate-500 text-xs">${proveedorDoc}</p>
                </div>
                <div class="text-right">
                    <p class="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Fecha de Compra</p>
                    <p class="font-semibold text-slate-800">${fecha}</p>
                </div>
            </div>

            <table class="w-full text-left text-sm border-collapse mb-4">
                <thead>
                    <tr class="bg-slate-100 border-b-2 border-slate-300">
                        <th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase">#</th>
                        <th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase">Descripción</th>
                        <th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase text-center">Cant.</th>
                        <th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase text-right">Costo U.</th>
                        <th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase text-right">Importe</th>
                    </tr>
                </thead>
                <tbody>${filasHtml}</tbody>
            </table>

            <div class="flex justify-end">
                <div class="w-56 space-y-1 text-sm">
                    <div class="flex justify-between text-slate-500">
                        <span>Op. Gravada</span><span>${formatMoney(opGravada)}</span>
                    </div>
                    <div class="flex justify-between text-slate-500">
                        <span>IGV (18%)</span><span>${formatMoney(igv)}</span>
                    </div>
                    <div class="flex justify-between font-black text-lg text-slate-900 border-t-2 border-slate-800 pt-1 mt-1">
                        <span>TOTAL</span><span>${formatMoney(totalGeneral)}</span>
                    </div>
                </div>
            </div>

            <p class="text-center text-[10px] text-slate-400 mt-6 border-t border-slate-100 pt-3">
                Documento interno de control de compras. No constituye comprobante tributario emitido por el proveedor.
            </p>
        </div>
    `;

    Swal.fire({
        html: htmlDocumento,
        width: '650px',
        showCloseButton: true,
        confirmButtonText: '<i class="bi bi-printer"></i> Imprimir',
        confirmButtonColor: '#D97706',
        showCancelButton: true,
        cancelButtonText: 'Cerrar',
        customClass: { popup: 'rounded-2xl' },
        preConfirm: () => {
            const contenidoPrint = `
                <div class="doc-header" style="--accent:#d97706">
                    <div>
                        <p class="doc-brand" style="color:#b45309">COMPROBANTE DE COMPRA</p>
                        <p class="doc-sub">Ingreso de mercadería al almacén</p>
                    </div>
                    <div class="doc-badge">
                        <p>${tipoComprobante}</p>
                        <p>${serie}</p>
                    </div>
                </div>
                <div class="doc-meta-grid">
                    <div>
                        <p class="label">Proveedor</p>
                        <p class="value">${proveedorNombre}</p>
                        <p class="small">${proveedorDoc}</p>
                    </div>
                    <div class="right">
                        <p class="label">Fecha de Compra</p>
                        <p class="value">${fecha}</p>
                    </div>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th>#</th><th>Descripción</th><th class="txt-center">Cant.</th><th class="txt-right">Costo U.</th><th class="txt-right">Importe</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${items.map((d, idx) => {
                            const objProd = d.idProducto || d.producto || {};
                            const costoU = d.precioCostoUnitario ?? d.precio_costo_unitario ?? 0;
                            const cant = d.cantidad ?? 0;
                            const loteNum = d.lote?.numeroLote ?? d.lote?.numero_lote ?? d.numeroLote ?? '';
                            return `<tr><td class="txt-idx">${idx + 1}</td><td>${objProd.nombreDescripcion ?? objProd.nombre_descripcion ?? 'Producto'}${loteNum ? `<span class="lote-tag">Lote: ${loteNum}</span>` : ''}</td><td class="txt-center">${cant}</td><td class="txt-right">${formatMoney(costoU)}</td><td class="txt-right">${formatMoney(cant * costoU)}</td></tr>`;
                        }).join('') || '<tr><td colspan="5" class="txt-center">Sin productos.</td></tr>'}
                    </tbody>
                </table>
                <div class="doc-totales">
                    <div class="doc-totales-box">
                        <div class="doc-totales-row"><span>Op. Gravada</span><span>${formatMoney(opGravada)}</span></div>
                        <div class="doc-totales-row"><span>IGV (18%)</span><span>${formatMoney(igv)}</span></div>
                        <div class="doc-totales-final"><span>TOTAL</span><span>${formatMoney(totalGeneral)}</span></div>
                    </div>
                </div>
                <p class="doc-footer">Documento interno de control de compras. No constituye comprobante tributario emitido por el proveedor.</p>
            `;
            window.imprimirComprobante(`${tipoComprobante} ${serie}`, contenidoPrint);
            return false;
        }
    });
};