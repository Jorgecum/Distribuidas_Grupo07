async function renderDashboard(c) {
    // 1. LLAMADA ULTRA RÁPIDA AL NUEVO ENDPOINT DE RESUMEN (Base de Datos)
    const resumen = await api.getDashboardResumen ? await api.getDashboardResumen() : null;
    
    const dailyTotal = resumen ? (resumen.ventasHoy || 0) : 0;
    const monthlyTotal = resumen ? (resumen.ventasMes || 0) : 0;
    const monthlyPurchasesTotal = resumen ? (resumen.comprasMes || 0) : 0;
    const estimatedUtility = resumen ? (resumen.utilidadNeta || 0) : 0;
    const clientsCount = resumen ? (resumen.totalClientes || 0) : 0;
    const productsCount = resumen ? (resumen.totalProductos || 0) : 0;
    const totalInventoryUnits = resumen ? (resumen.inventarioUnidades || 0) : 0;
    const totalInventoryValue = resumen ? (resumen.inventarioValor || 0) : 0;
    const criticalStockCount = resumen ? (resumen.alertasStockCritico || 0) : 0;

    // 2. Datos secundarios necesarios para gráficos y listados detallados
    const salesRaw = await api.getSales(0, 100); 
    const sales = Array.isArray(salesRaw) ? salesRaw : (salesRaw?.content || []);

    const purchasesRaw = await api.getPurchases(0, 100);
    const purchases = Array.isArray(purchasesRaw) ? purchasesRaw : (purchasesRaw?.content || []);

    const productsRaw = await api.getProducts();
    const products = Array.isArray(productsRaw) ? productsRaw : (productsRaw?.content || []);

    const installmentsRaw = await api.getInstallments ? await api.getInstallments() : [];
    const installments = Array.isArray(installmentsRaw) ? installmentsRaw : (installmentsRaw?.content || []);

    const paymentsRaw = await api.getPayments ? await api.getPayments() : [];    
    const payments = Array.isArray(paymentsRaw) ? paymentsRaw : (paymentsRaw?.content || []);

    const recentActivity = await api.getDashboardActivity ? await api.getDashboardActivity() : [];

    // 3. Fechas y filtros locales
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    // Ventas de hoy (para cálculos locales de pagos y gráficos)
    const dailySales = sales.filter(s => {
        const fecha = s.fechaEmision || '';
        const estadoVenta = s.estado?.nombre || s.idEstadoVenta?.nombre || '';
        return fecha.startsWith(todayStr) && estadoVenta.toLowerCase() !== 'anulado';
    });

    // 4. Cálculo de cuotas y créditos
    const pendingInstallments = installments.filter(i => {
        const estado = i.estado?.nombreEstado || i.idEstadoCuota?.nombre || '';
        return estado !== 'Cancelada' && estado !== 'Pagado' && i.fechaVencimiento >= todayStr;
    });
    const pendingAmount = pendingInstallments.reduce((sum, i) => sum + (i.montoPendiente || 0), 0);

    const overdueInstallments = installments.filter(i => {
        const estado = i.estado?.nombreEstado || i.idEstadoCuota?.nombre || '';
        return estado !== 'Cancelada' && estado !== 'Pagado' && i.fechaVencimiento < todayStr;
    });
    const overdueAmount = overdueInstallments.reduce((sum, i) => sum + ((i.monto || 0) - (i.montoPagado || 0)), 0);

    const totalToCollect = installments.filter(i => {
        const estado = i.estado?.nombreEstado || i.idEstadoCuota?.nombre || '';
        return estado !== 'Cancelada' && estado !== 'Pagado';
    }).reduce((sum, i) => sum + ((i.monto || 0) - (i.montoPagado || 0)), 0);

    // 5. Cobros de hoy (flujo de caja de las ventas)
    let todayPaymentsCount = 0;
    let todayPaymentsSum = 0;
    dailySales.forEach(s => {
        const listaPagos = s.pagos || s.pagosList || [];
        if (listaPagos.length > 0) {
            listaPagos.forEach(p => {
                todayPaymentsSum += (p.montoTotal || 0);
                todayPaymentsCount++;
            });
        }
    });

    // 6. Stock crítico (filtramos localmente para listar los nombres)
    const criticalStockProducts = products.filter(p => (p.stock || 0) <= (p.stockMinimo || 0));

    // 7. Distribución por método de pago (gráfico de dona)
    const paymentSums = { 'Efectivo': 0, 'Transferencia': 0, 'Tarjeta': 0, 'YapePlin': 0, 'Crédito': 0 };
    
    payments.forEach(p => {
        const metodo = p.metodo?.nombre || p.idMetodoPago?.nombre || 'EFECTIVO';
        const mUpper = metodo.toUpperCase();
        
        if (mUpper.includes('TRANSF')) {
            paymentSums['Transferencia'] += (p.montoTotal || 0);
        } else if (mUpper.includes('TARJETA')) {
            paymentSums['Tarjeta'] += (p.montoTotal || 0);
        } else if (mUpper.includes('YAPE') || mUpper.includes('PLIN')) {
            paymentSums['YapePlin'] += (p.montoTotal || 0);
        } else {
            paymentSums['Efectivo'] += (p.montoTotal || 0);
        }
    });

    paymentSums['Crédito'] = totalToCollect || 0;
    const totalPaymentsReceived = Object.values(paymentSums).reduce((a, b) => a + b, 0);

    // 8. Tendencia semanal de ventas y compras
    const salesWeeklyData = [];
    const purchasesWeeklyData = [];
    const weekdayLabels = [];
    const weekdays = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dStr = d.toLocaleDateString('en-CA'); 
        weekdayLabels.push(weekdays[d.getDay()]);

        const daySales = sales.filter(s => {
            const fecha = s.fechaEmision || '';
            const estadoVenta = s.estado?.nombre || s.idEstadoVenta?.nombre || '';
            return fecha.startsWith(dStr) && estadoVenta.toLowerCase() !== 'anulado';
        });
        salesWeeklyData.push(daySales.reduce((sum, s) => sum + (s.total || 0), 0));

        const dayPurchases = purchases.filter(p => p.fechaCompra && p.fechaCompra.startsWith(dStr));
        purchasesWeeklyData.push(dayPurchases.reduce((sum, p) => sum + (p.montoTotal || 0), 0));
    }

    // 10. Renderizar el diseño HTML
    c.innerHTML = `
        <div class="mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4" data-aos="fade-down">
            <div>
                <h2 class="text-2xl font-black text-[#F8FAFC] tracking-tight flex items-center gap-2">
                    <i class="bi bi-speedometer2 text-blue-500"></i> Centro de Control
                </h2>
                <p class="text-xs text-[#CBD5E1] mt-1 font-medium flex flex-wrap items-center gap-1.5">
                    <span>Panel general de monitorización</span>
                    <span class="text-[#3B82F6] font-bold">•</span>
                    <span id="dashboard-clock-display" class="font-mono text-blue-400 font-bold">Cargando fecha...</span>
                </p>
            </div>
            <div class="flex flex-wrap gap-2">
                <div onclick="window.editExchangeRate()" class="flex items-center gap-3 px-4 py-2 bg-[#172033] border border-[#1E293B] rounded-xl cursor-pointer hover:border-blue-500 hover:bg-[#1E293B] transition-all group">
                    <div class="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center text-sm font-bold">$</div>
                    <div>
                        <span class="block text-[10px] font-bold text-[#CBD5E1] uppercase tracking-wide">USD Referencial</span>
                        <span class="text-xs font-black text-[#F8FAFC] group-hover:text-blue-400 transition-colors">USD = S/ ${state.exchangeRate.toFixed(2)}</span>
                    </div>
                    <i class="bi bi-pencil-square text-xs text-slate-400 ml-1 group-hover:text-blue-500 transition-colors"></i>
                </div>
            </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-6" data-aos="fade-up">
            <div class="bg-[#172033] rounded-2xl p-4 border border-[#1E293B] hover:shadow-md transition-shadow relative overflow-hidden group">
                <div class="absolute -right-4 -top-4 w-16 h-16 bg-blue-500/5 rounded-full group-hover:scale-110 transition-transform duration-500"></div>
                <div class="relative flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center text-lg shrink-0 shadow-inner"><i class="bi bi-calendar-event"></i></div>
                    <div>
                        <p class="text-[10px] font-bold text-[#CBD5E1] uppercase tracking-wider mb-0.5">Ventas Hoy</p>
                        <h3 class="text-base font-black text-[#F8FAFC]">${window.formatMoney(dailyTotal)}</h3>
                        <span class="text-[9px] text-emerald-400 font-bold"><i class="bi bi-arrow-up-short"></i> Activo</span>
                    </div>
                </div>
            </div>
            <div class="bg-[#172033] rounded-2xl p-4 border border-[#1E293B] hover:shadow-md transition-shadow relative overflow-hidden group">
                <div class="absolute -right-4 -top-4 w-16 h-16 bg-emerald-500/5 rounded-full group-hover:scale-110 transition-transform duration-500"></div>
                <div class="relative flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center text-lg shrink-0 shadow-inner"><i class="bi bi-cash-stack"></i></div>
                    <div>
                        <p class="text-[10px] font-bold text-[#CBD5E1] uppercase tracking-wider mb-0.5">Ventas del Mes</p>
                        <h3 class="text-base font-black text-[#F8FAFC]">${window.formatMoney(monthlyTotal)}</h3>
                        <span class="text-[9px] text-slate-400 font-medium">Facturado</span>
                    </div>
                </div>
            </div>
            <div class="bg-[#172033] rounded-2xl p-4 border border-[#1E293B] hover:shadow-md transition-shadow relative overflow-hidden group">
                <div class="absolute -right-4 -top-4 w-16 h-16 bg-red-500/5 rounded-full group-hover:scale-110 transition-transform duration-500"></div>
                <div class="relative flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-red-500/10 text-red-400 flex items-center justify-center text-lg shrink-0 shadow-inner"><i class="bi bi-cart-dash"></i></div>
                    <div>
                        <p class="text-[10px] font-bold text-[#CBD5E1] uppercase tracking-wider mb-0.5">Compras Mes</p>
                        <h3 class="text-base font-black text-[#F8FAFC]">${window.formatMoney(monthlyPurchasesTotal)}</h3>
                        <span class="text-[9px] text-red-400 font-semibold">Gastos</span>
                    </div>
                </div>
            </div>
            <div class="bg-[#172033] rounded-2xl p-4 border border-[#1E293B] hover:shadow-md transition-shadow relative overflow-hidden group">
                <div class="absolute -right-4 -top-4 w-16 h-16 bg-purple-500/5 rounded-full group-hover:scale-110 transition-transform duration-500"></div>
                <div class="relative flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center text-lg shrink-0 shadow-inner"><i class="bi bi-graph-up-arrow"></i></div>
                    <div>
                        <p class="text-[10px] font-bold text-[#CBD5E1] uppercase tracking-wider mb-0.5">Utilidad Neta</p>
                        <h3 class="text-base font-black ${estimatedUtility >= 0 ? 'text-emerald-400' : 'text-red-400'}">${window.formatMoney(estimatedUtility)}</h3>
                        <span class="text-[9px] text-[#CBD5E1] font-medium">Margen bruto</span>
                    </div>
                </div>
            </div>
            <div class="bg-[#172033] rounded-2xl p-4 border border-[#1E293B] hover:shadow-md transition-shadow relative overflow-hidden group">
                <div class="absolute -right-4 -top-4 w-16 h-16 bg-indigo-500/5 rounded-full group-hover:scale-110 transition-transform duration-500"></div>
                <div class="relative flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center text-lg shrink-0 shadow-inner"><i class="bi bi-people"></i></div>
                    <div>
                        <p class="text-[10px] font-bold text-[#CBD5E1] uppercase tracking-wider mb-0.5">Clientes</p>
                        <h3 class="text-base font-black text-[#F8FAFC]">${clientsCount}</h3>
                        <span class="text-[9px] text-[#CBD5E1] font-medium">Entidades activas</span>
                    </div>
                </div>
            </div>
            <div class="bg-[#172033] rounded-2xl p-4 border border-[#1E293B] hover:shadow-md transition-shadow relative overflow-hidden group">
                <div class="absolute -right-4 -top-4 w-16 h-16 bg-amber-500/5 rounded-full group-hover:scale-110 transition-transform duration-500"></div>
                <div class="relative flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center text-lg shrink-0 shadow-inner"><i class="bi bi-tags"></i></div>
                    <div>
                        <p class="text-[10px] font-bold text-[#CBD5E1] uppercase tracking-wider mb-0.5">Productos</p>
                        <h3 class="text-base font-black text-[#F8FAFC]">${productsCount}</h3>
                        <span class="text-[9px] text-[#CBD5E1] font-medium">Items en catálogo</span>
                    </div>
                </div>
            </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-6 gap-3 mb-6" data-aos="fade-up">
            <button onclick="navigate('pos')" class="flex items-center justify-center gap-2 p-3 bg-blue-600/10 text-blue-400 border border-blue-600/20 rounded-xl hover:bg-blue-600 hover:text-white transition-all font-semibold text-xs shadow-inner"><i class="bi bi-cart-plus text-base"></i> Nueva Venta</button>
            <button onclick="navigate('purchases')" class="flex items-center justify-center gap-2 p-3 bg-emerald-600/10 text-emerald-400 border border-emerald-600/20 rounded-xl hover:bg-emerald-600 hover:text-white transition-all font-semibold text-xs shadow-inner"><i class="bi bi-bag-plus text-base"></i> Registrar Compra</button>
            <button onclick="navigate('inventory')" class="flex items-center justify-center gap-2 p-3 bg-amber-600/10 text-amber-400 border border-amber-600/20 rounded-xl hover:bg-amber-600 hover:text-white transition-all font-semibold text-xs shadow-inner"><i class="bi bi-box-seam text-base"></i> Registrar Producto</button>
            <button onclick="navigate('entities')" class="flex items-center justify-center gap-2 p-3 bg-purple-600/10 text-purple-400 border border-purple-600/20 rounded-xl hover:bg-purple-600 hover:text-white transition-all font-semibold text-xs shadow-inner"><i class="bi bi-person-plus text-base"></i> Registrar Cliente</button>
            <button onclick="navigate('reports')" class="flex items-center justify-center gap-2 p-3 bg-indigo-600/10 text-indigo-400 border border-indigo-600/20 rounded-xl hover:bg-indigo-600 hover:text-white transition-all font-semibold text-xs shadow-inner"><i class="bi bi-file-earmark-bar-graph text-base"></i> Ver Reportes</button>
            <button onclick="navigate('installments')" class="flex items-center justify-center gap-2 p-3 bg-rose-600/10 text-rose-400 border border-rose-600/20 rounded-xl hover:bg-rose-600 hover:text-white transition-all font-semibold text-xs shadow-inner"><i class="bi bi-credit-card text-base"></i> Gestionar Cuotas</button>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6" data-aos="fade-up">
            <div class="lg:col-span-2 bg-[#172033] rounded-2xl shadow-sm border border-[#1E293B] p-5">
                <div class="flex justify-between items-center mb-4">
                    <h5 class="text-sm font-bold text-[#F8FAFC] uppercase tracking-wider">Flujo Semanal</h5>
                    <div class="flex items-center gap-4 text-xs font-semibold">
                        <span class="flex items-center gap-1.5 text-blue-400"><span class="w-2.5 h-2.5 bg-blue-600 rounded-full"></span> Ventas</span>
                        <span class="flex items-center gap-1.5 text-red-400"><span class="w-2.5 h-2.5 bg-red-500 rounded-full"></span> Compras</span>
                    </div>
                </div>
                <div class="h-[260px] w-full"><canvas id="weeklyFlowChart"></canvas></div>
            </div>
            <div class="bg-[#172033] rounded-2xl shadow-sm border border-[#1E293B] p-5 flex flex-col">
                <h5 class="text-sm font-bold text-[#F8FAFC] uppercase tracking-wider mb-4">Métodos de Pago</h5>
                <div class="relative w-full h-[160px] flex items-center justify-center shrink-0 mb-4"><canvas id="payMethodsChart"></canvas></div>
                <div class="flex flex-col text-[11px] sm:text-xs flex-grow overflow-y-auto pr-1 mt-1 space-y-0.5">
                    
                    <div class="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-[#1E293B]/50 transition-colors group">
                        <span class="text-slate-300 font-medium flex items-center gap-2.5"><span class="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_5px_rgba(59,130,246,0.6)] group-hover:scale-125 transition-transform"></span> Efectivo</span>
                        <span class="font-black text-[#F8FAFC] tracking-wide">${window.formatMoney(paymentSums['Efectivo'])}</span>
                    </div>
                    <div class="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-[#1E293B]/50 transition-colors group">
                        <span class="text-slate-300 font-medium flex items-center gap-2.5"><span class="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_5px_rgba(16,185,129,0.6)] group-hover:scale-125 transition-transform"></span> Transferencia</span>
                        <span class="font-black text-[#F8FAFC] tracking-wide">${window.formatMoney(paymentSums['Transferencia'])}</span>
                    </div>
                    <div class="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-[#1E293B]/50 transition-colors group">
                        <span class="text-slate-300 font-medium flex items-center gap-2.5"><span class="w-2 h-2 rounded-full bg-purple-500 shadow-[0_0_5px_rgba(168,85,247,0.6)] group-hover:scale-125 transition-transform"></span> Tarjeta</span>
                        <span class="font-black text-[#F8FAFC] tracking-wide">${window.formatMoney(paymentSums['Tarjeta'])}</span>
                    </div>
                    <div class="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-[#1E293B]/50 transition-colors group">
                        <span class="text-slate-300 font-medium flex items-center gap-2.5"><span class="w-2 h-2 rounded-full bg-pink-500 shadow-[0_0_5px_rgba(236,72,153,0.6)] group-hover:scale-125 transition-transform"></span> Yape / Plin</span>
                        <span class="font-black text-[#F8FAFC] tracking-wide">${window.formatMoney(paymentSums['YapePlin'])}</span>
                    </div>
                    <div class="mx-2 my-0.5 border-t border-[#1E293B]"></div>
                    <div class="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-[#1E293B]/50 transition-colors group">
                        <span class="text-slate-300 font-medium flex items-center gap-2.5"><span class="w-2 h-2 rounded-full bg-amber-500 shadow-[0_0_5px_rgba(245,158,11,0.6)] group-hover:scale-125 transition-transform"></span> Crédito</span>
                        <span class="font-black text-amber-400 tracking-wide">${window.formatMoney(paymentSums['Crédito'])}</span>
                    </div>
                </div>
            </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6" data-aos="fade-up">
            <div class="flex flex-col gap-6 lg:col-span-2">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div class="bg-[#172033] rounded-2xl border border-[#1E293B] p-5 flex flex-col justify-between">
                        <div>
                            <h5 class="text-xs font-bold text-[#CBD5E1] uppercase tracking-wider mb-3"><i class="bi bi-wallet2 text-rose-400"></i> Balance Créditos</h5>
                            <div class="grid grid-cols-2 gap-4 mb-4">
                                <div>
                                    <span class="block text-[10px] text-slate-400 font-semibold uppercase">Vencidas</span>
                                    <span class="text-sm font-black text-red-500">${window.formatMoney(overdueAmount)}</span>
                                </div>
                                <div>
                                    <span class="block text-[10px] text-slate-400 font-semibold uppercase">Vigentes</span>
                                    <span class="text-sm font-black text-amber-500">${window.formatMoney(pendingAmount)}</span>
                                </div>
                            </div>
                        </div>
                        <div class="border-t border-[#1E293B] pt-3 flex justify-between items-center mt-2">
                            <span class="text-xs text-[#CBD5E1] font-semibold">Total por Cobrar</span>
                            <span class="text-base font-black text-blue-400">${window.formatMoney(totalToCollect)}</span>
                        </div>
                    </div>
                    <div class="bg-[#172033] rounded-2xl border border-[#1E293B] p-5 flex flex-col justify-between">
                        <div>
                            <h5 class="text-xs font-bold text-[#CBD5E1] uppercase tracking-wider mb-3"><i class="bi bi-box-seam text-blue-400"></i> Existencias</h5>
                            <div class="grid grid-cols-2 gap-4 mb-4">
                                <div>
                                    <span class="block text-[10px] text-slate-400 font-semibold uppercase">Existencias</span>
                                    <span class="text-sm font-black text-[#F8FAFC]">${totalInventoryUnits} und</span>
                                </div>
                                <div>
                                    <span class="block text-[10px] text-slate-400 font-semibold uppercase">Valor Almacén</span>
                                    <span class="text-sm font-black text-emerald-400">${window.formatMoney(totalInventoryValue)}</span>
                                </div>
                            </div>
                        </div>
                        <div class="border-t border-[#1E293B] pt-3 flex justify-between items-center mt-2">
                            <span class="text-xs text-[#CBD5E1] font-semibold">Cobros Hoy</span>
                            <span class="text-base font-black text-emerald-400">${window.formatMoney(todayPaymentsSum)} (${todayPaymentsCount})</span>
                        </div>
                    </div>
                </div>
                <div class="bg-[#172033] rounded-2xl border border-[#1E293B] p-5">
                    <h5 class="text-xs font-bold text-[#CBD5E1] uppercase tracking-wider mb-3 flex items-center justify-between">
                        <span><i class="bi bi-exclamation-triangle text-red-500"></i> Alertas de Stock Crítico</span>
                        ${criticalStockCount > 0 ? `<span class="bg-red-500/10 text-red-400 px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-red-500/20">${criticalStockCount} Alertas</span>` : ''}
                    </h5>
                    <div class="max-h-[160px] overflow-y-auto pr-1">
                        ${criticalStockProducts.length > 0 ? `<div class="divide-y divide-[#1E293B]">${criticalStockProducts.map(p => `
                            <div class="py-2.5 flex items-center justify-between">
                                <div>
                                    <span class="font-mono text-xs font-bold text-red-400">${p.codigo_unico || ''}</span>
                                    <span class="text-xs font-bold text-[#F8FAFC] ml-2">${p.nombre_descripcion || ''}</span>
                                </div>
                                <div class="text-right">
                                    <span class="text-xs text-red-400 font-black">Stock: ${p.stock} (Mín: ${p.stockMinimo})</span>
                                </div>
                            </div>`).join('')}</div>` : `<div class="py-6 text-center text-[#CBD5E1] text-xs font-semibold">Todo en orden.</div>`}
                    </div>
                </div>
            </div>
            
            <div class="bg-[#172033] rounded-2xl border border-[#1E293B] p-5 flex flex-col max-h-[465px]">
                <h5 class="text-xs font-bold text-[#CBD5E1] uppercase tracking-wider mb-4"><i class="bi bi-activity text-blue-400"></i> Actividad</h5>
                <div class="flex-grow overflow-y-auto pr-1 custom-scrollbar">
                    ${recentActivity.length > 0 ? `<div class="relative border-l-2 border-[#1E293B] ml-2 pl-4 space-y-4">${recentActivity.map(act => {
                        let icon = 'fa-receipt';
                        let color = 'text-blue-500 bg-blue-500/10'; 
                        if (act.label === 'Venta Anulada') color = 'text-red-500 bg-red-500/10';
                        else if (act.label.includes('ENTRADA')) { icon = 'fa-arrow-down'; color = 'text-teal-500 bg-teal-500/10'; }
                        else if (act.label.includes('SALIDA')) { icon = 'fa-arrow-up'; color = 'text-amber-500 bg-amber-500/10'; }
                        const fechaFormateada = act.time.replace('T', ' ').substring(0, 19);
                        return `
                        <div class="relative">
                            <div class="absolute -left-[25px] top-0 w-4.5 h-4.5 rounded-full flex items-center justify-center text-[10px] ${color} border border-[#172033]"><i class="fa ${icon}"></i></div>
                            <div>
                                <span class="block text-[10px] text-slate-400 font-mono">${fechaFormateada}</span>
                                <h6 class="text-xs font-bold text-[#F8FAFC] mt-0.5">${act.label}</h6>
                                <p class="text-[10px] text-[#CBD5E1] mt-0.5">${act.desc}</p>
                            </div>
                        </div>`;
                    }).join('')}</div>` : `<div class="py-12 text-center text-slate-500 text-xs">Sin actividad reciente</div>`}
                </div>
            </div>
        </div>
    `;

    window.editExchangeRate = () => {
        Swal.fire({
            title: 'Actualizar Tipo de Cambio',
            input: 'number',
            inputAttributes: { min: '0.01', step: '0.01' },
            inputValue: state.exchangeRate,
            showCancelButton: true,
            confirmButtonText: 'Guardar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#2563EB',
            customClass: { 
                popup: 'rounded-2xl bg-[#172033] text-[#F8FAFC] border border-[#1E293B]',
                title: 'text-lg font-bold text-[#F8FAFC]',
                input: 'bg-[#0B1120] text-[#F8FAFC] border-[#1E293B] rounded-xl focus:ring-0',
                confirmButton: 'rounded-xl font-bold px-4 py-2.5',
                cancelButton: 'rounded-xl font-semibold px-4 py-2.5 bg-[#0B1120] border border-[#1E293B] text-slate-300 hover:bg-[#1E293B]'
            }
        }).then((res) => {
            if (res.isConfirmed && res.value) {
                window.updateExchangeRate(res.value);
                window.renderDashboard(c);
            }
        });
    };

    setTimeout(() => {
        const isLight = document.body.classList.contains('light-theme');
        const labelColor = isLight ? '#475569' : '#cbd5e1';
        const gridColor = isLight ? '#e2e8f0' : 'rgba(255,255,255,0.06)';
        const borderColor = isLight ? '#cbd5e1' : '#1e293b';

        const weeklyCtx = document.getElementById('weeklyFlowChart');
        if (weeklyCtx) {
            new Chart(weeklyCtx, {
                type: 'bar',
                data: {
                    labels: weekdayLabels,
                    datasets: [
                        { label: 'Ventas', data: salesWeeklyData, backgroundColor: '#2563eb', borderRadius: 6, barPercentage: 0.5, categoryPercentage: 0.8 },
                        { label: 'Compras', data: purchasesWeeklyData, backgroundColor: '#ef4444', borderRadius: 6, barPercentage: 0.5, categoryPercentage: 0.8 }
                    ]
                },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { grid: { color: gridColor }, ticks: { color: labelColor }, border: { display: false } }, x: { grid: { display: false }, ticks: { color: labelColor }, border: { display: false } } } }
            });
        }

        const payCtx = document.getElementById('payMethodsChart');
        if (payCtx) {
            const hasPayments = totalPaymentsReceived > 0;
            new Chart(payCtx, {
                type: 'doughnut',
                data: {
                    labels: ['Efectivo', 'Transferencia', 'Tarjeta', 'Yape/Plin', 'Crédito'],
                    datasets: [{
                        data: hasPayments ? [paymentSums['Efectivo'], paymentSums['Transferencia'], paymentSums['Tarjeta'], paymentSums['YapePlin'], paymentSums['Crédito']] : [1, 0, 0, 0, 0],
                        backgroundColor: hasPayments ? ['#3b82f6', '#10b981', '#a855f7', '#ec4899', '#f59e0b'] : ['#475569'],
                        borderColor: borderColor, borderWidth: 2
                    }]
                },
                options: { responsive: true, maintainAspectRatio: false, cutout: '72%', plugins: { legend: { display: false } } }
            });
        }

        let dashboardClockInterval = null;
        const updateDashboardClock = () => {
            const clockEl = document.getElementById('dashboard-clock-display');
            if (clockEl) {
                const now = new Date();
                const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
                const months = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
                clockEl.textContent = `${days[now.getDay()]}, ${now.getDate()} de ${months[now.getMonth()]} de ${now.getFullYear()} — ${now.toLocaleTimeString('es-PE')}`;
            } else if (dashboardClockInterval) {
                clearInterval(dashboardClockInterval);
            }
        };
        updateDashboardClock();
        dashboardClockInterval = setInterval(updateDashboardClock, 1000);

        if (window.AOS) AOS.init();
    }, 50);
}