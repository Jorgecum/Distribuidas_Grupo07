import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Clock,
  Info,
  Receipt,
  Search,
  X,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/screen-header';
import { ToastBanner, type ToastState } from '@/components/toast-banner';
import { ESTADO } from '@/constants/system';
import { useCatalogos } from '@/hooks/useCatalogos';
import { useCuotasPorCobrar, useCuotasPorVenta, useRegistrarPago } from '@/hooks/usePagos';
import { useVentasCredito } from '@/hooks/useVentas';
import type { VentaCreditoResponse } from '@/types/api';
import { formatDate, formatMoney } from '@/utils/format';

type DebtFilter = 'all' | 'ontime' | 'overdue';

function isOverdueDate(iso?: string | null): boolean {
  if (!iso) return false;
  return iso.slice(0, 10) < new Date().toISOString().slice(0, 10);
}

export default function CuotasScreen() {
  const insets = useSafeAreaInsets();
  const { data: ventasCredito = [], isLoading, refetch, isRefetching } = useVentasCredito();
  const { data: cuotasPendientesAll = [] } = useCuotasPorCobrar();
  const { metodosPago } = useCatalogos();
  const registrarPago = useRegistrarPago();

  const [toast, setToast] = useState<ToastState | null>(null);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<DebtFilter>('all');

  const [selectedVenta, setSelectedVenta] = useState<VentaCreditoResponse | null>(null);
  const { data: cuotasVenta = [], isLoading: loadingCuotas } = useCuotasPorVenta(
    selectedVenta?.idVenta ?? 0,
  );

  const [abonoAmount, setAbonoAmount] = useState('');
  const [selectedMetodoId, setSelectedMetodoId] = useState<number>(1);
  const [methodPickerOpen, setMethodPickerOpen] = useState(false);
  const [payRef, setPayRef] = useState('');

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

  const showToast = (t: ToastState) => {
    setToast(t);
    setTimeout(() => setToast(null), 3000);
  };

  const enriched = useMemo(
    () =>
      ventasCredito
        .filter((v) => {
          const saldo = Number(v.totalPendiente || 0);
          const est = (v.estado ?? '').toLowerCase();
          return saldo > 0.009 && !est.includes('cancel') && !est.includes('pagad');
        })
        .map((v) => {
          const cuotasDeEsta = cuotasPendientesAll.filter(
            (c) => c.idVenta?.idVenta === v.idVenta,
          );
          const sortedDates = cuotasDeEsta
            .map((c) => c.fechaVencimiento)
            .filter(Boolean)
            .sort();
          const nextDue = sortedDates[0] ?? null;
          return {
            ...v,
            cuotasPendientes: cuotasDeEsta.length,
            fechaProximoVencimiento: nextDue,
            overdue: isOverdueDate(nextDue),
          };
        }),
    [ventasCredito, cuotasPendientesAll],
  );

  const totalPorCobrar = useMemo(
    () => enriched.reduce((sum, v) => sum + Number(v.totalPendiente || 0), 0),
    [enriched],
  );

  const counts = useMemo(
    () => ({
      all: enriched.length,
      ontime: enriched.filter((v) => !v.overdue).length,
      overdue: enriched.filter((v) => v.overdue).length,
    }),
    [enriched],
  );

  const filteredVentas = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return enriched.filter((v) => {
      if (statusFilter === 'ontime' && v.overdue) return false;
      if (statusFilter === 'overdue' && !v.overdue) return false;
      if (!q) return true;
      return (
        v.cliente.nombreRazonSocial.toLowerCase().includes(q) ||
        (v.cliente.numeroDocumento ?? '').toLowerCase().includes(q) ||
        (v.serieCorrelativa ?? '').toLowerCase().includes(q)
      );
    });
  }, [enriched, searchText, statusFilter]);

  const openSheet = (venta: VentaCreditoResponse) => {
    setSelectedVenta(venta);
    setAbonoAmount('');
    setSelectedMetodoId(availableMethods[0].idMetodoPago);
    setPayRef('');
  };

  const pendingCuotas = useMemo(
    () =>
      cuotasVenta.filter((c) => {
        const estadoId = c.idEstadoCuota?.idEstado;
        const pendiente = Number(c.montoPendiente ?? c.monto);
        return (
          estadoId !== ESTADO.CUOTA_CANCELADO &&
          estadoId !== ESTADO.CUOTA_PAGADA &&
          pendiente > 0.009
        );
      }),
    [cuotasVenta],
  );

  const nextCuota = pendingCuotas[0];
  const dueToday = Number(
    nextCuota?.montoPendiente ?? nextCuota?.monto ?? selectedVenta?.totalPendiente ?? 0,
  );
  const completedCount = cuotasVenta.length - pendingCuotas.length;

  const handleConfirmAbono = async () => {
    if (!selectedVenta) return;
    const saldoPendiente = Number(selectedVenta.totalPendiente || 0);
    if (saldoPendiente <= 0 || (!loadingCuotas && pendingCuotas.length === 0)) {
      showToast({
        title: 'Cuenta ya pagada',
        message: 'Esta cuenta no tiene saldo pendiente.',
        variant: 'warning',
      });
      return;
    }
    const monto = Number(abonoAmount);
    if (!Number.isFinite(monto) || monto <= 0) {
      showToast({
        title: 'Monto inválido',
        message: 'Ingresa un monto mayor a S/ 0.00.',
        variant: 'warning',
      });
      return;
    }
    if (monto > saldoPendiente + 0.01) {
      showToast({
        title: 'Monto excede el saldo',
        message: `El saldo pendiente es ${formatMoney(saldoPendiente)}.`,
        variant: 'warning',
      });
      return;
    }

    try {
      await registrarPago.mutateAsync({
        idVenta: selectedVenta.idVenta,
        montoTotal: monto,
        idMetodoPago: activeMethod.idMetodoPago,
        referenciaPago: isCashMethod ? undefined : payRef.trim() || undefined,
      });
      setSelectedVenta(null);
      showToast({
        title: 'Abono registrado',
        message: `Cobro de ${formatMoney(monto)} (${activeMethod.nombre}) aplicado a ${selectedVenta.serieCorrelativa}`,
      });
    } catch (err) {
      showToast({
        title: 'Error al registrar abono',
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
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />
        }
      >
        <ScreenHeader
          title="Cobro de Cuotas"
          subtitle="Cartera y cobranzas activas"
          rightBadge={
            <View className="items-end rounded-lg border border-slate-200 bg-white px-2 py-1 shadow-sm">
              <Text className="text-[9px] uppercase tracking-wider text-slate-400">
                Por Cobrar
              </Text>
              <Text className="font-mono text-xs font-bold text-slate-900">
                {formatMoney(totalPorCobrar)}
              </Text>
            </View>
          }
        />

        {/* Buscador */}
        <View className="flex-row items-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 shadow-sm">
          <Search size={14} color="#94A3B8" />
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Buscar por cliente o comprobante..."
            placeholderTextColor="#94A3B8"
            className="ml-2 flex-1 text-xs text-slate-800"
          />
        </View>

        {/* Filtros discretos */}
        <View className="flex-row gap-1.5">
          {(
            [
              { key: 'all', label: `Todas (${counts.all})` },
              { key: 'ontime', label: `Al día (${counts.ontime})` },
              { key: 'overdue', label: `Vencidas (${counts.overdue})` },
            ] as const
          ).map(({ key, label }) => {
            const active = statusFilter === key;
            return (
              <Pressable
                key={key}
                onPress={() => setStatusFilter(key)}
                className={`rounded-lg border px-2.5 py-1 ${
                  active
                    ? 'border-blue-600 bg-blue-50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <Text
                  className={`text-[11px] ${
                    active ? 'font-semibold text-blue-700' : 'font-medium text-slate-600'
                  }`}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Lista de créditos */}
        {isLoading ? (
          <View className="items-center py-8">
            <ActivityIndicator color="#2563EB" />
          </View>
        ) : filteredVentas.length === 0 ? (
          <View className="items-center rounded-2xl border border-dashed border-slate-300 bg-white p-6">
            <Text className="text-xs font-semibold text-slate-700">
              No hay cuentas pendientes
            </Text>
            <Text className="mt-1 text-[11px] text-slate-500">
              Las ventas al crédito aparecerán aquí para su cobranza.
            </Text>
          </View>
        ) : (
          <View className="gap-2">
            {filteredVentas.map((v) => (
              <Pressable
                key={v.idVenta}
                onPress={() => openSheet(v)}
                className={`gap-2 rounded-2xl border bg-white p-3 shadow-sm active:opacity-85 ${
                  v.overdue ? 'border-rose-200' : 'border-slate-200'
                }`}
              >
                <View className="flex-row items-start justify-between">
                  <View className="min-w-0 flex-1 pr-2">
                    <Text className="text-xs font-bold text-slate-800" numberOfLines={1}>
                      {v.cliente.nombreRazonSocial}
                    </Text>
                    <Text className="font-mono text-[10px] text-slate-500">
                      {v.serieCorrelativa} · {v.cuotasPendientes} cuota(s) pend.
                    </Text>
                  </View>
                  <View
                    className={`rounded-full border px-2 py-0.5 ${
                      v.overdue
                        ? 'border-rose-200 bg-rose-50'
                        : 'border-emerald-200 bg-emerald-50'
                    }`}
                  >
                    <Text
                      className={`text-[10px] font-semibold ${
                        v.overdue ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {v.overdue ? 'Vencida' : 'Al día'}
                    </Text>
                  </View>
                </View>

                <View className="flex-row items-center justify-between border-t border-slate-100 pt-2">
                  <View>
                    <Text className="text-[10px] text-slate-400">Próx. vencimiento</Text>
                    <Text className="font-mono text-[11px] font-medium text-slate-700">
                      {v.fechaProximoVencimiento
                        ? formatDate(v.fechaProximoVencimiento)
                        : '—'}
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-[10px] text-slate-400">Saldo pendiente</Text>
                    <Text className="font-mono text-sm font-bold text-slate-900">
                      {formatMoney(v.totalPendiente)}
                    </Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Bottom Sheet: Estado de Cuenta y Cobro */}
      <Modal
        visible={selectedVenta !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedVenta(null)}
      >
        {selectedVenta && (
          <View className="flex-1 justify-end bg-slate-900/40">
            <View className="max-h-[82%] rounded-t-3xl border-t border-slate-200 bg-white">
              <View className="mx-auto my-2 h-1 w-10 rounded-full bg-gray-300" />
              <View className="flex-row items-center justify-between border-b border-slate-100 px-4 pb-2.5">
                <View className="min-w-0 flex-1 pr-2">
                  <Text className="text-sm font-bold text-slate-900">Estado de Cuenta</Text>
                  <Text className="text-[11px] font-medium text-slate-500" numberOfLines={1}>
                    Venta {selectedVenta.serieCorrelativa} · {selectedVenta.cliente.nombreRazonSocial}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setSelectedVenta(null)}
                  className="h-7 w-7 items-center justify-center rounded-full bg-slate-100"
                >
                  <X size={14} color="#64748B" />
                </Pressable>
              </View>

              <ScrollView
                contentContainerStyle={{ padding: 16, gap: 14 }}
                showsVerticalScrollIndicator={false}
              >
                {/* Cronograma */}
                <View className="gap-2">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                      Cronograma de Cuotas
                    </Text>
                    <Text className="font-mono text-[10px] text-slate-400">
                      {completedCount} de {cuotasVenta.length} completadas
                    </Text>
                  </View>

                  {loadingCuotas ? (
                    <ActivityIndicator color="#2563EB" />
                  ) : (
                    cuotasVenta.map((c) => {
                      const pendiente = Number(c.montoPendiente ?? c.monto);
                      const pagado = Number(c.montoPagado ?? 0);
                      const paid =
                        c.idEstadoCuota?.idEstado === ESTADO.CUOTA_PAGADA ||
                        c.idEstadoCuota?.idEstado === ESTADO.CUOTA_CANCELADO ||
                        pendiente <= 0.009;
                      const partial = !paid && pagado > 0.009;
                      const overdue = !paid && isOverdueDate(c.fechaVencimiento);
                      return (
                        <View
                          key={c.idCuota}
                          className="flex-row items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2"
                        >
                          <View className="flex-row items-center gap-2">
                            {paid ? (
                              <CheckCircle2 size={15} color="#059669" />
                            ) : overdue ? (
                              <AlertCircle size={15} color="#DC2626" />
                            ) : (
                              <Clock size={15} color="#D97706" />
                            )}
                            <View>
                              <Text className="text-xs font-semibold text-slate-800">
                                Cuota {c.numeroCuota}
                              </Text>
                              <Text className="font-mono text-[10px] text-slate-500">
                                Vence: {formatDate(c.fechaVencimiento)}
                              </Text>
                              {partial && (
                                <Text className="font-mono text-[10px] font-medium text-blue-600">
                                  Abonado: {formatMoney(pagado)} · Resta: {formatMoney(pendiente)}
                                </Text>
                              )}
                            </View>
                          </View>
                          <View className="items-end">
                            <Text className="font-mono text-xs font-bold text-slate-900">
                              {formatMoney(paid ? c.monto : pendiente)}
                            </Text>
                            <Text
                              className={`text-[10px] font-semibold ${
                                paid
                                  ? 'text-emerald-600'
                                  : overdue
                                    ? 'text-rose-600'
                                    : partial
                                      ? 'text-blue-600'
                                      : 'text-amber-600'
                              }`}
                            >
                              {paid
                                ? 'Pagada'
                                : overdue
                                  ? 'Vencida'
                                  : partial
                                    ? 'Parcial'
                                    : 'Pendiente'}
                            </Text>
                          </View>
                        </View>
                      );
                    })
                  )}
                </View>

                {Number(selectedVenta.totalPendiente || 0) <= 0 ||
                (!loadingCuotas && pendingCuotas.length === 0) ? (
                  <View className="flex-row items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                    <CheckCircle2 size={16} color="#059669" />
                    <Text className="flex-1 text-xs font-semibold text-emerald-800">
                      Esta cuenta ya está pagada en su totalidad. No admite más abonos.
                    </Text>
                  </View>
                ) : (
                  <>
                    {/* Resumen de saldo (sin sugeridos) */}
                    <View className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <View className="flex-row items-center justify-between">
                        <View>
                          <Text className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            Resta de cuota actual
                          </Text>
                          <Text className="font-mono text-sm font-bold text-slate-900">
                            {formatMoney(dueToday)}
                          </Text>
                        </View>
                        <View className="items-end">
                          <Text className="text-[10px] text-slate-400">Saldo total crédito</Text>
                          <Text className="font-mono text-xs font-bold text-slate-700">
                            {formatMoney(selectedVenta.totalPendiente)}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Monto a recibir */}
                    <View className="gap-1">
                      <View className="flex-row items-center justify-between">
                        <Text className="text-[11px] font-medium text-slate-700">
                          Monto a recibir (S/)
                        </Text>
                        <Pressable
                          onPress={() =>
                            setAbonoAmount(Number(selectedVenta.totalPendiente).toFixed(2))
                          }
                        >
                          <Text className="text-[11px] font-semibold text-blue-600">
                            Liquidar total
                          </Text>
                        </Pressable>
                      </View>
                      <View className="flex-row items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                        <Text className="mr-1.5 text-xs font-bold text-slate-400">S/</Text>
                        <TextInput
                          value={abonoAmount}
                          onChangeText={setAbonoAmount}
                          keyboardType="decimal-pad"
                          placeholder={dueToday.toFixed(2)}
                          className="flex-1 font-mono text-sm font-bold text-slate-900"
                        />
                      </View>
                    </View>

                    {/* Método de Pago (Combobox) */}
                    <View className="gap-1.5">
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
                    </View>

                    {!isCashMethod && (
                      <View className="gap-1">
                        <Text className="text-[10px] text-slate-600">
                          N° de referencia / operación ({activeMethod.nombre})
                        </Text>
                        <TextInput
                          value={payRef}
                          onChangeText={setPayRef}
                          placeholder="Ej. OP-482910"
                          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-800"
                        />
                      </View>
                    )}

                    <View className="flex-row items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/70 p-2.5">
                      <Info size={13} color="#2563EB" />
                      <Text className="flex-1 text-[10px] text-blue-900">
                        El pago se amortizará automáticamente en la cuota más antigua pendiente.
                      </Text>
                    </View>

                    <Pressable
                      disabled={registrarPago.isPending}
                      onPress={handleConfirmAbono}
                      className="flex-row items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-3 active:opacity-85 disabled:opacity-60"
                    >
                      {registrarPago.isPending ? (
                        <ActivityIndicator color="#FFFFFF" size="small" />
                      ) : (
                        <Receipt size={14} color="#FFFFFF" />
                      )}
                      <Text className="text-xs font-medium text-white">
                        Confirmar Abono y Emitir Recibo
                      </Text>
                    </Pressable>
                  </>
                )}
              </ScrollView>
            </View>
          </View>
        )}
      </Modal>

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
    </View>
  );
}
