import { CameraView, useCameraPermissions } from 'expo-camera';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  ChevronDown,
  Minus,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  ScanBarcode,
  Search,
  Share2,
  ShieldCheck,
  Trash2,
  UserCircle,
  X,
  Zap,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { entidadesService } from '@/api/services/entidades';
import { ScreenHeader } from '@/components/screen-header';
import { ToastBanner, type ToastState } from '@/components/toast-banner';
import { ESTADO } from '@/constants/system';
import { entidadKeys } from '@/hooks/query-keys';
import { useCatalogos } from '@/hooks/useCatalogos';
import { useEntidadesTodas } from '@/hooks/useEntidades';
import { useProductosTodos } from '@/hooks/useProductos';
import { useCrearVenta, useVentas } from '@/hooks/useVentas';
import { useAuthStore } from '@/store/useAuthStore';
import {
  selectBaseImponible,
  selectIgv,
  selectSubtotal,
  selectTotal,
  type TipoPrecio,
  useCartStore,
} from '@/store/useCartStore';
import type { EntidadResponse, PagoRequest, VentaResponse } from '@/types/api';
import { formatMoney } from '@/utils/format';
import { printTicketPdf, shareTicketPdf } from '@/utils/ticket-pdf';

type ReceiptType = 'Boleta' | 'Factura' | 'Nota Venta';
type SalesMode = 'cash' | 'credit';

interface PaymentLine {
  id: string;
  idMetodoPago: number;
  monto: string;
  referencia: string;
}

const PRICE_OPTIONS: { key: TipoPrecio; label: string }[] = [
  { key: 'precioVenta', label: 'Público' },
  { key: 'precioMayorista', label: 'Mayorista' },
  { key: 'precioDistribuidor', label: 'Distrib.' },
];

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function VentasScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const idUsuario = useAuthStore((s) => s.idUsuario) ?? 1;

  const { data: productos = [] } = useProductosTodos();
  const { data: entidades = [] } = useEntidadesTodas();
  const { data: ventasExistentes = [] } = useVentas();
  const { metodosPago } = useCatalogos();
  const { tiposEntidad } = useCatalogos();
  const crearVenta = useCrearVenta();

  const items = useCartStore((s) => s.items);
  const descuentoGlobal = useCartStore((s) => s.descuentoGlobal);
  const addItem = useCartStore((s) => s.addItem);
  const updateItem = useCartStore((s) => s.updateItem);
  const removeItem = useCartStore((s) => s.removeItem);
  const setDescuentoGlobal = useCartStore((s) => s.setDescuentoGlobal);
  const clearCart = useCartStore((s) => s.clear);

  const subtotalBruto = useCartStore(selectSubtotal);
  const baseImponible = useCartStore(selectBaseImponible);
  const igv = useCartStore(selectIgv);
  const total = useCartStore(selectTotal);

  const [toast, setToast] = useState<ToastState | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerTorch, setScannerTorch] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [receiptType, setReceiptType] = useState<ReceiptType>('Boleta');
  const [salesMode, setSalesMode] = useState<SalesMode>('cash');
  const [itemDiscountModes, setItemDiscountModes] = useState<Record<number, 'S/' | '%'>>({});
  const [itemDiscountRaw, setItemDiscountRaw] = useState<Record<number, string>>({});
  const [globalDiscountMode, setGlobalDiscountMode] = useState<'S/' | '%'>('S/');
  const [descuentoGlobalInput, setDescuentoGlobalInput] = useState('');

  // Pagos en caja (soporta 1 pago directo o múltiples pagos acumulados)
  const [selectedMetodoId, setSelectedMetodoId] = useState<number>(1);
  const [methodPickerOpen, setMethodPickerOpen] = useState(false);
  const [currentPayMonto, setCurrentPayMonto] = useState('');
  const [currentPayRef, setCurrentPayRef] = useState('');
  const [appliedPayments, setAppliedPayments] = useState<PaymentLine[]>([]);

  const [downPayment, setDownPayment] = useState('0');
  const [numInstallments, setNumInstallments] = useState<2 | 3>(2);
  const [customCuotaDates, setCustomCuotaDates] = useState<string[]>(() => [
    addDaysIso(15),
    addDaysIso(30),
    addDaysIso(45),
  ]);

  const onlyClients = useMemo(
    () =>
      entidades.filter((e) =>
        (e.idTipoEntidad?.nombre ?? '').toUpperCase().includes('CLIENTE'),
      ),
    [entidades],
  );

  const defaultVariedClient = useMemo(
    () =>
      onlyClients.find(
        (e) =>
          e.numeroDocumento === '000000' ||
          e.numeroDocumento === '00000000' ||
          e.nombreRazonSocial.toUpperCase().includes('VARIO'),
      ) ??
      entidades.find(
        (e) =>
          e.numeroDocumento === '000000' ||
          e.numeroDocumento === '00000000' ||
          e.nombreRazonSocial.toUpperCase().includes('VARIO'),
      ) ??
      null,
    [onlyClients, entidades],
  );
  const [selectedClient, setSelectedClient] = useState<EntidadResponse | null>(null);
  const activeClient = selectedClient ?? defaultVariedClient;
  const isVariedClient =
    !activeClient ||
    activeClient.nombreRazonSocial.toUpperCase().includes('VARIOS');

  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [newCustomerFormOpen, setNewCustomerFormOpen] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustDocType, setNewCustDocType] = useState<'RUC' | 'DNI'>('RUC');
  const [newCustDocNum, setNewCustDocNum] = useState('');
  const [savingCustomer, setSavingCustomer] = useState(false);

  const [ticketData, setTicketData] = useState<{
    venta: VentaResponse;
    itemsSnapshot: typeof items;
    totalSnapshot: number;
    subtotalSnapshot: number;
    igvSnapshot: number;
    descuentoGlobalSnapshot: number;
    conditionLabel: string;
    schedule: { numeroCuota: number; fechaVencimiento: string; monto: number }[];
  } | null>(null);
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const showToast = (t: ToastState) => {
    setToast(t);
    setTimeout(() => setToast(null), 3000);
  };

  // Calcular próxima serie real según ventas existentes en backend
  const seriesHint = useMemo(() => {
    const prefix = receiptType === 'Factura' ? 'F001-' : 'B001-';
    let maxNum = 0;
    for (const v of ventasExistentes) {
      if (v.serieCorrelativa?.startsWith(prefix)) {
        const num = Number.parseInt(v.serieCorrelativa.slice(prefix.length), 10);
        if (Number.isFinite(num) && num > maxNum) maxNum = num;
      }
    }
    return `${prefix}${String(maxNum + 1).padStart(6, '0')}`;
  }, [receiptType, ventasExistentes]);

  const productosMap = useMemo(() => {
    const map = new Map<number, (typeof productos)[number]>();
    for (const p of productos) map.set(p.idProducto, p);
    return map;
  }, [productos]);

  const filteredProducts = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return [];
    return productos
      .filter(
        (p) =>
          p.nombreDescripcion.toLowerCase().includes(q) ||
          (p.codigoBarras ?? '').toLowerCase().includes(q) ||
          p.codigoUnico.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [productos, searchText]);

  const filteredClients = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    return onlyClients
      .filter(
        (e) =>
          !q ||
          e.nombreRazonSocial.toLowerCase().includes(q) ||
          (e.numeroDocumento ?? '').toLowerCase().includes(q),
      )
      .slice(0, 25);
  }, [onlyClients, customerSearch]);

  const availableMethods = useMemo(
    () =>
      metodosPago.length > 0
        ? metodosPago
        : [
            { idMetodoPago: 1, nombre: 'Efectivo' },
            { idMetodoPago: 2, nombre: 'Yape / Plin' },
            { idMetodoPago: 3, nombre: 'Tarjeta' },
            { idMetodoPago: 4, nombre: 'Transferencia' },
          ],
    [metodosPago],
  );

  const activeMethod = useMemo(
    () =>
      availableMethods.find((m) => m.idMetodoPago === selectedMetodoId) ??
      availableMethods[0],
    [availableMethods, selectedMetodoId],
  );

  const isCashMethod = activeMethod.nombre.toLowerCase().includes('efectivo');

  const totalPagosAplicados = useMemo(
    () =>
      appliedPayments.reduce((sum, line) => sum + Number(line.monto || 0), 0),
    [appliedPayments],
  );

  const remainingToPay = Math.max(0, Number((total - totalPagosAplicados).toFixed(2)));
  const currentMontoNum = Number(currentPayMonto || 0);
  const totalConActual =
    totalPagosAplicados +
    (Number.isFinite(currentMontoNum) && currentMontoNum > 0 ? currentMontoNum : 0);
  const paymentDiff = totalConActual - total;

  const downPaymentNum = Math.min(total, Math.max(0, Number(downPayment || 0)));
  const remainingBalance = Math.max(0, Number((total - downPaymentNum).toFixed(2)));
  const installmentAmount =
    numInstallments > 0
      ? Number((remainingBalance / numInstallments).toFixed(2))
      : 0;

  const creditSchedule = useMemo(() => {
    if (salesMode !== 'credit' || remainingBalance <= 0) return [];
    return Array.from({ length: numInstallments }, (_, i) => ({
      numeroCuota: i + 1,
      fechaVencimiento: customCuotaDates[i] || addDaysIso((i + 1) * 15),
      monto:
        i === numInstallments - 1
          ? Number(
              (remainingBalance - installmentAmount * (numInstallments - 1)).toFixed(2),
            )
          : installmentAmount,
    }));
  }, [salesMode, remainingBalance, numInstallments, installmentAmount, customCuotaDates]);

  const handleApplyPayment = () => {
    const monto = Number(currentPayMonto || remainingToPay);
    if (!Number.isFinite(monto) || monto <= 0) {
      showToast({
        title: 'Monto inválido',
        message: 'Ingresa un monto mayor a S/ 0.00.',
        variant: 'warning',
      });
      return;
    }
    setAppliedPayments((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        idMetodoPago: activeMethod.idMetodoPago,
        monto: monto.toFixed(2),
        referencia: isCashMethod ? '' : currentPayRef.trim(),
      },
    ]);
    setCurrentPayMonto('');
    setCurrentPayRef('');
  };

  const removeAppliedPayment = (id: string) => {
    setAppliedPayments((prev) => prev.filter((l) => l.id !== id));
  };

  const handleSaveNewCustomer = async () => {
    if (!newCustName.trim() || !newCustDocNum.trim()) {
      showToast({
        title: 'Campos obligatorios',
        message: 'Ingresa razón social y número de documento.',
        variant: 'warning',
      });
      return;
    }
    const clienteTipo =
      tiposEntidad.find((t) => t.nombre.toUpperCase().includes('CLIENTE')) ??
      tiposEntidad[0];
    setSavingCustomer(true);
    try {
      const created = await entidadesService.create({
        nombreRazonSocial: newCustName.trim(),
        tipoDocumento: newCustDocType,
        numeroDocumento: newCustDocNum.trim(),
        idEstado: ESTADO.ACTIVO_USUARIO,
        idTipoEntidad: clienteTipo?.idTipoEntidad ?? 1,
      });
      await queryClient.invalidateQueries({ queryKey: entidadKeys.all });
      setSelectedClient(created);
      setNewCustomerFormOpen(false);
      setNewCustName('');
      setNewCustDocNum('');
      setCustomerModalOpen(false);
      showToast({
        title: 'Cliente registrado',
        message: created.nombreRazonSocial,
      });
    } catch (err) {
      showToast({
        title: 'No se pudo crear cliente',
        message: err instanceof Error ? err.message : 'Verifica los datos',
        variant: 'error',
      });
    } finally {
      setSavingCustomer(false);
    }
  };

  const handleDispatchSale = async () => {
    if (items.length === 0) {
      showToast({
        title: 'Canasta vacía',
        message: 'Agrega al menos un producto para vender.',
        variant: 'warning',
      });
      return;
    }
    if (!activeClient) {
      showToast({
        title: 'Falta cliente',
        message: 'Selecciona o registra un cliente.',
        variant: 'warning',
      });
      return;
    }
    if (salesMode === 'credit' && isVariedClient) {
      showToast({
        title: 'Cliente requerido para crédito',
        message: 'Cambia "CLIENTES VARIOS" por un cliente registrado.',
        variant: 'warning',
      });
      return;
    }

    // Construir lista de pagos
    let pagosList: PagoRequest[] = [];
    if (salesMode === 'cash') {
      const pendingMonto = Number(currentPayMonto || 0);
      const extraLine: PagoRequest[] =
        Number.isFinite(pendingMonto) && pendingMonto > 0
          ? [
              {
                montoTotal: Number(pendingMonto.toFixed(2)),
                referenciaPago: isCashMethod
                  ? undefined
                  : currentPayRef.trim() || undefined,
                idMetodoPago: activeMethod.idMetodoPago,
              },
            ]
          : [];

      const appliedList: PagoRequest[] = appliedPayments.map((l) => ({
        montoTotal: Number(Number(l.monto).toFixed(2)),
        referenciaPago: l.referencia.trim() || undefined,
        idMetodoPago: l.idMetodoPago,
      }));

      const combined = [...appliedList, ...extraLine];

      if (combined.length === 0) {
        // Pago directo por el total con el método seleccionado en el combobox
        pagosList = [
          {
            montoTotal: total,
            referenciaPago: isCashMethod
              ? undefined
              : currentPayRef.trim() || undefined,
            idMetodoPago: activeMethod.idMetodoPago,
          },
        ];
      } else {
        const sum = combined.reduce((s, p) => s + p.montoTotal, 0);
        if (sum + 0.01 < total) {
          showToast({
            title: 'Saldo pendiente',
            message: `Faltan ${formatMoney(total - sum)} por cubrir.`,
            variant: 'warning',
          });
          return;
        }
        // El backend exige que la suma de pagos sea exactamente igual al total (sin vuelto)
        let restantePorAsignar = total;
        pagosList = combined
          .map((p) => {
            if (restantePorAsignar <= 0.001) return null;
            const asignado = Number(Math.min(p.montoTotal, restantePorAsignar).toFixed(2));
            restantePorAsignar = Number((restantePorAsignar - asignado).toFixed(2));
            return { ...p, montoTotal: asignado };
          })
          .filter((p): p is PagoRequest => p !== null && p.montoTotal > 0);
      }
    } else if (downPaymentNum > 0) {
      pagosList = [
        {
          montoTotal: downPaymentNum,
          referenciaPago: 'ADELANTO',
          idMetodoPago: availableMethods[0].idMetodoPago,
        },
      ];
    }

    const detallesVentasList = items.map((item) => ({
      cantidad: item.cantidad,
      precioUnitario: item.precioUnitario,
      descuentoProducto: item.descuentoProducto,
      subTotal: Number(
        Math.max(0, item.precioUnitario * item.cantidad - item.descuentoProducto).toFixed(2),
      ),
      idProducto: item.idProducto,
    }));

    const cuotasList =
      salesMode === 'credit'
        ? creditSchedule.map((c) => ({
            numeroCuota: c.numeroCuota,
            fechaVencimiento: c.fechaVencimiento,
            monto: c.monto,
            idEstadoCuota: ESTADO.CUOTA_PENDIENTE,
          }))
        : [];

    const itemsSnapshot = [...items];
    const totalSnapshot = total;
    const subtotalSnapshot = baseImponible;
    const igvSnapshot = igv;
    const descuentoGlobalSnapshot = descuentoGlobal;

    const conditionLabel =
      salesMode === 'cash'
        ? pagosList.length > 1
          ? `Pago Mixto (${pagosList.length} métodos)`
          : `Al Contado (${
              availableMethods.find((m) => m.idMetodoPago === pagosList[0].idMetodoPago)
                ?.nombre ?? 'Efectivo'
            })`
        : `A Crédito (${numInstallments} cuotas)`;

    try {
      const venta = await crearVenta.mutateAsync({
        tipoComprobante: receiptType === 'Nota Venta' ? 'Boleta' : receiptType,
        total,
        subtotal: baseImponible,
        descuentoGlobal,
        idCliente: activeClient.idEntidad,
        idEstadoVenta:
          salesMode === 'cash' ? ESTADO.VENTA_PAGADO : ESTADO.VENTA_CREDITO,
        idUsuario,
        detallesVentasList,
        pagosList,
        cuotasList,
      });

      setTicketData({
        venta,
        itemsSnapshot,
        totalSnapshot,
        subtotalSnapshot,
        igvSnapshot,
        descuentoGlobalSnapshot,
        conditionLabel,
        schedule: creditSchedule,
      });
      clearCart();
      setItemDiscountModes({});
      setItemDiscountRaw({});
      setDescuentoGlobalInput('');
      setAppliedPayments([]);
      setCurrentPayMonto('');
      setCurrentPayRef('');
    } catch (err) {
      showToast({
        title: 'Error al registrar venta',
        message: err instanceof Error ? err.message : 'Intenta nuevamente',
        variant: 'error',
      });
    }
  };

  return (
    <View style={{ paddingTop: insets.top }} className="flex-1 bg-[#F8F9FA]">
      <ToastBanner toast={toast} />

      <ScrollView
        contentContainerStyle={{ padding: 14, paddingBottom: 28, gap: 12 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader
          title="Venta en Mostrador"
          subtitle="Despacho ágil y facturación electrónica"
          rightBadge={
            <View className="rounded-md border border-slate-200 bg-white px-2 py-1">
              <Text className="font-mono text-[10px] text-slate-600">Caja 01</Text>
            </View>
          }
        />

        {/* Buscador + Escáner */}
        <View className="gap-1.5">
          <View className="flex-row items-center gap-2">
            <View className="flex-1 flex-row items-center rounded-xl border border-slate-200 bg-white px-3 py-1.5">
              <Search size={14} color="#94A3B8" />
              <TextInput
                value={searchText}
                onChangeText={setSearchText}
                placeholder="Buscar producto o código..."
                placeholderTextColor="#94A3B8"
                className="ml-2 flex-1 text-xs text-slate-800"
              />
              {searchText.length > 0 && (
                <Pressable onPress={() => setSearchText('')}>
                  <X size={14} color="#94A3B8" />
                </Pressable>
              )}
            </View>
            <Pressable
              onPress={async () => {
                if (!permission?.granted) {
                  const res = await requestPermission();
                  if (!res.granted) {
                    showToast({
                      title: 'Permiso de cámara denegado',
                      message: 'Habilita la cámara para escanear códigos.',
                      variant: 'warning',
                    });
                    return;
                  }
                }
                setScannerOpen(true);
              }}
              className="h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white active:opacity-75"
            >
              <ScanBarcode size={16} color="#334155" />
            </Pressable>
          </View>

          {filteredProducts.length > 0 && (
            <View className="rounded-xl border border-slate-200 bg-white p-1.5">
              {filteredProducts.map((prod) => (
                <Pressable
                  key={prod.idProducto}
                  onPress={() => {
                    if (prod.stock <= 0) {
                      showToast({
                        title: 'Sin stock',
                        message: prod.nombreDescripcion,
                        variant: 'warning',
                      });
                      return;
                    }
                    addItem(prod, 'precioVenta', 1, 0);
                    setSearchText('');
                  }}
                  className="flex-row items-center justify-between rounded-lg px-2.5 py-2 active:bg-slate-50"
                >
                  <View className="min-w-0 flex-1 pr-2">
                    <Text className="text-xs font-semibold text-slate-800" numberOfLines={1}>
                      {prod.nombreDescripcion}
                    </Text>
                    <Text className="font-mono text-[10px] text-slate-500">
                      Stock: {prod.stock} · {prod.codigoUnico}
                    </Text>
                  </View>
                  <Text className="font-mono text-xs font-bold text-blue-600">
                    {formatMoney(prod.precioVenta)}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        {/* 1. Selector de Cliente */}
        <View className="gap-2 rounded-2xl border border-slate-200 bg-white p-2.5">
          <View className="flex-row items-center justify-between">
            <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
              <View className="h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-slate-100">
                <UserCircle size={18} color="#475569" />
              </View>
              <View className="min-w-0 flex-1">
                <View className="flex-row items-center gap-1">
                  <Text className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Cliente:
                  </Text>
                  <Text className="flex-1 text-xs font-bold text-slate-800" numberOfLines={1}>
                    {activeClient?.nombreRazonSocial ?? 'CLIENTES VARIOS'}
                  </Text>
                </View>
                <Text className="font-mono text-[10px] text-slate-500">
                  Doc: {activeClient?.numeroDocumento ?? '00000000'}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => setCustomerModalOpen(true)}
              className="flex-row items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 active:opacity-80"
            >
              <ArrowLeftRight size={11} color="#2563EB" />
              <Text className="text-[10px] font-semibold text-blue-600">Cambiar</Text>
            </Pressable>
          </View>

          {salesMode === 'credit' && isVariedClient && (
            <View className="flex-row items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 p-2">
              <AlertTriangle size={13} color="#D97706" />
              <Text className="flex-1 text-[10px] leading-tight text-amber-800">
                Venta a crédito requiere cliente registrado. Pulse "Cambiar" para asociar un
                cliente con RUC o DNI.
              </Text>
            </View>
          )}
        </View>

        {/* 2. Tipo de Comprobante + Serie Real */}
        <View className="gap-1.5 rounded-2xl border border-slate-200 bg-white p-2.5">
          <View className="flex-row items-center justify-between">
            <Text className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Tipo de Comprobante
            </Text>
            <View className="flex-row items-center gap-1">
              <Text className="text-[9px] text-slate-400">Serie:</Text>
              <Text className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-700">
                {seriesHint}
              </Text>
            </View>
          </View>
          <View className="flex-row items-center gap-1 rounded-xl bg-slate-100 p-1">
            {(['Boleta', 'Factura', 'Nota Venta'] as ReceiptType[]).map((type) => {
              const active = receiptType === type;
              return (
                <Pressable
                  key={type}
                  onPress={() => setReceiptType(type)}
                  className={`flex-1 items-center rounded-lg border py-1.5 ${
                    active
                      ? 'border-slate-200 bg-white'
                      : 'border-transparent bg-transparent'
                  }`}
                >
                  <Text
                    className={`text-[11px] ${
                      active ? 'font-semibold text-slate-800' : 'font-medium text-slate-500'
                    }`}
                  >
                    {type}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Canasta con Selector de 3 Precios + Descuento por Producto */}
        <View className="gap-1.5">
          <View className="flex-row items-center justify-between px-0.5">
            <Text className="text-xs font-semibold text-slate-700">Productos en Canasta</Text>
            <Text className="text-[10px] text-slate-500">
              {items.length} {items.length === 1 ? 'ítem' : 'ítems'}
            </Text>
          </View>

          {items.length === 0 ? (
            <View className="items-center rounded-xl border border-dashed border-slate-200 bg-white p-4">
              <Text className="text-xs text-slate-500">
                Busca un producto arriba o escanea su código para agregarlo.
              </Text>
            </View>
          ) : (
            items.map((item) => {
              const prod = productosMap.get(item.idProducto);
              const lineTotal = Math.max(
                0,
                item.precioUnitario * item.cantidad - item.descuentoProducto,
              );
              return (
                <View
                  key={item.idProducto}
                  className="gap-2 rounded-xl border border-slate-200 bg-white p-2.5"
                >
                  <View className="flex-row items-center justify-between">
                    <View className="min-w-0 flex-1 pr-2">
                      <Text className="text-xs font-semibold text-slate-800" numberOfLines={1}>
                        {item.nombreDescripcion}
                      </Text>
                      <Text className="font-mono text-[10px] text-slate-500">
                        {formatMoney(item.precioUnitario)} c/u · Stock: {item.stock}
                      </Text>
                    </View>

                    <View className="flex-row items-center gap-2">
                      <View className="flex-row items-center rounded-lg border border-slate-200 bg-slate-50">
                        <Pressable
                          onPress={() =>
                            item.cantidad > 1
                              ? updateItem(item.idProducto, { cantidad: item.cantidad - 1 })
                              : removeItem(item.idProducto)
                          }
                          className="px-2 py-1"
                        >
                          <Minus size={12} color="#475569" />
                        </Pressable>
                        <Text className="px-1.5 font-mono text-xs font-bold text-slate-800">
                          {item.cantidad}
                        </Text>
                        <Pressable
                          onPress={() =>
                            updateItem(item.idProducto, { cantidad: item.cantidad + 1 })
                          }
                          className="px-2 py-1"
                        >
                          <Plus size={12} color="#475569" />
                        </Pressable>
                      </View>

                      <Text className="w-16 text-right font-mono text-xs font-bold text-slate-900">
                        {formatMoney(lineTotal)}
                      </Text>

                      <Pressable onPress={() => removeItem(item.idProducto)}>
                        <Trash2 size={14} color="#94A3B8" />
                      </Pressable>
                    </View>
                  </View>

                  {/* Selector de Tipo de Precio (Público / Mayorista / Distribuidor) + Descuento Producto */}
                  <View className="flex-row items-center justify-between gap-2 border-t border-slate-100 pt-1.5">
                    <View className="flex-1 flex-row gap-1">
                      {PRICE_OPTIONS.map(({ key, label }) => {
                        const priceVal = Number(prod?.[key] ?? item.precioUnitario);
                        const selected = item.tipoPrecio === key;
                        return (
                          <Pressable
                            key={key}
                            onPress={() =>
                              updateItem(item.idProducto, {
                                tipoPrecio: key,
                                precioUnitario: priceVal > 0 ? priceVal : item.precioUnitario,
                              })
                            }
                            className={`rounded-md border px-1.5 py-0.5 ${
                              selected
                                ? 'border-blue-600 bg-blue-50'
                                : 'border-slate-200 bg-slate-50'
                            }`}
                          >
                            <Text
                              className={`text-[9px] ${
                                selected
                                  ? 'font-bold text-blue-700'
                                  : 'font-medium text-slate-600'
                              }`}
                            >
                              {label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    <View className="flex-row items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5">
                      <Pressable
                        onPress={() => {
                          const currentMode = itemDiscountModes[item.idProducto] ?? 'S/';
                          const nextMode = currentMode === 'S/' ? '%' : 'S/';
                          setItemDiscountModes((prev) => ({
                            ...prev,
                            [item.idProducto]: nextMode,
                          }));
                          const raw = Number(itemDiscountRaw[item.idProducto] || 0);
                          const gross = item.precioUnitario * item.cantidad;
                          const solDiscount =
                            nextMode === '%'
                              ? Number(((gross * Math.min(100, Math.max(0, raw))) / 100).toFixed(2))
                              : Math.max(0, raw);
                          updateItem(item.idProducto, {
                            descuentoProducto: Number.isFinite(solDiscount) ? solDiscount : 0,
                          });
                        }}
                        className="rounded border border-slate-300 bg-white px-1.5 py-0.5"
                      >
                        <Text className="text-[9px] font-bold text-blue-700">
                          {itemDiscountModes[item.idProducto] ?? 'S/'}
                        </Text>
                      </Pressable>
                      <TextInput
                        value={
                          itemDiscountRaw[item.idProducto] ??
                          (item.descuentoProducto > 0 ? String(item.descuentoProducto) : '')
                        }
                        onChangeText={(txt) => {
                          setItemDiscountRaw((prev) => ({ ...prev, [item.idProducto]: txt }));
                          const val = Math.max(0, Number(txt || 0));
                          const mode = itemDiscountModes[item.idProducto] ?? 'S/';
                          const gross = item.precioUnitario * item.cantidad;
                          const solDiscount =
                            mode === '%'
                              ? Number(((gross * Math.min(100, val)) / 100).toFixed(2))
                              : val;
                          updateItem(item.idProducto, {
                            descuentoProducto: Number.isFinite(solDiscount) ? solDiscount : 0,
                          });
                        }}
                        keyboardType="decimal-pad"
                        placeholder="0"
                        className="w-10 text-right font-mono text-[10px] font-semibold text-slate-800"
                      />
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* 3. Al Contado / A Crédito */}
        <View className="flex-row items-center gap-1 rounded-xl bg-slate-200/80 p-1">
          <Pressable
            onPress={() => setSalesMode('cash')}
            className={`flex-1 items-center rounded-lg border py-1.5 ${
              salesMode === 'cash'
                ? 'border-slate-200 bg-white'
                : 'border-transparent bg-transparent'
            }`}
          >
            <Text
              className={`text-xs ${
                salesMode === 'cash' ? 'font-semibold text-slate-800' : 'font-medium text-slate-600'
              }`}
            >
              Al Contado
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSalesMode('credit')}
            className={`flex-1 items-center rounded-lg border py-1.5 ${
              salesMode === 'credit'
                ? 'border-slate-200 bg-white'
                : 'border-transparent bg-transparent'
            }`}
          >
            <Text
              className={`text-xs ${
                salesMode === 'credit'
                  ? 'font-semibold text-slate-800'
                  : 'font-medium text-slate-600'
              }`}
            >
              A Crédito
            </Text>
          </Pressable>
        </View>

        {salesMode === 'cash' ? (
          <View className="gap-2.5 rounded-2xl border border-slate-200 bg-white p-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Cobro en Caja
              </Text>
              <View className="flex-row items-center gap-1">
                <ShieldCheck size={12} color="#059669" />
                <Text className="font-mono text-[10px] font-semibold text-slate-700">
                  {appliedPayments.length > 0
                    ? `Resta: ${formatMoney(remainingToPay)}`
                    : 'Pago inmediato'}
                </Text>
              </View>
            </View>

            {/* Pagos ya aplicados (lista compacta) */}
            {appliedPayments.length > 0 && (
              <View className="gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2">
                {appliedPayments.map((p) => {
                  const mName =
                    availableMethods.find((m) => m.idMetodoPago === p.idMetodoPago)
                      ?.nombre ?? 'Pago';
                  return (
                    <View
                      key={p.id}
                      className="flex-row items-center justify-between rounded-lg bg-white px-2.5 py-1.5"
                    >
                      <View className="flex-1 pr-2">
                        <Text className="text-xs font-semibold text-slate-800">
                          {mName}
                          {p.referencia ? ` · ${p.referencia}` : ''}
                        </Text>
                      </View>
                      <View className="flex-row items-center gap-2">
                        <Text className="font-mono text-xs font-bold text-emerald-700">
                          {formatMoney(Number(p.monto))}
                        </Text>
                        <Pressable onPress={() => removeAppliedPayment(p.id)}>
                          <X size={13} color="#94A3B8" />
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            {/* Combobox de método + monto + botón Agregar */}
            <View className="gap-2">
              <Pressable
                onPress={() => setMethodPickerOpen(true)}
                className="flex-row items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
              >
                <View>
                  <Text className="text-[9px] font-semibold uppercase text-slate-400">
                    Método de Pago
                  </Text>
                  <Text className="text-xs font-bold text-slate-800">
                    {activeMethod.nombre}
                  </Text>
                </View>
                <ChevronDown size={16} color="#64748B" />
              </Pressable>

              <View className="flex-row items-center gap-2">
                <View className="flex-1 flex-row items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  <Text className="mr-1 text-xs font-bold text-slate-400">S/</Text>
                  <TextInput
                    value={currentPayMonto}
                    onChangeText={setCurrentPayMonto}
                    keyboardType="decimal-pad"
                    placeholder={remainingToPay.toFixed(2)}
                    className="flex-1 font-mono text-xs font-bold text-slate-900"
                  />
                </View>

                <Pressable
                  onPress={handleApplyPayment}
                  className="flex-row items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 active:opacity-80"
                >
                  <Plus size={13} color="#2563EB" />
                  <Text className="text-xs font-semibold text-blue-700">Aplicar</Text>
                </Pressable>
              </View>

              {!isCashMethod && (
                <TextInput
                  value={currentPayRef}
                  onChangeText={setCurrentPayRef}
                  placeholder={`N° operación / referencia (${activeMethod.nombre})`}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-800"
                />
              )}

              {(totalPagosAplicados > 0 || currentMontoNum > 0) && (
                <View className="flex-row items-center justify-between px-1">
                  <Text className="text-[10px] text-slate-500">
                    {paymentDiff >= 0 ? 'Vuelto a entregar:' : 'Falta por pagar:'}
                  </Text>
                  <Text
                    className={`font-mono text-xs font-bold ${
                      paymentDiff >= 0 ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  >
                    {formatMoney(Math.abs(paymentDiff))}
                  </Text>
                </View>
              )}
            </View>
          </View>
        ) : (
          <View className="gap-2.5 rounded-2xl border border-slate-200 bg-white p-3">
            <View className="flex-row items-center justify-between border-b border-slate-100 pb-1.5">
              <View className="flex-row items-center gap-1.5">
                <Calendar size={13} color="#2563EB" />
                <Text className="text-xs font-bold text-slate-800">
                  Plan de Financiamiento a Crédito
                </Text>
              </View>
              <View className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5">
                <Text className="text-[10px] font-medium text-blue-600">0% Interés</Text>
              </View>
            </View>

            <View className="gap-1">
              <Text className="text-[10px] font-medium text-slate-600">
                Pago Inicial / Adelanto (opcional)
              </Text>
              <View className="flex-row items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
                <Text className="mr-1.5 text-xs font-bold text-slate-400">S/</Text>
                <TextInput
                  value={downPayment}
                  onChangeText={setDownPayment}
                  keyboardType="decimal-pad"
                  className="flex-1 font-mono text-xs font-semibold text-slate-800"
                />
              </View>
              <View className="flex-row gap-1.5 pt-0.5">
                {[0.2, 0.3, 0.5].map((pct) => (
                  <Pressable
                    key={pct}
                    onPress={() => setDownPayment((total * pct).toFixed(2))}
                    className="flex-1 items-center rounded-lg bg-slate-100 py-1 active:opacity-80"
                  >
                    <Text className="text-[10px] font-medium text-slate-700">
                      {Math.round(pct * 100)}%
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View className="gap-1">
              <Text className="text-[10px] font-medium text-slate-600">Número de cuotas</Text>
              <View className="flex-row gap-2">
                {([2, 3] as const).map((n) => (
                  <Pressable
                    key={n}
                    onPress={() => setNumInstallments(n)}
                    className={`flex-1 items-center rounded-xl border py-1.5 ${
                      numInstallments === n
                        ? 'border-blue-600 bg-blue-50'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <Text
                      className={`text-xs ${
                        numInstallments === n
                          ? 'font-semibold text-blue-700'
                          : 'font-medium text-slate-600'
                      }`}
                    >
                      {n} Cuotas quincenales
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View className="gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <View className="flex-row items-center justify-between">
                <Text className="text-[10px] font-medium text-slate-500">
                  Cronograma y Fechas de Pago (AAAA-MM-DD)
                </Text>
                <Text className="font-mono text-[10px] font-semibold text-slate-700">
                  Saldo: {formatMoney(remainingBalance)}
                </Text>
              </View>
              {creditSchedule.map((c, idx) => (
                <View
                  key={c.numeroCuota}
                  className="flex-row items-center justify-between gap-2 rounded-lg bg-white px-2 py-1.5"
                >
                  <Text className="text-[11px] font-semibold text-slate-700">
                    Cuota {c.numeroCuota}
                  </Text>
                  <TextInput
                    value={customCuotaDates[idx] ?? c.fechaVencimiento}
                    onChangeText={(txt) =>
                      setCustomCuotaDates((prev) =>
                        prev.map((d, i) => (i === idx ? txt : d)),
                      )
                    }
                    placeholder="2026-12-31"
                    className="w-28 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-center font-mono text-[11px] text-slate-800"
                  />
                  <Text className="w-20 text-right font-mono text-[11px] font-bold text-slate-900">
                    {formatMoney(c.monto)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Totales + Descuento Global */}
        <View className="gap-1.5 rounded-2xl border border-slate-200 bg-white p-3">
          <View className="flex-row justify-between">
            <Text className="text-xs text-slate-500">Subtotal ítems:</Text>
            <Text className="font-mono text-xs text-slate-700">
              {formatMoney(subtotalBruto)}
            </Text>
          </View>
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-xs text-slate-500">
              Descuento global{descuentoGlobal > 0 ? ` (-${formatMoney(descuentoGlobal)})` : ''}:
            </Text>
            <View className="flex-row items-center gap-1">
              <Pressable
                onPress={() => {
                  const nextMode = globalDiscountMode === 'S/' ? '%' : 'S/';
                  setGlobalDiscountMode(nextMode);
                  const raw = Math.max(0, Number(descuentoGlobalInput || 0));
                  const sol =
                    nextMode === '%'
                      ? Number(((subtotalBruto * Math.min(100, raw)) / 100).toFixed(2))
                      : raw;
                  setDescuentoGlobal(Number.isFinite(sol) ? sol : 0);
                }}
                className="rounded-lg border border-slate-300 bg-slate-100 px-2 py-1"
              >
                <Text className="text-[10px] font-bold text-blue-700">
                  {globalDiscountMode}
                </Text>
              </Pressable>
              <TextInput
                value={descuentoGlobalInput}
                onChangeText={(txt) => {
                  setDescuentoGlobalInput(txt);
                  const val = Math.max(0, Number(txt || 0));
                  const sol =
                    globalDiscountMode === '%'
                      ? Number(((subtotalBruto * Math.min(100, val)) / 100).toFixed(2))
                      : val;
                  setDescuentoGlobal(Number.isFinite(sol) ? sol : 0);
                }}
                keyboardType="decimal-pad"
                placeholder="0.00"
                className="w-20 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-right font-mono text-xs font-semibold text-slate-800"
              />
            </View>
          </View>
          <View className="flex-row justify-between">
            <Text className="text-xs text-slate-500">Op. Gravada:</Text>
            <Text className="font-mono text-xs text-slate-700">
              {formatMoney(baseImponible)}
            </Text>
          </View>
          <View className="flex-row justify-between">
            <Text className="text-xs text-slate-500">IGV (18%):</Text>
            <Text className="font-mono text-xs text-slate-700">{formatMoney(igv)}</Text>
          </View>
          {salesMode === 'credit' && (
            <View className="flex-row justify-between">
              <Text className="text-xs font-medium text-emerald-700">Adelanto hoy:</Text>
              <Text className="font-mono text-xs font-bold text-emerald-700">
                {formatMoney(downPaymentNum)}
              </Text>
            </View>
          )}
          <View className="flex-row items-center justify-between border-t border-slate-100 pt-1.5">
            <Text className="text-xs font-bold text-slate-800">Total a Pagar</Text>
            <Text className="font-mono text-sm font-bold text-slate-900">
              {formatMoney(total)}
            </Text>
          </View>
        </View>

        <Pressable
          disabled={crearVenta.isPending}
          onPress={handleDispatchSale}
          className="flex-row items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 active:opacity-85 disabled:opacity-60"
        >
          {crearVenta.isPending ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Printer size={15} color="#FFFFFF" />
          )}
          <Text className="text-xs font-medium text-white">Procesar y Despachar</Text>
        </Pressable>
      </ScrollView>

      {/* Modal Combobox Método de Pago */}
      <Modal
        visible={methodPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMethodPickerOpen(false)}
      >
        <View className="flex-1 justify-end bg-slate-900/40">
          <View className="gap-2 rounded-t-3xl border-t border-slate-200 bg-white p-4">
            <View className="mx-auto h-1 w-10 rounded-full bg-slate-300" />
            <View className="flex-row items-center justify-between border-b border-slate-100 pb-2">
              <Text className="text-sm font-bold text-slate-900">
                Seleccionar Método de Pago
              </Text>
              <Pressable
                onPress={() => setMethodPickerOpen(false)}
                className="h-7 w-7 items-center justify-center rounded-full bg-slate-100"
              >
                <X size={14} color="#64748B" />
              </Pressable>
            </View>
            {availableMethods.map((m) => {
              const selected = m.idMetodoPago === activeMethod.idMetodoPago;
              return (
                <Pressable
                  key={m.idMetodoPago}
                  onPress={() => {
                    setSelectedMetodoId(m.idMetodoPago);
                    setMethodPickerOpen(false);
                  }}
                  className={`flex-row items-center justify-between rounded-xl border px-3.5 py-3 ${
                    selected
                      ? 'border-blue-600 bg-blue-50'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <Text
                    className={`text-xs ${
                      selected ? 'font-bold text-blue-700' : 'font-medium text-slate-800'
                    }`}
                  >
                    {m.nombre}
                  </Text>
                  {selected && (
                    <Text className="text-[10px] font-semibold text-blue-600">
                      Seleccionado
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>

      {/* Modal Escáner de Código de Barras / QR mejorado */}
      <Modal
        visible={scannerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setScannerOpen(false)}
      >
        <View className="flex-1 justify-end bg-slate-900/60">
          <View className="gap-3 rounded-t-3xl border-t border-slate-200 bg-white p-4">
            <View className="mx-auto h-1 w-10 rounded-full bg-slate-300" />
            <View className="flex-row items-center justify-between border-b border-slate-100 pb-2">
              <View>
                <Text className="text-sm font-bold text-slate-900">
                  Escanear Producto
                </Text>
                <Text className="text-[10px] text-slate-500">
                  Alinea el código de barras o QR dentro del recuadro
                </Text>
              </View>
              <View className="flex-row items-center gap-2">
                <Pressable
                  onPress={() => setScannerTorch((v) => !v)}
                  className={`h-8 w-8 items-center justify-center rounded-full border ${
                    scannerTorch
                      ? 'border-blue-600 bg-blue-50'
                      : 'border-slate-200 bg-slate-100'
                  }`}
                >
                  <Zap size={14} color={scannerTorch ? '#2563EB' : '#475569'} />
                </Pressable>
                <Pressable
                  onPress={() => setScannerOpen(false)}
                  className="h-8 w-8 items-center justify-center rounded-full bg-slate-100"
                >
                  <X size={15} color="#64748B" />
                </Pressable>
              </View>
            </View>

            <View className="relative h-72 overflow-hidden rounded-2xl border border-slate-200 bg-slate-950">
              <CameraView
                style={{ flex: 1 }}
                facing="back"
                enableTorch={scannerTorch}
                barcodeScannerSettings={{
                  barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'qr'],
                }}
                onBarcodeScanned={({ data }) => {
                  if (!data) return;
                  setScannerOpen(false);
                  const code = data.trim().toLowerCase();
                  const match = productos.find(
                    (p) =>
                      (p.codigoBarras ?? '').toLowerCase() === code ||
                      p.codigoUnico.toLowerCase() === code,
                  );
                  if (!match) {
                    showToast({
                      title: 'Código no encontrado',
                      message: `No existe producto con código ${data}`,
                      variant: 'warning',
                    });
                    return;
                  }
                  if (match.stock <= 0) {
                    showToast({
                      title: 'Sin stock',
                      message: match.nombreDescripcion,
                      variant: 'warning',
                    });
                    return;
                  }
                  addItem(match, 'precioVenta', 1, 0);
                  showToast({
                    title: 'Producto agregado',
                    message: match.nombreDescripcion,
                  });
                }}
              />
              {/* Retícula visual centrada */}
              <View className="pointer-events-none absolute inset-0 items-center justify-center">
                <View className="relative h-36 w-56 rounded-xl border border-white/40 bg-white/5">
                  <View className="absolute -left-0.5 -top-0.5 h-5 w-5 rounded-tl-lg border-l-4 border-t-4 border-blue-500" />
                  <View className="absolute -right-0.5 -top-0.5 h-5 w-5 rounded-tr-lg border-r-4 border-t-4 border-blue-500" />
                  <View className="absolute -bottom-0.5 -left-0.5 h-5 w-5 rounded-bl-lg border-b-4 border-l-4 border-blue-500" />
                  <View className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-br-lg border-b-4 border-r-4 border-blue-500" />
                </View>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Selector y Creación de Clientes */}
      <Modal
        visible={customerModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCustomerModalOpen(false)}
      >
        <View className="flex-1 justify-end bg-slate-900/40">
          <View className="max-h-[85%] gap-3 rounded-t-3xl border-t border-slate-200 bg-white p-4">
            <View className="mx-auto h-1 w-10 rounded-full bg-slate-300" />
            <View className="flex-row items-center justify-between border-b border-slate-100 pb-2">
              <View>
                <Text className="text-sm font-bold text-slate-900">
                  Asignar Cliente a la Venta
                </Text>
                <Text className="text-[10px] text-slate-500">
                  Seleccione un cliente o registre uno nuevo
                </Text>
              </View>
              <Pressable
                onPress={() => setCustomerModalOpen(false)}
                className="h-7 w-7 items-center justify-center rounded-full bg-slate-100"
              >
                <X size={14} color="#64748B" />
              </Pressable>
            </View>

            <View className="flex-row items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
              <Search size={13} color="#94A3B8" />
              <TextInput
                value={customerSearch}
                onChangeText={setCustomerSearch}
                placeholder="Buscar cliente por nombre o RUC/DNI..."
                className="ml-2 flex-1 text-xs text-slate-800"
              />
            </View>

            <View className="flex-row items-center justify-between">
              <Text className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Clientes Disponibles
              </Text>
              <Pressable onPress={() => setNewCustomerFormOpen((v) => !v)}>
                <Text className="text-[11px] font-bold text-blue-600">+ Nuevo Cliente</Text>
              </Pressable>
            </View>

            {newCustomerFormOpen && (
              <View className="gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                <TextInput
                  value={newCustName}
                  onChangeText={setNewCustName}
                  placeholder="Nombre / Razón Social *"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                />
                <View className="flex-row gap-2">
                  <View className="flex-row gap-1">
                    {(['RUC', 'DNI'] as const).map((t) => (
                      <Pressable
                        key={t}
                        onPress={() => setNewCustDocType(t)}
                        className={`rounded-lg border px-2.5 py-1.5 ${
                          newCustDocType === t
                            ? 'border-blue-600 bg-blue-50'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <Text className="text-xs font-semibold text-slate-700">{t}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <TextInput
                    value={newCustDocNum}
                    onChangeText={setNewCustDocNum}
                    placeholder="N° Documento *"
                    keyboardType="number-pad"
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800"
                  />
                </View>
                <Pressable
                  disabled={savingCustomer}
                  onPress={handleSaveNewCustomer}
                  className="items-center rounded-lg bg-blue-600 py-2 disabled:opacity-60"
                >
                  <Text className="text-xs font-medium text-white">
                    {savingCustomer ? 'Guardando...' : 'Guardar y Seleccionar'}
                  </Text>
                </Pressable>
              </View>
            )}

            <ScrollView className="max-h-60" contentContainerStyle={{ gap: 6 }}>
              {filteredClients.map((client) => (
                <Pressable
                  key={client.idEntidad}
                  onPress={() => {
                    setSelectedClient(client);
                    setCustomerModalOpen(false);
                  }}
                  className="flex-row items-center justify-between rounded-xl border border-slate-200 bg-white p-2.5 active:bg-slate-50"
                >
                  <View className="min-w-0 flex-1 pr-2">
                    <Text className="text-xs font-bold text-slate-800" numberOfLines={1}>
                      {client.nombreRazonSocial}
                    </Text>
                    <Text className="font-mono text-[10px] text-slate-500">
                      {client.tipoDocumento ?? 'DOC'}: {client.numeroDocumento ?? '—'}
                    </Text>
                  </View>
                  <Text className="text-[10px] font-semibold text-blue-600">Elegir</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal Ticket / Comprobante Emitido */}
      <Modal
        visible={ticketData !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setTicketData(null)}
      >
        {ticketData && (
          <View className="flex-1 items-center justify-center bg-slate-900/40 p-4">
            <ScrollView
              className="max-h-[90%] w-full max-w-[350px] rounded-2xl border border-slate-200 bg-white p-4"
              contentContainerStyle={{ gap: 10 }}
            >
              <View className="items-center border-b-2 border-dashed border-slate-300 pb-2.5">
                <View className="mb-1 h-8 w-8 items-center justify-center rounded-full border border-blue-200 bg-blue-50">
                  <Receipt size={16} color="#2563EB" />
                </View>
                <Text className="text-sm font-extrabold text-slate-900">
                  SOLDA-MASTER E.I.R.L.
                </Text>
                <Text className="font-mono text-[10px] text-slate-600">RUC: 20601234567</Text>
                <Text className="text-[9px] text-slate-500">
                  Av. Los Conquistadores 450, Chiclayo
                </Text>
                <View className="mt-1 rounded bg-slate-100 px-2 py-0.5">
                  <Text className="font-mono text-[11px] font-bold text-slate-900">
                    {ticketData.venta.tipoComprobante?.toUpperCase()}{' '}
                    {ticketData.venta.serieCorrelativa}
                  </Text>
                </View>
              </View>

              <View className="gap-0.5 border-b border-dashed border-slate-200 pb-2">
                <View className="flex-row justify-between">
                  <Text className="text-[10px] text-slate-600">Cliente:</Text>
                  <Text className="text-[10px] font-bold text-slate-800">
                    {ticketData.venta.idCliente?.nombreRazonSocial ??
                      activeClient?.nombreRazonSocial}
                  </Text>
                </View>
                <View className="flex-row justify-between">
                  <Text className="text-[10px] text-slate-600">Condición:</Text>
                  <Text className="text-[10px] font-bold text-blue-600">
                    {ticketData.conditionLabel}
                  </Text>
                </View>
              </View>

              <View className="gap-1 border-b border-dashed border-slate-200 pb-2">
                {ticketData.itemsSnapshot.map((it) => (
                  <View key={it.idProducto} className="flex-row justify-between">
                    <Text className="flex-1 text-[11px] text-slate-700" numberOfLines={1}>
                      {it.cantidad}x {it.nombreDescripcion}
                    </Text>
                    <Text className="font-mono text-[11px] font-semibold text-slate-900">
                      {formatMoney(
                        Math.max(0, it.precioUnitario * it.cantidad - it.descuentoProducto),
                      )}
                    </Text>
                  </View>
                ))}
              </View>

              <View className="gap-0.5 border-b border-dashed border-slate-200 pb-2">
                <View className="flex-row justify-between">
                  <Text className="font-mono text-[10px] text-slate-500">Op. Gravada:</Text>
                  <Text className="font-mono text-[10px] text-slate-700">
                    {formatMoney(ticketData.subtotalSnapshot)}
                  </Text>
                </View>
                <View className="flex-row justify-between">
                  <Text className="font-mono text-[10px] text-slate-500">I.G.V. (18%):</Text>
                  <Text className="font-mono text-[10px] text-slate-700">
                    {formatMoney(ticketData.igvSnapshot)}
                  </Text>
                </View>
                <View className="flex-row justify-between pt-0.5">
                  <Text className="font-mono text-sm font-bold text-slate-900">TOTAL:</Text>
                  <Text className="font-mono text-sm font-bold text-blue-600">
                    {formatMoney(ticketData.totalSnapshot)}
                  </Text>
                </View>
              </View>

              {ticketData.schedule.length > 0 && (
                <View className="gap-0.5 rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <Text className="text-[9px] font-bold uppercase text-slate-700">
                    Cronograma de Pagos (Crédito)
                  </Text>
                  {ticketData.schedule.map((c) => (
                    <View key={c.numeroCuota} className="flex-row justify-between">
                      <Text className="text-[10px] text-slate-600">
                        Cuota {c.numeroCuota} · {c.fechaVencimiento}
                      </Text>
                      <Text className="font-mono text-[10px] font-bold text-slate-800">
                        {formatMoney(c.monto)}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              <View className="gap-1.5 border-t border-slate-200 pt-2">
                <View className="flex-row gap-2">
                  <Pressable
                    disabled={generatingPdf}
                    onPress={async () => {
                      setGeneratingPdf(true);
                      try {
                        await printTicketPdf({
                          venta: ticketData.venta,
                          clienteNombre:
                            ticketData.venta.idCliente?.nombreRazonSocial ??
                            activeClient?.nombreRazonSocial ??
                            'CLIENTES VARIOS',
                          clienteDoc:
                            ticketData.venta.idCliente?.numeroDocumento ??
                            activeClient?.numeroDocumento ??
                            '00000000',
                          items: ticketData.itemsSnapshot,
                          subtotal: ticketData.subtotalSnapshot,
                          igv: ticketData.igvSnapshot,
                          total: ticketData.totalSnapshot,
                          descuentoGlobal: ticketData.descuentoGlobalSnapshot,
                          conditionLabel: ticketData.conditionLabel,
                          schedule: ticketData.schedule,
                        });
                      } catch (err) {
                        showToast({
                          title: 'Error al generar PDF',
                          message: err instanceof Error ? err.message : 'Intenta nuevamente',
                          variant: 'error',
                        });
                      } finally {
                        setGeneratingPdf(false);
                      }
                    }}
                    className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 py-2.5 disabled:opacity-60"
                  >
                    <Printer size={13} color="#BE123C" />
                    <Text className="text-xs font-semibold text-rose-700">
                      PDF / Imprimir
                    </Text>
                  </Pressable>
                  <Pressable
                    disabled={generatingPdf}
                    onPress={async () => {
                      setGeneratingPdf(true);
                      try {
                        await shareTicketPdf({
                          venta: ticketData.venta,
                          clienteNombre:
                            ticketData.venta.idCliente?.nombreRazonSocial ??
                            activeClient?.nombreRazonSocial ??
                            'CLIENTES VARIOS',
                          clienteDoc:
                            ticketData.venta.idCliente?.numeroDocumento ??
                            activeClient?.numeroDocumento ??
                            '00000000',
                          items: ticketData.itemsSnapshot,
                          subtotal: ticketData.subtotalSnapshot,
                          igv: ticketData.igvSnapshot,
                          total: ticketData.totalSnapshot,
                          descuentoGlobal: ticketData.descuentoGlobalSnapshot,
                          conditionLabel: ticketData.conditionLabel,
                          schedule: ticketData.schedule,
                        });
                      } catch (err) {
                        const msg =
                          err instanceof Error ? err.message : 'Intenta nuevamente';
                        Alert.alert('Error al compartir PDF', msg);
                        showToast({
                          title: 'Error al compartir PDF',
                          message: msg,
                          variant: 'error',
                        });
                      } finally {
                        setGeneratingPdf(false);
                      }
                    }}
                    className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 disabled:opacity-60"
                  >
                    <Share2 size={13} color="#047857" />
                    <Text className="text-xs font-semibold text-emerald-700">
                      Compartir PDF
                    </Text>
                  </Pressable>
                </View>
                <Pressable
                  onPress={() => setTicketData(null)}
                  className="flex-row items-center justify-center gap-1.5 rounded-xl bg-slate-800 py-2.5"
                >
                  <RefreshCw size={13} color="#FFFFFF" />
                  <Text className="text-xs font-semibold text-white">Nueva Venta</Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        )}
      </Modal>
    </View>
  );
}
