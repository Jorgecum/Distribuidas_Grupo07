const STORAGE_KEY = 'DELGADO_ERP_MOCK_DB';

    let MOCK_DB = JSON.parse(localStorage.getItem(STORAGE_KEY));

    if (!MOCK_DB) {
        MOCK_DB = {};
    }

    if (!MOCK_DB.exchangeRates) {
        MOCK_DB.exchangeRates = [
            { id: 1, from: 'USD', to: 'PEN', rate: 3.75, date: '2026-06-01', status: 'Activo' }
        ];
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(MOCK_DB));

    function saveDB() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(MOCK_DB));
    }

    const delay = (ms) => new Promise(res => setTimeout(res, ms));

    // ==========================================
    // FUNCIÓN AUXILIAR DE SEGURIDAD (JWT)
    // ==========================================
    async function apiFetch(url, options = {}) {
        const sesion = JSON.parse(localStorage.getItem('usuario_sesion') || '{}');
        const token = sesion.token;

        options.headers = options.headers || {};
        
        // Si tenemos un token guardado, lo adjuntamos en la cabecera de autorización
        if (token) {
            options.headers['Authorization'] = `Bearer ${token}`;
        }

        const response = await fetch(url, options);
        if (response.status === 401) {
            localStorage.removeItem('usuario_sesion');
            if (window.state) window.state.user = null;
            if (typeof window.initApp === 'function') window.initApp();
        }
        return response;
    }

    // 4. Capa de servicio API
    const api = {

        getUsuarioId() {
            if (state.user?.idUsuario) return state.user.idUsuario;
            if (state.user?.id) return state.user.id;
            try {
                const sesionStorage = JSON.parse(localStorage.getItem('usuario_sesion') || 'null');
                if (sesionStorage?.idUsuario) return sesionStorage.idUsuario;
                if (sesionStorage?.id) return sesionStorage.id;
            } catch (_) {}
            return null;
        },

        async getDashboardResumen() {
            try {
                const response = await apiFetch('http://localhost:8080/dashboard/resumen', {
                    method: 'GET',
                    headers: { 'Content-Type': 'application/json' }
                });
                if (!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                return await response.json();
            } catch (error) {
                console.error('Error al obtener el resumen del dashboard:', error);
                return null;
            }
        },

        async login(username, password) {
            try {
                const response = await fetch('http://localhost:8080/auth/login', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        usuario: username,
                        password: password 
                    })
                });

                if (!response.ok) {
                    if (response.status === 401) {
                        throw new Error('Credenciales incorrectas o usuario inactivo.');
                    }
                    throw new Error('Error en el servidor al intentar iniciar sesión.');
                }

                const loginResponse = await response.json();
                const entidad = loginResponse.entidad || {};

                // Guardamos la sesión junto al token JWT emitido por Spring Boot
                const user = {
                    idUsuario: loginResponse.idUsuario,
                    nombreEntidad: entidad.nombreRazonSocial,
                    nombreRol: loginResponse.nombreRol,
                    usuario: username,
                    token: loginResponse.token
                }
                
                localStorage.setItem('usuario_sesion', JSON.stringify(user));
                
                if (typeof window.resetInactivityTimer === 'function') {
                    window.resetInactivityTimer();
                }
                
                return user;
                
            } catch (error) {
                console.error('Error en login', error);
                throw error;
            }
        },
        
        // ------------------------------------------
        // PRODUCTOS
        // ------------------------------------------

        async getProducts() {
            try {
                const response = await apiFetch('http://localhost:8080/productos/todos');
                if(!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                 
                const productos = await response.json();
                return productos.map(p => {
                    return {
                        id_producto: p.idProducto,
                        codigo_barras: p.codigoBarras,
                        codigo_unico: p.codigoUnico,
                        nombre_descripcion: p.nombreDescripcion,
                        precio_venta: p.precioVenta,
                        precio_mayorista: p.precioMayorista,
                        precio_distribuidor: p.precioDistribuidor,
                        stock: p.stock,
                        stock_minimo: p.stockMinimo,
                        stockMinimo: p.stockMinimo,
                        categoria: {nombreCategoria: p.idCategoria?.nombre},
                        unidad: {nombre: p.idUnidadMedida?.nombre},
                        maneja_lote: p.manejaLote
                    };
                });
            } catch (e) {
                console.error('Error fetching products:', e);
                return [];
            }
        },

        async getProductsPaginated(page = 0, size = 10, busqueda = '', idCategoria = '') {
            try {
                const params = new URLSearchParams({ page, size });
                if (busqueda) params.append('busqueda', busqueda.trim());
                if (idCategoria && idCategoria !== 'Todos' && idCategoria !== '') params.append('idCategoria', idCategoria);

                const response = await apiFetch(`http://localhost:8080/productos?${params.toString()}`);
                if (!response.ok) throw new Error(`Error en el servidor: ${response.status}`);

                const pageData = await response.json();
                const productosLista = pageData.content || [];

                const productosMapeados = productosLista.map(p => ({
                    id_producto: p.idProducto,
                    codigo_barras: p.codigoBarras,
                    codigo_unico: p.codigoUnico,
                    nombre_descripcion: p.nombreDescripcion,
                    precio_venta: p.precioVenta,
                    precio_mayorista: p.precioMayorista,
                    precio_distribuidor: p.precioDistribuidor,
                    stock: p.stock,
                    stock_minimo: p.stockMinimo,
                    stockMinimo: p.stockMinimo,
                    categoria: {nombreCategoria: p.idCategoria?.nombre},
                    unidad: {nombre: p.idUnidadMedida?.nombre},
                    maneja_lote: p.manejaLote
                }));

                return { ...pageData, content: productosMapeados };
            } catch (e) {
                console.error('Error fetching paginated products:', e);
                return { content: [], number: 0, totalPages: 1, totalElements: 0 };
            }
        },

        async getCategorias(){
            try {
                const response = await apiFetch('http://localhost:8080/categoria');
                if(!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                
                const categorias = await response.json();
                return categorias.map( c => c.nombre);
            } catch (error) {
                console.error('Error cargar categorias ', error);
                return [];
            }
        },

        async getMedidas(){
            try {
                const response = await apiFetch('http://localhost:8080/medida');
                if(!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                
                const medidas = await response.json();
                return medidas.map( m => m.nombre);
            } catch (error) {
                console.error('Error cargar medidas ', error);
                return [];
            }
        },

        async getProductById(id){
            try{
                const response = await apiFetch(`http://localhost:8080/productos/${id}`);
                if(!response.ok) throw new Error(`Error en el servidor: ${response.status}`);

                const p = await response.json();
                const producto = {
                        id_producto: p.idProducto,
                        codigo_barras: p.codigoBarras,
                        codigo_unico: p.codigoUnico,
                        nombre_descripcion: p.nombreDescripcion,
                        precio_venta: p.precioVenta,
                        precio_mayorista: p.precioMayorista,
                        precio_distribuidor: p.precioDistribuidor,
                        stock: p.stock,
                        stock_minimo: p.stockMinimo,
                        categoria:{nombreCategoria: p.idCategoria?.nombre},
                        unidad:{nombre: p.idUnidadMedida?.nombre},
                        maneja_lote: p.manejaLote
                };

                return producto;
            }catch (e) {
                console.error('Error fetching productId:', e);
                throw e;
            }
        },
        
        async updateProduct(id, producto){
            try {
                const response = await apiFetch(`http://localhost:8080/productos/${id}`,{
                    method: 'PUT',
                    headers:  {'Content-Type': 'application/json'},
                    body: JSON.stringify(producto)
                });
                if (!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                return await response.json();
            } catch (error) {
                console.error('Error: al actualizar producto:', error);
                throw error;
            }
        },

        async saveProduct(producto, lote, certificado) {
            try {
                const response = await apiFetch(`http://localhost:8080/inventario/producto`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ 
                        producto: producto, 
                        lote: lote ,
                        certificado: certificado
                    })
                });

                if (!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                
                state.caches.products = await this.getProducts(); 
                return await response.json();
            } catch (e) {
                console.error('Error saving product:', e);
                throw e;
            }
        },

        async getKardexProduct(id){
            try {
                const response = await apiFetch(`http://localhost:8080/kardex/producto/${id}`,{
                    method: 'GET',
                    headers:{ 'Content-Type': 'application/json' },
                });
                if(!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                return await response.json();
            } catch (error) {
                console.error('Error: al mostrar cardex producto:', error);
                throw error;
            }
        },

        async getLotesProduct(id){
            try {
                const response = await apiFetch(`http://localhost:8080/lote/producto/${id}`,{
                    method: 'GET',
                    headers:{ 'Content-Type': 'application/json' },
                });

                if(!response.ok) throw new Error(`Error en el servidor: ${response.status}`);

                const lotesProducto = await response.json();
                return lotesProducto.map(lp => {
                    return {
                        numero_lote: lp.numeroLote,
                        fecha_entrada: lp.fechaEntrada,
                        stock_lote: lp.stockLote,
                        id_lote: lp.idLote,
                        certi: lp.idCertificado ? {archivo_url: lp.idCertificado.archivoUrl }:null
                    };
                });
            } catch (error) {
                console.error('Error: al mostrar lotes del producto:', error);
                throw error;
            }
        },

        async saveLote(lote) {
            try {
                const response = await apiFetch(`http://localhost:8080/inventario/lote`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                                numeroLote: lote.loteNumber,
                                fechaEntrada: `${lote.dateIn}T00:00:00`,
                                stockLote: lote.stock,
                                idProducto:lote.productId,
                                idCertificado: lote.idCertificado || null
                        })
                    });

                    const result = await response.json();
                    if (!response.ok) {
                        throw new Error(result.error || 'No se pudo registrar el lote');
                    }

                    state.caches.products = await this.getProducts();
                    return result;
                } catch (e) {
                    console.error('Error al guardar el lote:', e);
                    throw e;
                }
        },
        
        async uploadCertificateToLote(id, certificado) {
            try {
                const response = await apiFetch(`http://localhost:8080/inventario/certificado/${id}`,{
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        numero: certificado.numero,
                        fechaEmision: certificado.fechaEmision,
                        archivoUrl: certificado.archivoUrl
                    })
                });

                const result = await response.json();
                if (!response.ok) {
                    throw new Error(result.error || 'No se pudo registrar el lote');
                }

                state.caches.products = await this.getProducts();
                return result;
            } catch (error) {
                console.error('Error al subir certificado', error);
                throw error;
            }
        },
        
        // ------------------------------------------
        // OTROS MÉTODOS (USUARIOS, ENTIDADES, VENTAS...)
        // ------------------------------------------

        async getUsers(){
            try {
                const response = await apiFetch('http://localhost:8080/usuarios');
                if(!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                return await response.json();
            } catch (e) {
                console.error('Error fetching users:', e);
                return [];
            }
        },

        async getRoles(){
            try {
                const response = await apiFetch('http://localhost:8080/usuarios/roles');
                if(!response.ok) throw new Error(`Error en el servidor : ${response.status}` );
                return await response.json();
            } catch(e) {
                console.error('Error fetching roles:' , e);
                return [];
            }
        },

        async saveUser(usuarioDTO){
            try {
                const isUpdate = !!usuarioDTO.idUsuario;
                const url = isUpdate 
                    ? `http://localhost:8080/usuarios/${usuarioDTO.idUsuario}` 
                    : `http://localhost:8080/usuarios`;
                
                const method = isUpdate ? 'PUT' : 'POST';

                const response = await apiFetch(url, {
                    method: method,
                    headers: {'Content-Type' : 'application/json'},
                    body: JSON.stringify(usuarioDTO)
                });

                if(!response.ok) throw new Error(`Error en el servidor: ${response.status}`);

                state.caches.users = await this.getUsers();
                return true;
            } catch (error) {
                console.error('Error saving usuario: ',error );
                throw new Error('Error al guardar el usuario. Intente nuevamente.');
            }
        },

        async deleteUser(id) {
            try {
                const response = await apiFetch(`http://localhost:8080/usuarios/${id}`, {
                    method: 'DELETE'
                });

                if (!response.ok) throw new Error(`Error en el servidor: ${response.status}`);

                state.caches.users = await this.getUsers();
                return true;
            } catch (e) {
                console.error('Error al eliminar el usuario:', e);
                throw new Error('Error al eliminar el usuario. Intente nuevamente.');
            }
        },

        async getPayments() {
            try {
                const response = await apiFetch('http://localhost:8080/pago', {
                    method: 'GET',
                    headers: { 'Content-Type': 'application/json' }
                });
                if (!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                return await response.json();
            } catch (e) {
                console.error('Error al obtener los pagos:', e);
                return [];
            }
        },

        async getPaymentMethods(){
            try {
                const response = await apiFetch('http://localhost:8080/venta/metodo-pago');
                if(!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                return await response.json();
            } catch (e) {
                console.error('Error fetching method:', e);
                return[];
            }
        },

        async getEntitiesList() {
            try {
                const response = await apiFetch('http://localhost:8080/entidad/todas');
                if (!response.ok) throw new Error(`Error en el servidor: ${response.status}`);

                const lista = await response.json();

                return lista.map(e => ({
                    idEntidad: e.idEntidad,
                    tipoDocumento: e.tipoDocumento,
                    numeroDocumento: e.numeroDocumento,
                    nombre_RazonSocial: e.nombreRazonSocial,
                    direccion: e.direccion,
                    telefono: e.telefono,
                    email: e.email,
                    nombreEstado: e.idEstado?.nombre || e.nombreEstado || 'Activo',
                    idTipoEntidad: e.idTipoEntidad
                }));
            } catch (e) {
                console.error('Error fetching entities list:', e);
                return [];
            }
        },

        async getEntities(page = 0, size = 10, busqueda = '', tipo = 'Todos', docType = 'Todos') {
            try {
                const params = new URLSearchParams();
                params.append('page', page);
                params.append('size', size);
                
                if (busqueda) params.append('busqueda', busqueda);
                if (tipo && tipo !== 'Todos') params.append('tipoEntidad', tipo);
                if (docType && docType !== 'Todos') params.append('tipoDocumento', docType);

                const response = await apiFetch(`http://localhost:8080/entidad?${params.toString()}`);
                if (!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                
                const pageData = await response.json();
                const listaEntidades = pageData.content || [];

                const entidadesMapeadas = listaEntidades.map(e => ({
                    idEntidad: e.idEntidad,
                    tipoDocumento: e.tipoDocumento,
                    numeroDocumento: e.numeroDocumento, 
                    nombre_RazonSocial: e.nombreRazonSocial,
                    direccion: e.direccion,
                    telefono: e.telefono,
                    email: e.email,
                    nombreEstado: e.idEstado?.nombre || e.nombreEstado || 'Activo',
                    idTipoEntidad: e.idTipoEntidad
                }));

                return { ...pageData, content: entidadesMapeadas };
            } catch (e) {
                console.error('Error fetching entities:', e);
                return { content: [], number: 0, totalPages: 1, totalElements: 0 };
            }
        },
        
        async getTipoEntities(){
            try{
                const response = await apiFetch(`http://localhost:8080/tipo-entidad`);
                if(!response.ok) throw new Error(`Error en el servidor: ${response.status}`);

                const tipoEntidades = await response.json();
                return tipoEntidades.map(tE => {
                    return {
                        idTipoEntidad: tE.idTipoEntidad,
                        nombreTipoEntidad: tE.nombre
                    }
                });
            }catch(e){
                console.error('Error fetching tipo entities:', e);
                return[];
            }
        },

        async saveEntity(entidadDTO) {
            try{
                const response = await apiFetch(`http://localhost:8080/entidad`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(entidadDTO)
                });
                if(!response.ok) throw new Error(`Error en el servidor: ${response.status}`);

                state.caches.entities = await this.getEntitiesList();
                return await response.json();
            }catch(e){
                console.error('Error saving entity:', e);
                throw new Error('Error al guardar la entidad. Intente nuevamente.');
            }
        },

        async updateEntity(id, entidad){
            try {
                const response = await apiFetch(`http://localhost:8080/entidad/${id}`,{
                    method: 'PUT',
                    headers:  {'Content-Type': 'application/json'},
                    body: JSON.stringify(entidad)
                });
                if (!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                return await response.json();
            } catch (error) {
                console.error('Error al actualizar entidad: ', error );
                throw error;
            }
        },

        async getEntityById(id) {
            try {
                const response = await apiFetch(`http://localhost:8080/entidad/${id}`);
                if (!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                return await response.json();
            } catch (error) {
                console.error('Error al obtener la entidad por ID:', error);
                return null;
            }
        },
        
       async deleteEntity(id) {
            try {
                const response = await apiFetch(`http://localhost:8080/entidad/${id}/estado`, {
                    method: 'PATCH'
                });

                if (!response.ok) throw new Error(`Error en el servidor: ${response.status}`);

                state.caches.entities = await this.getEntitiesList(); 
                return true;
            } catch (e) {
                console.error('Error al cambiar estado de entidad:', e);
                throw e;
            }
        },
        
        async saveSale(venta) {
            try {
                const response = await apiFetch(`http://localhost:8080/venta`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(venta)
                });
                if (!response.ok) {
                    const err = await response.json();
                    throw new Error(err.error || 'Error al procesar la venta');
                }
                return await response.json();
            } catch (e) {
                console.error('Error saving sale:', e);
                throw e;
            }
        },

        async getSaleDetails(idVenta) {
            try {
                const response = await apiFetch(`http://localhost:8080/venta/${idVenta}`);
                if (!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                
                const ventaResponse = await response.json();
                return ventaResponse.detallesVentasList || ventaResponse.detalles || [];
            } catch (e) {
                console.error('Error al obtener el detalle de la venta:', e);
                return [];
            }
        },
        
        async getPurchases(page = 0, size = 10, search = '') {
            try {
                const params = new URLSearchParams({ page, size, search: search.trim() }).toString();
                const response = await apiFetch(`http://localhost:8080/compra/global?${params}`);
                if (!response.ok) throw new Error(`Error: ${response.status}`);
                return await response.json();
            } catch (e) {
                console.error('Error fetching Compras:', e);
                return { content: [], totalPages: 0, number: 0, totalElements: 0, first: true, last: true };
            }
        },

        async savePurchase(purchaseData) {
            try {
                const response = await apiFetch('http://localhost:8080/compra', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(purchaseData)
                });
                
                if (!response.ok) {
                    const errorText = await response.text();
                    throw new Error(`Error al guardar la compra: ${response.status} - ${errorText}`);
                }
                
                return await response.json();
            } catch (error) {
                console.error('Error en savePurchase:', error);
                throw error; 
            }
        },

        async getPurchaseById(idCompra) {
            try {
                const response = await apiFetch(`http://localhost:8080/compra/${idCompra}`);
                if (!response.ok) throw new Error(`Error: ${response.status}`);
                return await response.json();
            } catch (error) {
                console.error('Error fetching compra por id:', error);
                return null;
            }
        },

        async getPendingPurchaseOrders(){
            try {
                const response = await apiFetch('http://localhost:8080/orden-compra/pendientes');
                if (!response.ok) throw new Error(`Error: ${response.status}`);
                return await response.json();
            } catch (e) {
                console.error('Error fetching pending OCs:', e);
                return [];
            }
        },

        async getPurchaseOrderById(id){
            try {
                const response = await apiFetch(`http://localhost:8080/orden-compra/${id}`);
                if (!response.ok) throw new Error(`Error: ${response.status}`);
                return await response.json();
            } catch (e) {
                console.error('Error fetching OC details:', e);
                return null;
            }
        },

        async rejectPurchaseOrder (idOrden){
            try {
                const response = await apiFetch(`http://localhost:8080/orden-compra/${idOrden}/rechazar`, {
                    method: 'PUT'
                });
                if (!response.ok) throw new Error(`Error: ${response.status}`);
                return await response.json();
            } catch (e) {
                console.error('Error rejecting OC:', e);
                throw e;
            }
        },

        async getPurchaseOrders(page = 0, size = 10, search = '') {
            try {
                const params = new URLSearchParams({ page, size, search: search.trim() }).toString();
                const response = await apiFetch(`http://localhost:8080/orden-compra/global?${params}`);
                if (!response.ok) throw new Error(`Error: ${response.status}`);
                return await response.json(); 
            } catch (e) {
                console.error('Error fetching OCs paginadas:', e);
                return { content: [], totalPages: 0, number: 0, totalElements: 0, first: true, last: true };
            }
        },
   
        async savePurchaseOrder(ordenData) {
           try {
                const response = await apiFetch('http://localhost:8080/orden-compra', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(ordenData)
                });
                if (!response.ok) throw new Error(`Error: ${response.status}`);
                return await response.json();
            } catch (e) {
                console.error('Error saving OC:', e);
                throw e;
            }
        },

        async getInstallments(idVenta) {
            try {
                const url = idVenta 
                    ? `http://localhost:8080/pago/cuotas/${idVenta}` 
                    : `http://localhost:8080/pago/cuotas`;

                const response = await apiFetch(url,{
                    method: 'GET',
                    headers: { 'Content-Type': 'application/json' }
                });
                if (!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                return await response.json();
            } catch (e) {
                console.error('Error al obtener las cuotas:', e);
                return [];
            }
        },
        
        async paySaleInstallments(idVenta, monto, idMetodoPago = 1) {
            try {
                const response = await apiFetch(`http://localhost:8080/pago`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        idVenta: idVenta,
                        montoTotal: monto,
                        idMetodoPago: idMetodoPago,
                        referenciaPago: "Abono desde POS/Créditos"
                    })
                });

                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({}));
                    throw new Error(errorData.message || `Error en el servidor: ${response.status}`);
                }

                return await response.json();
            } catch (e) {
                console.error('Error al procesar el abono:', e);
                throw e; 
            }
        },
        
        async payInstallment(id) {},

        async getSales() {
            try {
                const response = await apiFetch(`http://localhost:8080/venta`,{
                    method: 'GET',
                    headers: {'Content-Type': 'application/json'}
                });
                if (!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                return await response.json();
            } catch (e) {
                console.error('Error al obtener las ventas:', e);
                return [];
            }
        },

        async getRecentMovements() {
            try {
                const response = await apiFetch('http://localhost:8080/kardex/global');
                if(!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                return await response.json();
            } catch (e) {
                console.error('Error al obtener movimientos:', e);
                return [];
            }
        },

        async getSalesCredt() {
            try {
                const response = await apiFetch('http://localhost:8080/venta/credito', {
                    method: 'GET',
                    headers: { 'Content-Type': 'application/json' }
                });

                if (!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                return await response.json();
            } catch (e) {
                console.error('Error fetching sales credit:', e);
                return [];
            }
        },
        
        async processNotaCredito(nc) {},

        async getDashboardActivity() {
            try {
                const response = await apiFetch('http://localhost:8080/dashboard/actividad', {
                    method: 'GET',
                    headers: { 'Content-Type': 'application/json' }
                });
                if (!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                return await response.json();
            } catch (e) {
                console.error('Error al obtener la actividad:', e);
                return []; 
            }
        },

        async getClientSales(idCliente, page = 0, size = 100) {
            try {
                const response = await apiFetch(`http://localhost:8080/venta/cliente/${idCliente}?page=${page}&size=${size}`);
                if (!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                
                const pageData = await response.json();
                return pageData.content || []; 
            } catch (e) {
                console.error('Error al obtener ventas del cliente:', e);
                return [];
            }
        },

        async getSupplierPurchases(idProveedor, page = 0, size = 100) {
            try {
                const response = await apiFetch(`http://localhost:8080/compra/proveedor/${idProveedor}?page=${page}&size=${size}`);
                if (!response.ok) throw new Error(`Error en el servidor: ${response.status}`);
                
                const pageData = await response.json();
                return pageData.content || []; 
            } catch (e) {
                console.error('Error al obtener compras del proveedor:', e);
                return [];
            }
        },

        async getReportSales(page = 0, size = 10, client = '', dateStart = '', dateEnd = '', docType = 'Todos') {
            try {   
                const params = new URLSearchParams();
                params.append('page', page);
                params.append('size', size);
                
                if (client) params.append('client', client);
                if (dateStart) params.append('dateStart', dateStart);
                if (dateEnd) params.append('dateEnd', dateEnd);
                if (docType && docType !== 'Todos') params.append('docType', docType);

                const response = await apiFetch(`http://localhost:8080/reporte/ventas?${params.toString()}`);
                if (!response.ok) throw new Error(`Error: ${response.status}`);
                return await response.json();
            } catch (e) {
                console.error('Error fetching reporte ventas:', e);
                return null;
            }
        },

        async getReportPurchases(page = 0, size = 10, proveedor = '', dateStart = '', dateEnd = '') {
            try {   
                const params = new URLSearchParams();
                params.append('page', page);
                params.append('size', size);
                
                if (proveedor) params.append('proveedor', proveedor);
                if (dateStart) params.append('dateStart', dateStart);
                if (dateEnd) params.append('dateEnd', dateEnd);

                const response = await apiFetch(`http://localhost:8080/reporte/compras?${params.toString()}`);
                if (!response.ok) throw new Error(`Error: ${response.status}`);
                return await response.json();
            } catch (e) {
                console.error('Error fetching reporte compras:', e);
                return null;
            }
        }
    };

    // 5. Estado global de la aplicación reactiva
    const state = {
        user: JSON.parse(localStorage.getItem('usuario_sesion')) || null,
        currentView: 'dashboard',
        cart: [],
        globalDiscount: 0,
        globalDiscountType: 'S/',
        posPayments: [],
        posInstallments: [],
        posOptionsExpanded: false,
        sidebarCollapsed: false,
        caches: { 
                products: [], 
                entities: [], 
                users: [],
                lotes: [],
                certificados: [],
            },
        liveTimeFormatted: '',
        entitiesFilter: { search: '', type: 'Todos', docType: 'Todos' },
        displayCurrency: 'PEN',
        exchangeRate: 3.75,
        selectedReportId: null,
        reportSearchQuery: '',
        reportsFilter: {
            dateStart: '',
            dateEnd: '',
            client: '',
            seller: '',
            docType: 'Todos',
            supplier: '',
            category: 'Todos',
            product: '',
            stockBajo: false
        }
    };
    
    window.MOCK_DB = MOCK_DB;
    window.saveDB = saveDB;

    // ==========================================
    // SEGURIDAD: AUTO-LOGOUT POR INACTIVIDAD
    // ==========================================
    (function setupInactivityTimer() {
        const INACTIVITY_LIMIT = 2 * 60 * 60 * 1000; // 2 horas (7,200,000 ms)
        
        let timeout;

        function resetTimer() {
            clearTimeout(timeout);
            
            if (localStorage.getItem('usuario_sesion')) {
                timeout = setTimeout(logoutInactivo, INACTIVITY_LIMIT);
            }
        }

        function logoutInactivo() {
            state.user = null;
            state.cart = [];
            localStorage.removeItem('usuario_sesion');

            Swal.fire({
                icon: 'info',
                title: 'Sesión Expirada',
                text: 'Por tu seguridad, la sesión se ha cerrado automáticamente debido a 2 horas de inactividad.',
                confirmButtonText: 'Volver a ingresar',
                confirmButtonColor: '#3B82F6',
                background: '#1E293B',
                color: '#F8FAFC',
                allowOutsideClick: false,
                allowEscapeKey: false,
                customClass: { popup: 'rounded-2xl border border-slate-700' }
            }).then(() => {
                if (typeof window.initApp === 'function') {
                    window.initApp();
                } else {
                    window.location.reload();
                }
            });
        }

        const events = ['load', 'mousemove', 'mousedown', 'click', 'scroll', 'keypress', 'touchstart'];
        events.forEach(evento => {
            window.addEventListener(evento, resetTimer, true);
        });

        resetTimer();

        window.resetInactivityTimer = resetTimer;
    })();