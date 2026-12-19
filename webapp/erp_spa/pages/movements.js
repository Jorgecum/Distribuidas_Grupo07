let kardexCurrentPage = 1;
const kardexPerPage = 15;

async function renderMovimientos(c) {
    if (!document.getElementById('kardex-table-container')) {
        c.innerHTML = `
            <div id="kardex-table-container" class="mb-6 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4" data-aos="fade-down">
                <div>
                    <h2 class="text-2xl font-bold text-[#F8FAFC] tracking-tight">Kardex de Movimientos Global</h2>
                    <p class="text-sm text-[#CBD5E1] mt-1">Bitácora central de entradas, salidas y ajustes de stock en tiempo real.</p>
                </div>
            </div>

            <div class="bg-[#1E293B] rounded-2xl shadow-sm border border-[#334155] overflow-hidden flex flex-col" data-aos="fade-up">
                <div class="overflow-x-auto custom-scrollbar flex-grow">
                    <table class="w-full text-left border-collapse">
                        <thead>
                            <tr class="bg-[#111827] border-b border-[#334155]">
                                <th class="p-4 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Fecha y Hora</th>
                                <th class="p-4 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Movimiento</th>
                                <th class="p-4 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Producto</th>
                                <th class="p-4 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Cant.</th>
                                <th class="p-4 text-xs font-bold text-[#CBD5E1] uppercase tracking-wider">Motivo / Documento Referencia</th>
                            </tr>
                        </thead>
                        <tbody id="kardex-table-body" class="divide-y divide-[#334155]">
                            <!-- Se inyecta dinámicamente -->
                        </tbody>
                    </table>
                </div>

                <div id="kardex-pagination-bar" class="bg-[#111827] px-6 py-3 border-t border-[#334155] flex items-center justify-between">
                    <!-- Se inyecta dinámicamente -->
                </div>
            </div>
        `;
    }

    const movs = await api.getRecentMovements ? await api.getRecentMovements() : [];
    actualizarContenidoKardex(movs);
}

function actualizarContenidoKardex(movs) {
    const totalPages = Math.ceil(movs.length / kardexPerPage) || 1;
    if (kardexCurrentPage > totalPages) kardexCurrentPage = totalPages;
    if (kardexCurrentPage < 1) kardexCurrentPage = 1;

    const startIndex = (kardexCurrentPage - 1) * kardexPerPage;
    const endIndex = startIndex + kardexPerPage;
    const paginatedMovs = movs.slice(startIndex, endIndex);

    const rows = paginatedMovs.map(m => {
        const tipoObj = m.idTipoMovimiento || m.tipoMovimiento;
        const tipoNombre = tipoObj?.nombre || tipoObj || 'MOVIMIENTO';
        const tipo = String(tipoNombre).toUpperCase();

        const isEntrada = tipo.includes('ENTRADA') || tipo === '1';
        const isSalida = tipo.includes('SALIDA') || tipo === '2';
        const textoTipo = isEntrada ? 'ENTRADA' : isSalida ? 'SALIDA' : tipo;

        // Reutilizamos las clases .badge-* que ya existen en style.css,
        // están pensadas para verse bien en ambos temas sin dark:/light:
        const badgeClass = isEntrada ? 'badge-success' : isSalida ? 'badge-danger' : 'badge-warning';
        const qtyClass = isEntrada ? 'text-success' : isSalida ? 'text-danger' : 'text-warning';
        const sign = isEntrada ? '+' : isSalida ? '-' : '';

        const fechaCruda = m.fecha || '';
        const fecha = fechaCruda ? new Date(fechaCruda).toLocaleString('es-PE') : '-';

        const prodObj = m.idProducto;
        const productoNombre = prodObj?.nombreDescripcion || prodObj?.nombre_descripcion || prodObj?.nombre || 'Producto sin nombre';

        return `
            <tr class="hover:bg-black/5 transition-colors border-b border-[#334155] last:border-0">
                <td class="p-4 whitespace-nowrap text-[#CBD5E1] font-mono text-xs">${fecha}</td>
                <td class="p-4 whitespace-nowrap">
                    <span class="badge ${badgeClass}">${textoTipo}</span>
                </td>
                <td class="p-4 whitespace-nowrap text-[#F8FAFC] font-semibold">${productoNombre}</td>
                <td class="p-4 whitespace-nowrap font-black text-lg ${qtyClass}">${sign}${m.cantidad || 0}</td>
                <td class="p-4 text-[#CBD5E1]">${m.referencia || '-'}</td>
            </tr>
        `;
    }).join('');

    const tbody = document.getElementById('kardex-table-body');
    if (tbody) {
        tbody.innerHTML = rows || '<tr><td colspan="5" class="p-12 text-center text-[#CBD5E1]"><i class="bi bi-arrow-left-right text-3xl opacity-50 block mb-2"></i>No hay movimientos registrados.</td></tr>';
    }

    const paginationBar = document.getElementById('kardex-pagination-bar');
    if (paginationBar) {
        paginationBar.innerHTML = `
            <div class="text-xs text-[#CBD5E1] font-medium">
                Mostrando del <span class="text-[#F8FAFC] font-bold">${movs.length > 0 ? startIndex + 1 : 0}</span> al <span class="text-[#F8FAFC] font-bold">${Math.min(endIndex, movs.length)}</span> de <span class="text-[#F8FAFC] font-bold">${movs.length}</span> registros
            </div>
            <div class="flex items-center gap-3">
                <button onclick="window.cambiarPaginaKardex(-1)"
                    class="px-4 py-2 bg-[#1E293B] hover:bg-[#334155] text-[#CBD5E1] rounded-xl text-xs font-bold transition-all border border-[#334155] disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
                    ${kardexCurrentPage === 1 ? 'disabled' : ''}>
                    <i class="bi bi-chevron-left mr-1"></i> Anterior
                </button>

                <span class="text-xs font-mono text-[#CBD5E1] font-bold">
                    Página <span class="text-blue-400">${kardexCurrentPage}</span> de <span class="text-[#F8FAFC]">${totalPages}</span>
                </span>

                <button onclick="window.cambiarPaginaKardex(1)"
                    class="px-4 py-2 bg-[#1E293B] hover:bg-[#334155] text-[#CBD5E1] rounded-xl text-xs font-bold transition-all border border-[#334155] disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
                    ${kardexCurrentPage >= totalPages ? 'disabled' : ''}>
                    Siguiente <i class="bi bi-chevron-right ml-1"></i>
                </button>
            </div>
        `;
    }
}

window.cambiarPaginaKardex = async (direccion) => {
    kardexCurrentPage += direccion;
    const movs = await api.getRecentMovements ? await api.getRecentMovements() : [];
    actualizarContenidoKardex(movs);
};

window.renderMovimientos = renderMovimientos;