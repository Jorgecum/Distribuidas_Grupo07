async function renderReports(c) {
    const salesRaw = await api.getSales();
    const sales = Array.isArray(salesRaw) ? salesRaw : (salesRaw.content || []);

    // Obtenemos el total real directo de la Base de Datos para Ventas
    const reportSalesRaw = await api.getReportSales ? await api.getReportSales(0, 1) : null;
    const totalSalesCount = reportSalesRaw && reportSalesRaw.cantidadGlobal !== undefined ? reportSalesRaw.cantidadGlobal : 0;

    // Extraemos el total de compras del objeto paginado
    const purchasesRaw = await api.getPurchases(0, 1);
    const totalPurchasesCount = purchasesRaw.totalElements !== undefined ? purchasesRaw.totalElements : (purchasesRaw.length || 0);

    const products = await api.getProducts();
    const entities = await api.getEntitiesList();
    const installments = await api.getInstallments ? await api.getInstallments() : [];
    
    state.selectedReportId = state.selectedReportId || null;
    state.reportSearchQuery = state.reportSearchQuery || '';
    state.reportsFilter = state.reportsFilter || {
        dateStart: '',
        dateEnd: '',
        client: '',
        seller: '',
        docType: 'Todos',
        supplier: '',
        category: 'Todos',
        product: '',
        stockBajo: false
    };

    const REPORTS_METADATA = [
        { id: 'ventas', title: 'Ventas', desc: 'Análisis completo de ingresos y comprobantes', icon: 'bi-graph-up-arrow', color: 'text-blue-500 bg-blue-500/10', count: `${totalSalesCount} ventas` },
        { id: 'compras', title: 'Compras', desc: 'Control de adquisiciones y proveedores', icon: 'bi-cart-check-fill', color: 'text-emerald-500 bg-emerald-500/10', count: `${totalPurchasesCount} compras` },
        { id: 'clientes', title: 'Clientes', desc: 'Historial comercial y proformas', icon: 'bi-people-fill', color: 'text-indigo-500 bg-indigo-500/10', count: `${entities.filter(e=>e.nombreTipoEntidad==='CLIENTE' || e.idTipoEntidad?.nombre==='CLIENTE').length} clientes` },
        { id: 'stock', title: 'Stock', desc: 'Control y valorización de inventario', icon: 'bi-box-seam-fill', color: 'text-amber-500 bg-amber-500/10', count: `${products.length} productos` }
    ];

    window.selectReport = (id) => {
        state.selectedReportId = id;
        state.reportsFilter = {
            dateStart: '',
            dateEnd: '',
            client: '',
            seller: '',
            docType: 'Todos',
            supplier: '',
            category: 'Todos',
            product: '',
            stockBajo: false
        };
        renderReports(c);
    };

    window.backToReports = () => {
        state.selectedReportId = null;
        renderReports(c);
    };

    window.updateReportFilter = (key, val) => {
        state.reportsFilter[key] = val;
        renderReports(c);
    };

    window.exportReport = async (format) => { 
        if (format === 'pdf') {
            await Swal.fire({
                title: 'Exportar a PDF',
                text: 'En la ventana de impresión que se abrirá, selecciona "Guardar como PDF" como destino.',
                icon: 'info',
                timer: 2500,
                showConfirmButton: false,
                customClass: { popup: 'rounded-2xl' }
            });
        }

        const report = REPORTS_METADATA.find(r => r.id === state.selectedReportId);
        const reportTitle = report ? `Reporte de ${report.title}` : 'Reporte General';

        Swal.fire({
            title: 'Procesando documento...',
            text: 'Obteniendo la totalidad de los registros. Por favor, espera.',
            allowOutsideClick: false,
            didOpen: () => { Swal.showLoading(); }
        });

        let printHtmlRows = '';
        let csvRows = [];
        let headers = [];

        // ==========================================
        // EXTRACCIÓN DE DATOS SEGÚN EL REPORTE
        // ==========================================
        if (state.selectedReportId === 'ventas') {
            const res = await api.getReportSales(0, 100000, state.reportsFilter.client || '', state.reportsFilter.dateStart || '', state.reportsFilter.dateEnd || '', state.reportsFilter.docType || 'Todos');
            const fullData = res ? (res.pagina?.content || []) : [];
            headers = ['FECHA', 'COMPROBANTE', 'CORRELATIVO', 'CLIENTE', 'TOTAL', 'ESTADO'];
            fullData.forEach(s => {
                const cName = s.cliente?.nombre_RazonSocial || s.cliente?.nombreRazonSocial || s.idCliente?.nombreRazonSocial || 'Cliente Mostrador';
                const estadoVenta = s.estado?.nombreEstado || s.idEstadoVenta?.nombreEstado || 'Activo';
                const fecha = s.fecha_emision || s.fechaEmision || '';
                const fechaFmt = fecha.includes('T') ? new Date(fecha).toLocaleString('es-PE', {dateStyle: 'short', timeStyle: 'short'}) : fecha;
                printHtmlRows += `<tr><td>${fechaFmt}</td><td>${s.tipo_comprobante || s.tipoComprobante}</td><td class="font-mono">${s.serie_correlativa || s.serieCorrelativa}</td><td>${cName}</td><td class="text-right font-bold">${formatMoney(s.total)}</td><td>${estadoVenta}</td></tr>`;
                csvRows.push([`"${fechaFmt}"`, `"${s.tipo_comprobante || s.tipoComprobante}"`, `"${s.serie_correlativa || s.serieCorrelativa}"`, `"${cName}"`, `"${s.total}"`, `"${estadoVenta}"`]);
            });
        } 
        else if (state.selectedReportId === 'compras') {
            const res = await api.getReportPurchases(0, 100000, state.reportsFilter.supplier || '', state.reportsFilter.dateStart || '', state.reportsFilter.dateEnd || '');
            const fullData = res ? (res.pagina?.content || []) : [];
            headers = ['FECHA', 'N° FACTURA', 'PROVEEDOR', 'TOTAL'];
            fullData.forEach(p => {
                const pName = p.proveedor?.nombre_RazonSocial || p.idProveedor?.nombreRazonSocial || 'Proveedor Desconocido';
                const fecha = p.fechaCompra ? new Date(p.fechaCompra).toLocaleDateString() : '';
                printHtmlRows += `<tr><td>${fecha}</td><td class="font-mono">${p.serieCorrelativa}</td><td>${pName}</td><td class="text-right font-bold">${formatMoney(p.montoTotal)}</td></tr>`;
                csvRows.push([`"${fecha}"`, `"${p.serieCorrelativa}"`, `"${pName}"`, `"${p.montoTotal}"`]);
            });
        } 
        else if (state.selectedReportId === 'stock') {
            // Filtrado desde memoria
            const filteredProducts = products.filter(p => {
                const catName = p.categoria?.nombreCategoria || 'General';
                if (state.reportsFilter.category && state.reportsFilter.category !== 'Todos' && catName !== state.reportsFilter.category) return false;
                if (state.reportsFilter.product && !(p.nombre_descripcion.toLowerCase().includes(state.reportsFilter.product.toLowerCase()) || (p.codigo_unico||'').toLowerCase().includes(state.reportsFilter.product.toLowerCase()))) return false;
                if (state.reportsFilter.stockBajo && p.stock > p.stock_minimo) return false;
                return true;
            });
            headers = ['CÓDIGO', 'PRODUCTO', 'CATEGORÍA', 'STOCK ACTUAL', 'STOCK MÍNIMO', 'ESTADO', 'VALORIZACIÓN'];
            filteredProducts.forEach(p => {
                let statusText = 'Normal';
                if (p.stock == null || p.stock === 0) statusText = 'Crítico';
                else if (p.stock <= p.stock_minimo) statusText = 'Bajo';
                const valorizacion = p.stock * p.precio_venta;

                printHtmlRows += `<tr><td class="font-mono">${p.codigo_unico || p.codigo_barras || p.id_producto}</td><td>${p.nombre_descripcion}</td><td>${p.categoria?.nombreCategoria || '-'}</td><td class="text-right">${p.stock}</td><td class="text-right">${p.stock_minimo}</td><td>${statusText}</td><td class="text-right font-bold">${formatMoney(valorizacion)}</td></tr>`;
                csvRows.push([`"${p.codigo_unico || ''}"`, `"${p.nombre_descripcion}"`, `"${p.categoria?.nombreCategoria || '-'}"`, `"${p.stock}"`, `"${p.stock_minimo}"`, `"${statusText}"`, `"${valorizacion}"`]);
            });
        }
        else if (state.selectedReportId === 'clientes') {
            const query = state.reportSearchQuery.toLowerCase().trim();
            const filteredClients = entities.filter(e => {
                const tipoStr = String(e.idTipoEntidad?.nombre || e.nombreTipoEntidad || '').toUpperCase();
                if (tipoStr !== 'CLIENTE') return false;
                return (e.numeroDocumento || '').toLowerCase().includes(query) ||
                       (e.nombre_RazonSocial || e.nombreRazonSocial || '').toLowerCase().includes(query) ||
                       (e.telefono || '').toLowerCase().includes(query) ||
                       (e.email || '').toLowerCase().includes(query);
            });
            headers = ['DNI/RUC', 'NOMBRE / RAZÓN SOCIAL', 'TELÉFONO', 'CORREO', 'ESTADO'];
            filteredClients.forEach(cl => {
                const nombre = cl.nombre_RazonSocial || cl.nombreRazonSocial || '-';
                printHtmlRows += `<tr><td class="font-mono">${cl.numeroDocumento}</td><td>${nombre}</td><td>${cl.telefono || '-'}</td><td>${cl.email || '-'}</td><td>${cl.nombreEstado}</td></tr>`;
                csvRows.push([`"${cl.numeroDocumento}"`, `"${nombre}"`, `"${cl.telefono || '-'}"`, `"${cl.email || '-'}"`, `"${cl.nombreEstado}"`]);
            });
        }

        const tableHeaderHtml = `<thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>`;
        const cleanTableHtml = `<table>${tableHeaderHtml}<tbody>${printHtmlRows}</tbody></table>`;

        Swal.close();

        // 3. GENERAR EL DOCUMENTO IMPRESO O PDF
        if (format === 'pdf' || format === 'print') {
            let kpiHtml = '';
            const kpiCards = document.querySelectorAll('.exportable-kpi'); 
            if (kpiCards.length > 0) {
                kpiHtml = '<div class="kpi-container">';
                kpiCards.forEach(card => {
                    const label = card.querySelector('span')?.textContent || '';
                    const value = card.querySelector('h3')?.textContent || '';
                    if (label && value) kpiHtml += `<div class="kpi-card"><div class="kpi-label">${label}</div><div class="kpi-value">${value}</div></div>`;
                });
                kpiHtml += '</div>';
            }

            let filtersText = '';
            const f = state.reportsFilter;
            const filterParts = [];
            if (f.dateStart || f.dateEnd) filterParts.push(`Fechas: ${f.dateStart || 'Inicio'} al ${f.dateEnd || 'Fin'}`);
            if (f.client) filterParts.push(`Cliente: ${f.client}`);
            if (f.supplier) filterParts.push(`Proveedor: ${f.supplier}`);
            if (f.docType && f.docType !== 'Todos') filterParts.push(`Documento: ${f.docType}`);
            if (f.category && f.category !== 'Todos') filterParts.push(`Categoría: ${f.category}`);
            if (f.stockBajo) filterParts.push(`Stock: Crítico/Bajo`);
            if (filterParts.length > 0) filtersText = filterParts.join(' | ');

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
                    <title>${reportTitle} - Delgado ERP</title>
                    <style>
                        @media print { @page { margin: 0; size: A4 portrait; } body { padding: 1.5cm; } * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } }
                        body { font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; background: #ffffff; margin: 0; padding: 40px; }
                        .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #2563eb; padding-bottom: 15px; margin-bottom: 30px; }
                        .header-brand { font-size: 24px; font-weight: 900; color: #0f172a; letter-spacing: -0.5px; margin: 0; }
                        .header-brand span { color: #2563eb; }
                        .header-meta { text-align: right; }
                        .header-title { font-size: 18px; font-weight: bold; color: #0f172a; text-transform: uppercase; margin: 0 0 4px 0; }
                        .header-date { font-size: 11px; color: #64748b; font-weight: 500; }
                        .header-filters { font-size: 10px; color: #2563eb; font-weight: 600; margin-top: 5px; }
                        .kpi-container { display: flex; gap: 15px; margin-bottom: 30px; }
                        .kpi-card { flex: 1; background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #2563eb; padding: 12px 15px; border-radius: 6px; }
                        .kpi-label { font-size: 9px; color: #64748b; text-transform: uppercase; font-weight: bold; margin-bottom: 4px; }
                        .kpi-value { font-size: 16px; font-weight: 900; color: #0f172a; }
                        table { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 30px; }
                        thead th { background-color: #1e293b; color: #ffffff; padding: 10px 12px; text-transform: uppercase; font-size: 10px; font-weight: 600; text-align: left; }
                        tbody td { padding: 9px 12px; border-bottom: 1px solid #e2e8f0; color: #334155; }
                        tbody tr:nth-child(even) { background-color: #f8fafc; }
                        th.text-right, td.text-right { text-align: right; }
                        .font-bold { font-weight: bold; color: #0f172a; }
                        .font-mono { font-family: monospace; font-size: 11.5px; }
                        .footer { margin-top: 40px; padding-top: 15px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 10px; color: #94a3b8; }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <div><h1 class="header-brand">DELGADO <span>ERP</span></h1></div>
                        <div class="header-meta">
                            <h2 class="header-title">${reportTitle}</h2>
                            <div class="header-date">Emitido: ${new Date().toLocaleString('es-PE')}</div>
                            ${filtersText ? `<div class="header-filters">${filtersText}</div>` : ''}
                        </div>
                    </div>
                    ${kpiHtml}
                    ${cleanTableHtml}
                    <div class="footer">Documento generado automáticamente por Delgado ERP &copy; ${new Date().getFullYear()}</div>
                </body>
                </html>
            `);
            iframeDoc.close();
            
            setTimeout(() => {
                printIframe.contentWindow.focus();
                printIframe.contentWindow.print();
                setTimeout(() => document.body.removeChild(printIframe), 1000);
            }, 300);
            return;
        }

        // ==========================================
        // EXPORTACIÓN EXCEL COMPLETA
        // ==========================================
        const csvContent = "\uFEFF" + [headers.map(h => `"${h.replace(/"/g, '""')}"`).join(','), ...csvRows.map(r => r.join(','))].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `${state.selectedReportId || 'reporte'}_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };
    
    // RENDER LANDING PAGE
    if (state.selectedReportId === null) {
        const filteredReports = REPORTS_METADATA.filter(r => 
            r.title.toLowerCase().includes(state.reportSearchQuery.toLowerCase()) || 
            r.desc.toLowerCase().includes(state.reportSearchQuery.toLowerCase())
        );

        const cardsHtml = filteredReports.map(r => `
            <div onclick="window.selectReport('${r.id}')" 
                 class="bg-[#1E293B] rounded-2xl p-6 border border-[#334155] hover:shadow-xl hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between group">
                <div>
                    <div class="flex justify-between items-start mb-4">
                        <div class="w-12 h-12 rounded-xl flex items-center justify-center text-2xl ${r.color} shadow-inner transition-transform group-hover:scale-110">
                            <i class="bi ${r.icon}"></i>
                        </div>
                        <span class="text-[10px] font-bold text-[#CBD5E1] bg-[#111827] px-2.5 py-1 rounded-full uppercase tracking-wide border border-[#334155]">
                            ${r.count}
                        </span>
                    </div>
                    <h4 class="font-bold text-[#F8FAFC] text-base group-hover:text-[#3B82F6] transition-colors leading-tight mb-2">${r.title}</h4>
                    <p class="text-xs text-[#CBD5E1] leading-relaxed">${r.desc}</p>
                </div>
                <div class="mt-6 flex justify-end">
                    <span class="w-8 h-8 rounded-full bg-[#111827] border border-[#334155] group-hover:bg-[#3B82F6] group-hover:text-white group-hover:border-[#3B82F6] flex items-center justify-center text-[#CBD5E1] transition-all">
                        <i class="bi bi-arrow-right"></i>
                    </span>
                </div>
            </div>
        `).join('');

        c.innerHTML = `
            <div class="mb-6 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4" data-aos="fade-down">
                <div>
                    <h2 class="text-2xl font-bold text-[#F8FAFC] tracking-tight">Centro de Reportes</h2>
                    <p class="text-sm text-[#CBD5E1] mt-1">Análisis operativo de ventas, compras, clientes e inventario</p>
                </div>
                <div class="relative w-full sm:max-w-xs shrink-0">
                    <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <i class="bi bi-search text-slate-400"></i>
                    </div>
                    <input type="text" id="report-search-input" value="${state.reportSearchQuery}"
                           class="w-full pl-10 pr-4 py-2 rounded-xl border-[#334155] bg-[#1F2937] text-[#F8FAFC] focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none text-sm" 
                           placeholder="Buscar reporte...">
                </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6" data-aos="fade-up">
                ${cardsHtml || '<div class="col-span-full text-center text-slate-500 p-12">No se encontraron reportes con ese criterio.</div>'}
            </div>
        `;

        const sInput = document.getElementById('report-search-input');
        if (sInput) {
            sInput.focus();
            sInput.setSelectionRange(sInput.value.length, sInput.value.length);
            sInput.addEventListener('input', e => {
                state.reportSearchQuery = e.target.value;
                window.renderReports(c);
            });
        }
        return;
    }

    let subHtml = ''; 

    // 1. VENTAS
    if (state.selectedReportId === 'ventas') {
        state.reporteVentasPage = state.reporteVentasPage || 0;

        const reporteVentasData = await api.getReportSales(
            state.reporteVentasPage, 10, state.reportsFilter.client || '', state.reportsFilter.dateStart || '', state.reportsFilter.dateEnd || '', state.reportsFilter.docType || 'Todos'
        );

        const pageData = reporteVentasData ? reporteVentasData.pagina : { content: [], number: 0, totalPages: 1, totalElements: 0 };
        const ventasPaginadas = pageData.content || [];

        const startRecord = pageData.totalElements === 0 ? 0 : (pageData.number * 10) + 1;
        const endRecord = Math.min((pageData.number + 1) * 10, pageData.totalElements);

        subHtml = `
            <div class="grid grid-cols-1 sm:grid-cols-5 gap-4 mb-6">
                <div class="exportable-kpi bg-[#111827] rounded-xl p-4 border border-[#334155]">
                    <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Total Vendido</span>
                    <h3 class="text-lg font-black text-emerald-400">${formatMoney(reporteVentasData ? reporteVentasData.totalGlobal : 0)}</h3>
                </div>
                <div class="exportable-kpi bg-[#111827] rounded-xl p-4 border border-[#334155]">
                    <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Cantidad Ventas</span>
                    <h3 class="text-lg font-black text-blue-400">${reporteVentasData ? reporteVentasData.cantidadGlobal : 0}</h3>
                </div>
                <div class="exportable-kpi bg-[#111827] rounded-xl p-4 border border-[#334155]">
                    <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Ventas Hoy</span>
                    <h3 class="text-lg font-black text-[#F8FAFC]">${formatMoney(reporteVentasData ? reporteVentasData.ventasHoy : 0)}</h3>
                </div>
                <div class="exportable-kpi bg-[#111827] rounded-xl p-4 border border-[#334155]">
                    <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Ventas del Mes</span>
                    <h3 class="text-lg font-black text-[#F8FAFC]">${formatMoney(reporteVentasData ? reporteVentasData.ventasMes : 0)}</h3>
                </div>
                <div class="exportable-kpi bg-[#111827] rounded-xl p-4 border border-[#334155] border-blue-500/30 bg-blue-500/5">
                    <span class="text-[10px] font-bold text-blue-400 uppercase tracking-wider block mb-1">Total Rango</span>
                    <h3 class="text-lg font-black text-[#3B82F6]">${formatMoney(reporteVentasData ? reporteVentasData.totalRango : 0)}</h3>
                </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6 p-4 rounded-xl bg-[#111827] border border-[#334155]">
                <div class="form-group mb-0">
                    <label class="block text-[10px] font-bold text-slate-400 uppercase mb-1">Fecha Inicio</label>
                    <input type="date" class="form-control text-xs py-1.5 rounded-xl border-[#334155] bg-[#1F2937] text-[#F8FAFC] w-full" 
                           value="${state.reportsFilter.dateStart}" onchange="state.reporteVentasPage = 0; window.updateReportFilter('dateStart', this.value)">
                </div>
                <div class="form-group mb-0">
                    <label class="block text-[10px] font-bold text-slate-400 uppercase mb-1">Fecha Fin</label>
                    <input type="date" class="form-control text-xs py-1.5 rounded-xl border-[#334155] bg-[#1F2937] text-[#F8FAFC] w-full" 
                           value="${state.reportsFilter.dateEnd}" onchange="state.reporteVentasPage = 0; window.updateReportFilter('dateEnd', this.value)">
                </div>
                <div class="form-group mb-0">
                    <label class="block text-[10px] font-bold text-slate-400 uppercase mb-1">Buscar Cliente</label>
                    <div class="relative">
                        <i class="bi bi-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"></i>
                        <input type="text" id="ventas-cliente-search" class="form-control pl-8 text-xs py-1.5 rounded-xl border-[#334155] bg-[#1F2937] text-[#F8FAFC] w-full outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/50 transition-all" 
                               placeholder="Nombre o DNI/RUC..." value="${state.reportsFilter.client}">
                    </div>
                </div>
                <div class="form-group mb-0">
                    <label class="block text-[10px] font-bold text-slate-400 uppercase mb-1">Comprobante</label>
                    <select class="form-control text-xs py-1.5 rounded-xl border-[#334155] bg-[#1F2937] text-[#F8FAFC] w-full" 
                            onchange="state.reporteVentasPage = 0; window.updateReportFilter('docType', this.value)">
                        <option value="Todos" ${state.reportsFilter.docType === 'Todos' ? 'selected':''}>Todos</option>
                        <option value="Boleta" ${state.reportsFilter.docType === 'Boleta' ? 'selected':''}>Boleta</option>
                        <option value="Factura" ${state.reportsFilter.docType === 'Factura' ? 'selected':''}>Factura</option>
                    </select>
                </div>
            </div>

            <div class="table-responsive overflow-x-auto rounded-xl border border-[#334155]">
                <table class="w-full text-left text-xs border-collapse">
                    <thead>
                        <tr class="bg-[#111827] border-b border-[#334155]">
                            <th class="p-3 font-semibold text-[#CBD5E1]">Fecha</th>
                            <th class="p-3 font-semibold text-[#CBD5E1]">Comprobante</th>
                            <th class="p-3 font-semibold text-[#CBD5E1]">Correlativo</th>
                            <th class="p-3 font-semibold text-[#CBD5E1]">Cliente</th>
                            <th class="p-3 font-semibold text-[#CBD5E1] text-right">Total</th>
                            <th class="p-3 font-semibold text-[#CBD5E1]">Estado</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-[#334155]">
                        ${ventasPaginadas.map(s => {
                            const cName = s.cliente?.nombre_RazonSocial || s.cliente?.nombreRazonSocial || s.idCliente?.nombreRazonSocial || 'Cliente Mostrador';
                            const estadoVenta = s.estado?.nombreEstado || s.idEstadoVenta?.nombreEstado || 'Activo';
                            const fecha = s.fecha_emision || s.fechaEmision || '';
                            const tipo = s.tipo_comprobante || s.tipoComprobante || '';
                            const serie = s.serie_correlativa || s.serieCorrelativa || '';
                            return `
                                <tr class="hover:bg-[#111827]/40 transition-colors cursor-pointer" onclick="verDetallesVenta(${s.idVenta})">
                                    <td class="p-3 text-[#F8FAFC]">${fecha.includes('T') ? new Date(fecha).toLocaleString('es-PE', {dateStyle: 'short', timeStyle: 'short'}) : fecha}</td>
                                    <td class="p-3 text-[#CBD5E1]">${tipo}</td>
                                    <td class="p-3 font-mono text-[#CBD5E1]">${serie}</td>
                                    <td class="p-3 text-[#CBD5E1]">${cName}</td>
                                    <td class="p-3 font-bold text-[#F8FAFC] text-right">${formatMoney(s.total)}</td>
                                    <td class="p-3">
                                        <span class="inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${estadoVenta === 'Anulado' ? 'bg-red-500/20 text-red-400 border border-red-500/30':'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'}">${estadoVenta}</span>
                                    </td>
                                </tr>
                            `;
                        }).join('') || '<tr><td colspan="6" class="p-4 text-center text-slate-500">No se encontraron ventas para este filtro.</td></tr>'}
                    </tbody>
                </table>
            </div>

            <!-- Controles de Paginación -->
            <div class="flex justify-between items-center pt-4 mt-2">
                <span class="text-xs text-[#CBD5E1]">Mostrando del ${startRecord} al ${endRecord} de ${pageData.totalElements} registros</span>
                <div class="flex gap-2">
                    <button onclick="window.cambiarPaginaReporteVentas(${pageData.number - 1})" class="px-3 py-1.5 rounded-lg border border-[#334155] text-xs text-[#F8FAFC] hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed" ${pageData.first ? 'disabled' : ''}>Anterior</button>
                    <button onclick="window.cambiarPaginaReporteVentas(${pageData.number + 1})" class="px-3 py-1.5 rounded-lg border border-[#334155] text-xs text-[#F8FAFC] hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed" ${pageData.last ? 'disabled' : ''}>Siguiente</button>
                </div>
            </div>
        `;
        
        window.cambiarPaginaReporteVentas = (newPage) => {
            if (newPage < 0) newPage = 0;
            state.reporteVentasPage = newPage;
            renderReports(c);
        };

        setTimeout(() => {
            const clientSearch = document.getElementById('ventas-cliente-search');
            if (clientSearch) {
                if (state.reportsFilter.client !== '') {
                    clientSearch.focus();
                    clientSearch.setSelectionRange(clientSearch.value.length, clientSearch.value.length);
                }
                clientSearch.addEventListener('input', e => {
                    clearTimeout(window.ventasSearchTimeout);
                    window.ventasSearchTimeout = setTimeout(() => {
                        state.reporteVentasPage = 0; 
                        window.updateReportFilter('client', e.target.value);
                    }, 450);
                });
            }
        }, 50);
    }

    // 2. COMPRAS
    else if (state.selectedReportId === 'compras') {
        state.reporteComprasPage = state.reporteComprasPage || 0;

        const reporteData = await api.getReportPurchases(state.reporteComprasPage, 10, state.reportsFilter.supplier || '', state.reportsFilter.dateStart || '', state.reportsFilter.dateEnd || '');

        const pageData = reporteData ? reporteData.pagina : { content: [], number: 0, totalPages: 1, totalElements: 0 };
        const comprasPaginadas = pageData.content || [];

        const startRecordCompras = pageData.totalElements === 0 ? 0 : (pageData.number * 10) + 1;
        const endRecordCompras = Math.min((pageData.number + 1) * 10, pageData.totalElements);

        const supplierOptions = entities.filter(e => {
            const tipoStr = String(e.idTipoEntidad?.nombre || e.nombreTipoEntidad || '').toUpperCase();
            return tipoStr === 'PROVEEDOR';
        }).map(e => `<option value="${e.idEntidad}" ${parseInt(state.reportsFilter.supplier) === e.idEntidad ? 'selected' : ''}>${e.nombre_RazonSocial || e.nombreRazonSocial}</option>`).join('');

        subHtml = `
            <div class="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
                <div class="exportable-kpi bg-[#111827] rounded-xl p-4 border border-[#334155]">
                    <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Total Comprado (Histórico)</span>
                    <h3 class="text-lg font-black text-emerald-400">${formatMoney(reporteData ? reporteData.totalGlobal : 0)}</h3>
                </div>
                <div class="exportable-kpi bg-[#111827] rounded-xl p-4 border border-[#334155]">
                    <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Cantidad Compras</span>
                    <h3 class="text-lg font-black text-blue-400">${reporteData ? reporteData.cantidadGlobal : 0}</h3>
                </div>
                <div class="exportable-kpi bg-[#111827] rounded-xl p-4 border border-[#334155] border-blue-500/30 bg-blue-500/5 col-span-2">
                    <span class="text-[10px] font-bold text-blue-400 uppercase tracking-wider block mb-1">Total Rango Filtrado</span>
                    <h3 class="text-lg font-black text-[#3B82F6]">${formatMoney(reporteData ? reporteData.totalRango : 0)}</h3>
                </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 p-4 rounded-xl bg-[#111827] border border-[#334155]">
                <div class="form-group mb-0">
                    <label class="block text-[10px] font-bold text-slate-400 uppercase mb-1">Fecha Inicio</label>
                    <input type="date" class="form-control text-xs py-1.5 rounded-xl border-[#334155] bg-[#1F2937] text-[#F8FAFC] w-full" value="${state.reportsFilter.dateStart}" onchange="state.reporteComprasPage = 0; window.updateReportFilter('dateStart', this.value)">
                </div>
                <div class="form-group mb-0">
                    <label class="block text-[10px] font-bold text-slate-400 uppercase mb-1">Fecha Fin</label>
                    <input type="date" class="form-control text-xs py-1.5 rounded-xl border-[#334155] bg-[#1F2937] text-[#F8FAFC] w-full" value="${state.reportsFilter.dateEnd}" onchange="state.reporteComprasPage = 0; window.updateReportFilter('dateEnd', this.value)">
                </div>
                <div class="form-group mb-0">
                    <label class="block text-[10px] font-bold text-slate-400 uppercase mb-1">Proveedor</label>
                    <select class="form-control text-xs py-1.5 rounded-xl border-[#334155] bg-[#1F2937] text-[#F8FAFC] w-full" onchange="state.reporteComprasPage = 0; window.updateReportFilter('supplier', this.value)">
                        <option value="">Todos los Proveedores</option>
                        ${supplierOptions}
                    </select>
                </div>
            </div>

            <div class="table-responsive overflow-x-auto rounded-xl border border-[#334155]">
                <table class="w-full text-left text-xs border-collapse">
                    <thead>
                        <tr class="bg-[#111827] border-b border-[#334155]">
                            <th class="p-3 font-semibold text-[#CBD5E1]">Fecha</th>
                            <th class="p-3 font-semibold text-[#CBD5E1]">N° Factura</th>
                            <th class="p-3 font-semibold text-[#CBD5E1]">Proveedor</th>
                            <th class="p-3 font-semibold text-[#CBD5E1] text-right">Total</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-[#334155]">
                        ${comprasPaginadas.map(p => {
                            const pName = p.proveedor?.nombre_RazonSocial || p.idProveedor?.nombreRazonSocial || 'Proveedor Desconocido';
                            return `
                                <tr class="hover:bg-[#111827]/40 transition-colors cursor-pointer" onclick="verDetallesCompra(${p.idCompra})">
                                    <td class="p-3 text-[#F8FAFC]">${p.fechaCompra ? new Date(p.fechaCompra).toLocaleDateString() : ''}</td>
                                    <td class="p-3 font-mono text-[#CBD5E1]">${p.serieCorrelativa}</td>
                                    <td class="p-3 text-[#CBD5E1]">${pName}</td>
                                    <td class="p-3 font-bold text-[#F8FAFC] text-right">${formatMoney(p.montoTotal)}</td>
                                </tr>
                            `;
                        }).join('') || '<tr><td colspan="4" class="p-4 text-center text-slate-500">No se encontraron compras para este filtro.</td></tr>'}
                    </tbody>
                </table>
            </div>
            
            <div class="flex justify-between items-center pt-4 mt-2">
                <span class="text-xs text-[#CBD5E1]">Mostrando del ${startRecordCompras} al ${endRecordCompras} de ${pageData.totalElements} registros</span>
                <div class="flex gap-2">
                    <button onclick="window.cambiarPaginaReporteCompras(${pageData.number - 1})" class="px-3 py-1.5 rounded-lg border border-[#334155] text-xs text-[#F8FAFC] hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed" ${pageData.first ? 'disabled' : ''}>Anterior</button>
                    <button onclick="window.cambiarPaginaReporteCompras(${pageData.number + 1})" class="px-3 py-1.5 rounded-lg border border-[#334155] text-xs text-[#F8FAFC] hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed" ${pageData.last ? 'disabled' : ''}>Siguiente</button>
                </div>
            </div>
        `;

        window.cambiarPaginaReporteCompras = (newPage) => {
            if (newPage < 0) newPage = 0;
            state.reporteComprasPage = newPage;
            renderReports(c);
        };
    }

    // 3. CLIENTES
    else if (state.selectedReportId === 'clientes') {
        state.reporteClientesPage = state.reporteClientesPage || 0;

        const clientList = entities.filter(e => {
            const tipoStr = String(e.idTipoEntidad?.nombre || e.nombreTipoEntidad || '').toUpperCase();
            return tipoStr === 'CLIENTE';
        });
        const query = state.reportSearchQuery.toLowerCase().trim();
        const filteredClients = clientList.filter(cl => {
            return (cl.numeroDocumento || '').toLowerCase().includes(query) ||
                   (cl.nombre_RazonSocial || '').toLowerCase().includes(query) ||
                   (cl.telefono && cl.telefono.toLowerCase().includes(query)) ||
                   (cl.email && cl.email.toLowerCase().includes(query));
        });

        const pageSize = 10;
        const totalPages = Math.ceil(filteredClients.length / pageSize);
        const startIndex = state.reporteClientesPage * pageSize;
        const clientesPaginados = filteredClients.slice(startIndex, startIndex + pageSize);

        subHtml = `
            <div class="mb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <span class="text-xs text-[#CBD5E1]">Fichas y consultas de compras de clientes registrados.</span>
                <div class="relative w-full sm:max-w-xs shrink-0">
                    <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <i class="bi bi-search text-slate-400"></i>
                    </div>
                    <input type="text" id="client-table-search" value="${state.reportSearchQuery}"
                           class="w-full pl-10 pr-4 py-2 rounded-xl border-[#334155] bg-[#1F2937] text-[#F8FAFC] focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none text-xs" 
                           placeholder="Buscar por DNI/RUC/Nombre...">
                </div>
            </div>

            <div class="table-responsive overflow-x-auto border border-[#334155] rounded-xl">
                <table class="w-full text-left text-xs border-collapse">
                    <thead>
                        <tr class="bg-[#111827] border-b border-[#334155]">
                            <th class="p-3 font-semibold text-[#CBD5E1]">DNI/RUC</th>
                            <th class="p-3 font-semibold text-[#CBD5E1]">Nombre / Razón Social</th>
                            <th class="p-3 font-semibold text-[#CBD5E1]">Teléfono</th>
                            <th class="p-3 font-semibold text-[#CBD5E1]">Correo</th>
                            <th class="p-3 font-semibold text-[#CBD5E1]">Estado</th>
                            <th class="p-3 font-semibold text-[#CBD5E1] text-right">Acciones</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-[#334155]">
                        ${clientesPaginados.map(cl => `
                            <tr onclick="window.openClientDetailModal(${cl.idEntidad})" class="cursor-pointer hover:bg-[#334155]/20 transition-colors">
                                <td class="p-3 font-mono text-[#F8FAFC]">${cl.numeroDocumento}</td>
                                <td class="p-3 font-bold text-[#F8FAFC]">${cl.nombre_RazonSocial || cl.nombreRazonSocial}</td>
                                <td class="p-3 text-[#CBD5E1]">${cl.telefono || '-'}</td>
                                <td class="p-3 text-[#CBD5E1]">${cl.email || '-'}</td>
                                <td class="p-3">
                                    <span class="inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${cl.nombreEstado === 'Activo' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30':'bg-slate-500/20 text-slate-400 border border-slate-500/30'}">${cl.nombreEstado}</span>
                                </td>
                                <td class="p-3 text-right">
                                    <button class="bg-blue-600/10 text-blue-400 hover:bg-blue-600 hover:text-white px-2.5 py-1 rounded-lg border border-blue-600/20 font-bold transition-all text-[11px]" onclick="event.stopPropagation(); window.openClientDetailModal(${cl.idEntidad})">
                                        <i class="bi bi-folder2-open"></i> Ficha
                                    </button>
                                </td>
                            </tr>
                        `).join('') || '<tr><td colspan="6" class="p-4 text-center text-slate-500">No se encontraron clientes.</td></tr>'}
                    </tbody>
                </table>
            </div>

            <!-- Controles de Paginación -->
            <div class="flex justify-between items-center pt-4 mt-2">
                <span class="text-xs text-[#CBD5E1]">Mostrando del ${filteredClients.length === 0 ? 0 : startIndex + 1} al ${Math.min(startIndex + pageSize, filteredClients.length)} de ${filteredClients.length} registros</span>
                <div class="flex gap-2">
                    <button onclick="window.cambiarPaginaReporteClientes(${state.reporteClientesPage - 1})" class="px-3 py-1.5 rounded-lg border border-[#334155] text-xs text-[#F8FAFC] hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed" ${state.reporteClientesPage === 0 ? 'disabled' : ''}>Anterior</button>
                    <button onclick="window.cambiarPaginaReporteClientes(${state.reporteClientesPage + 1})" class="px-3 py-1.5 rounded-lg border border-[#334155] text-xs text-[#F8FAFC] hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed" ${state.reporteClientesPage >= totalPages - 1 ? 'disabled' : ''}>Siguiente</button>
                </div>
            </div>
        `;

        window.cambiarPaginaReporteClientes = (newPage) => {
            if (newPage < 0) return;
            state.reporteClientesPage = newPage;
            renderReports(c);
        };

        setTimeout(() => {
            const tableSearch = document.getElementById('client-table-search');
            if (tableSearch) {
                tableSearch.focus();
                tableSearch.setSelectionRange(tableSearch.value.length, tableSearch.value.length);
                tableSearch.addEventListener('input', e => {
                    state.reportSearchQuery = e.target.value;
                    state.reporteClientesPage = 0;
                    window.renderReports(c);
                });
            }
        }, 50);
    }

    // 4. STOCK (CON PAGINACIÓN LOCAL)
    else if (state.selectedReportId === 'stock') {
        state.reporteStockPage = state.reporteStockPage || 0;

        const totalItems = products.length;
        const totalPhysicalStock = products.reduce((sum, p) => sum + p.stock, 0);
        const criticalItemsCount = products.filter(p => p.stock <= p.stock_minimo).length;
        const totalValuation = products.reduce((sum, p) => sum + (p.stock * p.precio_venta), 0);

        const filteredProducts = products.filter(p => {
            const catName = p.categoria?.nombreCategoria || 'General';
            if (state.reportsFilter.category && state.reportsFilter.category !== 'Todos' && catName !== state.reportsFilter.category) return false;
            if (state.reportsFilter.product && !(p.nombre_descripcion.toLowerCase().includes(state.reportsFilter.product.toLowerCase()) || (p.codigo_unico||'').toLowerCase().includes(state.reportsFilter.product.toLowerCase()))) return false;
            if (state.reportsFilter.stockBajo && p.stock > p.stock_minimo) return false;
            return true;
        });

        // Aplicamos la paginación local a los productos filtrados
        const pageSize = 10;
        const totalPages = Math.ceil(filteredProducts.length / pageSize);
        const startIndex = state.reporteStockPage * pageSize;
        const stockPaginados = filteredProducts.slice(startIndex, startIndex + pageSize);

        const categoryOptions = [...new Set(products.map(p => p.categoria?.nombreCategoria).filter(Boolean))]
            .map(cat => `<option value="${cat}" ${state.reportsFilter.category === cat ? 'selected' : ''}>${cat}</option>`).join('');

        subHtml = `
            <div class="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
                <div class="exportable-kpi bg-[#111827] rounded-xl p-4 border border-[#334155]">
                    <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Productos Registrados</span>
                    <h3 class="text-lg font-black text-blue-400">${totalItems} items</h3>
                </div>
                <div class="exportable-kpi bg-[#111827] rounded-xl p-4 border border-[#334155]">
                    <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Stock Físico Total</span>
                    <h3 class="text-lg font-black text-[#F8FAFC]">${totalPhysicalStock} unidades</h3>
                </div>
                <div class="exportable-kpi bg-[#111827] rounded-xl p-4 border border-[#334155] ${criticalItemsCount > 0 ? 'border-red-500/30 bg-red-500/5' : ''}">
                    <span class="text-[10px] font-bold ${criticalItemsCount > 0 ? 'text-red-400':'text-slate-400'} uppercase tracking-wider block mb-1">Productos Críticos</span>
                    <h3 class="text-lg font-black ${criticalItemsCount > 0 ? 'text-red-500':'text-[#F8FAFC]'}">${criticalItemsCount} alertas</h3>
                </div>
                <div class="exportable-kpi bg-[#111827] rounded-xl p-4 border border-[#334155]">
                    <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Valorización Almacén</span>
                    <h3 class="text-lg font-black text-emerald-400">${formatMoney(totalValuation)}</h3>
                </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 p-4 rounded-xl bg-[#111827] border border-[#334155] items-center">
                <div class="form-group mb-0">
                    <label class="block text-[10px] font-bold text-slate-400 uppercase mb-1">Categoría</label>
                    <select class="form-control text-xs py-1.5 rounded-xl border-[#334155] bg-[#1F2937] text-[#F8FAFC] w-full" onchange="state.reporteStockPage = 0; window.updateReportFilter('category', this.value)">
                        <option value="Todos" ${state.reportsFilter.category === 'Todos' ? 'selected':''}>Todas las Categorías</option>
                        ${categoryOptions}
                    </select>
                </div>
                <div class="form-group mb-0">
                    <label class="block text-[10px] font-bold text-slate-400 uppercase mb-1">Buscar Producto</label>
                    <input type="text" class="form-control text-xs py-1.5 rounded-xl border-[#334155] bg-[#1F2937] text-[#F8FAFC] w-full" placeholder="Código o nombre..." value="${state.reportsFilter.product}" oninput="state.reporteStockPage = 0; window.updateReportFilter('product', this.value)">
                </div>
                <div class="flex items-center gap-2 mt-4 sm:mt-0">
                    <input type="checkbox" id="chk-stock-bajo" class="rounded border-[#334155] bg-[#1F2937] text-blue-600 focus:ring-0 w-4 h-4 cursor-pointer" ${state.reportsFilter.stockBajo ? 'checked' : ''} onchange="state.reporteStockPage = 0; window.updateReportFilter('stockBajo', this.checked)">
                    <label for="chk-stock-bajo" class="text-xs font-semibold text-slate-300 cursor-pointer select-none">Solo Stock Bajo/Crítico</label>
                </div>
            </div>

            <div class="table-responsive overflow-x-auto border border-[#334155] rounded-xl">
                <table class="w-full text-left text-xs border-collapse">
                    <thead>
                        <tr class="bg-[#111827] border-b border-[#334155]">
                            <th class="p-3 font-semibold text-[#CBD5E1]">Código</th>
                            <th class="p-3 font-semibold text-[#CBD5E1]">Producto</th>
                            <th class="p-3 font-semibold text-[#CBD5E1]">Categoría</th>
                            <th class="p-3 font-semibold text-[#CBD5E1] text-right">Stock Actual</th>
                            <th class="p-3 font-semibold text-[#CBD5E1] text-right">Stock Mínimo</th>
                            <th class="p-3 font-semibold text-[#CBD5E1] text-center">Estado</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-[#334155]">
                        ${stockPaginados.map(p => {
                            let statusText = 'Normal';
                            let badgeClass = 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30';
                            if (p.stock == null || p.stock === 0) {
                                statusText = 'Crítico';
                                badgeClass = 'bg-red-500/20 text-red-400 border border-red-500/30';
                            } else if (p.stock <= p.stock_minimo) {
                                statusText = 'Bajo';
                                badgeClass = 'bg-amber-500/20 text-amber-400 border border-amber-500/30';
                            }
                            return `
                                <tr>
                                    <td class="p-3 font-mono text-[#F8FAFC]">${p.codigo_unico || p.codigo_barras || p.id_producto}</td>
                                    <td class="p-3 font-bold text-[#F8FAFC]">${p.nombre_descripcion}</td>
                                    <td class="p-3 text-[#CBD5E1]">${p.categoria?.nombreCategoria || '-'}</td>
                                    <td class="p-3 font-bold text-right ${p.stock <= p.stock_minimo ? 'text-red-400':'text-[#F8FAFC]'}">${p.stock} ${p.unidad?.nombre || ''}</td>
                                    <td class="p-3 text-[#CBD5E1] text-right">${p.stock_minimo} ${p.unidad?.nombre || ''}</td>
                                    <td class="p-3 text-center">
                                        <span class="inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold ${badgeClass}">${statusText}</span>
                                    </td>
                                </tr>
                            `;
                        }).join('') || '<tr><td colspan="6" class="p-4 text-center text-slate-500">No se encontraron productos.</td></tr>'}
                    </tbody>
                </table>
            </div>

            <!-- Controles de Paginación -->
            <div class="flex justify-between items-center pt-4 mt-2">
                <span class="text-xs text-[#CBD5E1]">Mostrando del ${filteredProducts.length === 0 ? 0 : startIndex + 1} al ${Math.min(startIndex + pageSize, filteredProducts.length)} de ${filteredProducts.length} registros</span>
                <div class="flex gap-2">
                    <button onclick="window.cambiarPaginaReporteStock(${state.reporteStockPage - 1})" class="px-3 py-1.5 rounded-lg border border-[#334155] text-xs text-[#F8FAFC] hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed" ${state.reporteStockPage === 0 ? 'disabled' : ''}>Anterior</button>
                    <button onclick="window.cambiarPaginaReporteStock(${state.reporteStockPage + 1})" class="px-3 py-1.5 rounded-lg border border-[#334155] text-xs text-[#F8FAFC] hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed" ${state.reporteStockPage >= totalPages - 1 ? 'disabled' : ''}>Siguiente</button>
                </div>
            </div>
        `;

        window.cambiarPaginaReporteStock = (newPage) => {
            if (newPage < 0) return;
            state.reporteStockPage = newPage;
            renderReports(c);
        };
    }

    const report = REPORTS_METADATA.find(r => r.id === state.selectedReportId);
    c.innerHTML = `
        <div class="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" data-aos="fade-down">
            <div class="flex items-center gap-3">
                <button onclick="window.backToReports()" class="flex items-center justify-center p-2 rounded-xl bg-[#1E293B] text-[#CBD5E1] border border-[#334155] hover:bg-[#334155] hover:text-[#F8FAFC] transition-all">
                    <i class="bi bi-arrow-left text-xl"></i>
                </button>
                <div>
                    <h2 class="text-2xl font-bold text-[#F8FAFC] tracking-tight">${report.title}</h2>
                    <p class="text-sm text-[#CBD5E1] mt-1">${report.desc}</p>
                </div>
            </div>
            <div class="flex gap-2">
                <button class="bg-[#1E293B] border border-[#334155] text-[#CBD5E1] hover:bg-[#334155] px-4 py-2 rounded-xl font-semibold transition-all flex items-center justify-center gap-2 shadow-sm" onclick="window.exportReport('excel')">
                    <i class="bi bi-file-earmark-spreadsheet text-emerald-500"></i> Excel
                </button>
                <button class="bg-[#1E293B] border border-[#334155] text-[#CBD5E1] hover:bg-[#334155] px-4 py-2 rounded-xl font-semibold transition-all flex items-center justify-center gap-2 shadow-sm" onclick="window.exportReport('pdf')">
                    <i class="bi bi-file-pdf text-red-500"></i> PDF / Imprimir
                </button>
            </div>
        </div>

        <div class="bg-[#1E293B] rounded-2xl shadow-sm border border-[#334155] p-6" data-aos="fade-up">
            ${subHtml}
        </div>
    `;
}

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
                body { font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; background: #ffffff; margin: 0; padding: 30px; }
                .doc-container { max-width: 700px; margin: 0 auto; }
                .doc-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 4px solid var(--accent, #2563eb); padding-bottom: 16px; margin-bottom: 24px; }
                .doc-brand { font-size: 22px; font-weight: 900; color: var(--accent, #1d4ed8); margin: 0; line-height: 1.1; }
                .doc-sub { font-size: 11px; color: #64748b; margin: 3px 0 0 0; }
                .doc-badge { text-align: right; border: 2px solid #1e293b; border-radius: 8px; padding: 8px 16px; }
                .doc-badge p:first-child { font-size: 11px; font-weight: 700; text-transform: uppercase; color: #475569; margin: 0; }
                .doc-badge p:last-child { font-size: 16px; font-weight: 900; font-family: monospace; color: #0f172a; margin: 2px 0 0 0; }
                .doc-meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; font-size: 13px; }
                .doc-meta-grid .label { font-size: 10px; text-transform: uppercase; font-weight: 700; color: #94a3b8; margin: 0 0 2px 0; }
                .doc-meta-grid .value { font-weight: 600; color: #1e293b; margin: 0; }
                .doc-meta-grid .small { font-size: 11px; color: #64748b; margin: 2px 0 0 0; }
                .doc-meta-grid .right { text-align: right; }
                table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 16px; }
                thead th { background-color: #f1f5f9; color: #475569; padding: 8px; text-transform: uppercase; font-size: 10px; font-weight: 700; text-align: left; border-bottom: 2px solid #cbd5e1; }
                tbody td { padding: 8px; border-bottom: 1px solid #e2e8f0; color: #334155; }
                .txt-right { text-align: right; }
                .txt-center { text-align: center; }
                .txt-idx { color: #94a3b8; font-size: 11px; }
                .lote-tag { display: block; font-size: 9px; color: #94a3b8; font-family: monospace; }
                .doc-totales { display: flex; justify-content: flex-end; margin-top: 8px; }
                .doc-totales-box { width: 220px; font-size: 13px; }
                .doc-totales-row { display: flex; justify-content: space-between; color: #64748b; padding: 2px 0; }
                .doc-totales-final { display: flex; justify-content: space-between; font-weight: 900; font-size: 17px; color: #0f172a; border-top: 2px solid #1e293b; padding-top: 6px; margin-top: 6px; }
                .doc-footer { text-align: center; font-size: 10px; color: #94a3b8; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 10px; }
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
// MODAL DE FICHA DINÁMICA (CLIENTES Y PROVEEDORES)
// ==========================================
window.openClientHistoryModal = async (clientId, clientName) => {
    window.openClientDetailModal(clientId);
};

window.openClientDetailModal = async (clientId) => {
    let client = state.caches.entities?.find(x => x.idEntidad === clientId);
    if (!client) {
        client = await api.getEntityById(clientId);
        if (!client) return Swal.fire({ icon: 'error', title: 'Error', text: 'No se encontró la información.' });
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
            totalComprado = clientSales.filter(s => s.idEstadoVenta?.nombreEstado !== 'Anulado' && s.idEstadoVenta?.nombre !== 'Anulado' && s.idEstadoVenta?.idEstado !== 7)
                .reduce((sum, s) => sum + (s.total || 0), 0);
        } catch (err) { console.error("Error cargando ventas del cliente:", err); }
    }

    if (isProveedor) {
        try {
            const resCompras = await api.getSupplierPurchases(clientId);
            associatedPurchases = Array.isArray(resCompras) ? resCompras : (resCompras.content || []);
            totalVendidoAProveedor = associatedPurchases.reduce((sum, p) => sum + (parseFloat(p.montoTotal || p.monto_total || p.total || 0) || 0), 0);
        } catch (err) {
            console.error("Error crítico cargando compras:", err);
            associatedPurchases = []; totalVendidoAProveedor = 0;
        }
    }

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
                        return `
                        <tr class="hover:bg-amber-50/50 transition-colors cursor-pointer" onclick="verDetallesCompra(${p.idCompra})">
                            <td class="p-2.5 text-slate-600">${fechaFmt}</td>
                            <td class="p-2.5 text-slate-700 font-mono">${p.serieCorrelativa || p.serie_correlativa || '-'}</td>
                            <td class="p-2.5 font-bold text-slate-900 text-right">${formatMoney(p.montoTotal || p.monto_total || p.total || 0)}</td>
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

window.verDetallesVenta = async (idVenta) => {
    const venta = (window.currentClientSalesList || []).find(s => s.idVenta === idVenta) || {};
    const client = window.currentClientInfo || {};

    Swal.fire({ title: 'Generando comprobante...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); }});

    let detalles = [];
    try { detalles = await api.getSaleDetails(idVenta); } catch (e) { detalles = []; }

    const EMPRESA = { razonSocial: 'DELGADO E.I.R.L.', ruc: '20601234567', direccion: 'Av. Industrial 123, Trujillo - Perú' };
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
        return `<tr class="border-b border-slate-200"><td class="py-2 px-2 text-slate-400 text-xs">${idx + 1}</td><td class="py-2 px-2 text-slate-800">${prodName}</td><td class="py-2 px-2 text-slate-600 text-center">${d.cantidad || 0}</td><td class="py-2 px-2 text-slate-600 text-right">${formatMoney(d.precioUnitario)}</td><td class="py-2 px-2 text-slate-900 font-semibold text-right">${formatMoney(subtotal)}</td></tr>`;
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
                <thead><tr class="bg-slate-100 border-b-2 border-slate-300"><th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase">#</th><th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase">Descripción</th><th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase text-center">Cant.</th><th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase text-right">P. Unit.</th><th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase text-right">Importe</th></tr></thead>
                <tbody>${filasHtml}</tbody>
            </table>
            <div class="flex justify-end">
                <div class="w-56 space-y-1 text-sm">
                    <div class="flex justify-between text-slate-500"><span>Op. Gravada</span><span>${formatMoney(opGravada)}</span></div>
                    <div class="flex justify-between text-slate-500"><span>IGV (18%)</span><span>${formatMoney(igv)}</span></div>
                    <div class="flex justify-between font-black text-lg text-slate-900 border-t-2 border-slate-800 pt-1 mt-1"><span>TOTAL</span><span>${formatMoney(totalGeneral)}</span></div>
                </div>
            </div>
            <p class="text-center text-[10px] text-slate-400 mt-6 border-t border-slate-100 pt-3">Representación auxiliar del comprobante de venta. Documento generado por sistema.</p>
        </div>
    `;

    Swal.fire({
        html: htmlDocumento, width: '650px', showCloseButton: true, confirmButtonText: '<i class="bi bi-printer"></i> Imprimir', confirmButtonColor: '#2563EB', showCancelButton: true, cancelButtonText: 'Cerrar', customClass: { popup: 'rounded-2xl' },
        preConfirm: () => {
            const contenidoPrint = `
                <div class="doc-header" style="--accent:#2563eb">
                    <div><p class="doc-brand">${EMPRESA.razonSocial}</p><p class="doc-sub">RUC: ${EMPRESA.ruc}</p><p class="doc-sub">${EMPRESA.direccion}</p></div>
                    <div class="doc-badge"><p>${tipoComprobante}</p><p>${serie}</p></div>
                </div>
                <div class="doc-meta-grid">
                    <div><p class="label">Cliente</p><p class="value">${clienteNombre}</p><p class="small">${clienteDoc}</p></div>
                    <div class="right"><p class="label">Fecha de Emisión</p><p class="value">${fecha}</p></div>
                </div>
                <table>
                    <thead><tr><th>#</th><th>Descripción</th><th class="txt-center">Cant.</th><th class="txt-right">P. Unit.</th><th class="txt-right">Importe</th></tr></thead>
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
            return false;
        }
    });
};

window.verDetallesCompra = async (idCompra) => {
    Swal.fire({ title: 'Generando comprobante...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); }});

    let compra;
    try { compra = await api.getPurchaseById(idCompra); } catch (e) { compra = null; }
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
                <td class="py-2 px-2 text-slate-800">${objProd.nombreDescripcion ?? objProd.nombre_descripcion ?? 'Producto'} ${loteNum ? `<span class="block text-[10px] text-slate-400 font-mono">Lote: ${loteNum}</span>` : ''}</td>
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
                <thead><tr class="bg-slate-100 border-b-2 border-slate-300"><th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase">#</th><th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase">Descripción</th><th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase text-center">Cant.</th><th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase text-right">Costo U.</th><th class="py-2 px-2 text-[10px] font-bold text-slate-500 uppercase text-right">Importe</th></tr></thead>
                <tbody>${filasHtml}</tbody>
            </table>
            <div class="flex justify-end">
                <div class="w-56 space-y-1 text-sm">
                    <div class="flex justify-between text-slate-500"><span>Op. Gravada</span><span>${formatMoney(opGravada)}</span></div>
                    <div class="flex justify-between text-slate-500"><span>IGV (18%)</span><span>${formatMoney(igv)}</span></div>
                    <div class="flex justify-between font-black text-lg text-slate-900 border-t-2 border-slate-800 pt-1 mt-1"><span>TOTAL</span><span>${formatMoney(totalGeneral)}</span></div>
                </div>
            </div>
            <p class="text-center text-[10px] text-slate-400 mt-6 border-t border-slate-100 pt-3">Documento interno de control de compras. No constituye comprobante tributario emitido por el proveedor.</p>
        </div>
    `;

    Swal.fire({
        html: htmlDocumento, width: '650px', showCloseButton: true, confirmButtonText: '<i class="bi bi-printer"></i> Imprimir', confirmButtonColor: '#D97706', showCancelButton: true, cancelButtonText: 'Cerrar', customClass: { popup: 'rounded-2xl' },
        preConfirm: () => {
            const contenidoPrint = `
                <div class="doc-header" style="--accent:#d97706">
                    <div><p class="doc-brand" style="color:#b45309">COMPROBANTE DE COMPRA</p><p class="doc-sub">Ingreso de mercadería al almacén</p></div>
                    <div class="doc-badge"><p>${tipoComprobante}</p><p>${serie}</p></div>
                </div>
                <div class="doc-meta-grid">
                    <div><p class="label">Proveedor</p><p class="value">${proveedorNombre}</p><p class="small">${proveedorDoc}</p></div>
                    <div class="right"><p class="label">Fecha de Compra</p><p class="value">${fecha}</p></div>
                </div>
                <table>
                    <thead><tr><th>#</th><th>Descripción</th><th class="txt-center">Cant.</th><th class="txt-right">Costo U.</th><th class="txt-right">Importe</th></tr></thead>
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

window.renderReports = renderReports;