import { CameraView, useCameraPermissions } from 'expo-camera';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Info,
  Package,
  QrCode,
  Receipt,
  RefreshCw,
  Settings,
  ShieldAlert,
  X,
  Zap,
} from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { comprasService } from '@/api/services/compras';
import { inventarioService } from '@/api/services/inventario';
import { ScreenHeader } from '@/components/screen-header';
import { ToastBanner, type ToastState } from '@/components/toast-banner';
import { ESTADO } from '@/constants/system';
import { inventarioKeys, productoKeys } from '@/hooks/query-keys';
import { useCatalogos } from '@/hooks/useCatalogos';
import { useAuthStore } from '@/store/useAuthStore';
import type { QrItemDTO, QrScanResponse } from '@/types/api';
import { formatMoney } from '@/utils/format';

const SAMPLE_QR =
  '20489321852|Aceros & Soldaduras S.A.C.|Factura|F001|00045892|2026-10-08|315.00|ELEC-6011-P:Electrodo Cellocord P 6011 1/8:10:18.50;PRO-913-AUTO:Careta Fotosensible Soldar Pro 9-13:2:65.00';

export default function RecepcionScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const idUsuario = useAuthStore((s) => s.idUsuario) ?? 1;
  const { categorias, medidas } = useCatalogos();

  const [toast, setToast] = useState<ToastState | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraActive, setCameraActive] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [qrInputOpen, setQrInputOpen] = useState(false);
  const [qrRawText, setQrRawText] = useState(SAMPLE_QR);
  const [scanning, setScanning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [scanData, setScanData] = useState<QrScanResponse | null>(null);

  // Estado del modal "Nuevo Producto Detectado"
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [selectedMedidaId, setSelectedMedidaId] = useState<number | null>(null);
  const [selectedCategoriaId, setSelectedCategoriaId] = useState<number | null>(null);
  const [manejaLote, setManejaLote] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  const showToast = (t: ToastState) => {
    setToast(t);
    setTimeout(() => setToast(null), 3200);
  };

  const handleToggleCamera = async () => {
    if (cameraActive) {
      setCameraActive(false);
      return;
    }
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        showToast({
          title: 'Permiso de cámara denegado',
          message: 'Habilita la cámara o usa "Pegar QR" manualmente.',
          variant: 'warning',
        });
        setQrInputOpen(true);
        return;
      }
    }
    setCameraActive(true);
  };

  const handleScanQr = async (raw: string) => {
    if (scanning) return;
    const trimmed = raw.trim();
    if (!trimmed) {
      showToast({
        title: 'QR vacío',
        message: 'Ingresa o pega la cadena del comprobante SUNAT.',
        variant: 'warning',
      });
      return;
    }
    setScanning(true);
    setCameraActive(false);
    try {
      const res = await comprasService.escanearQr({ qrData: trimmed });
      setScanData(res);
      setQrInputOpen(false);
      showToast({
        title: 'Comprobante validado',
        message: `${res.comprobante.serieCorrelativa} · ${res.items.length} ítems detectados`,
      });
    } catch (err) {
      showToast({
        title: 'No se pudo leer el QR',
        message: err instanceof Error ? err.message : 'Verifica el formato SUNAT',
        variant: 'error',
      });
    } finally {
      setScanning(false);
    }
  };

  const openQuickRegister = (index: number, item: QrItemDTO) => {
    setEditingIndex(index);
    setProdName(item.descripcion);
    const suggestedPrice = Math.max(
      Number(item.precioCostoUnitario || 0) * 1.35,
      Number(item.precioCostoUnitario || 0) + 1,
    );
    setProdPrice(suggestedPrice.toFixed(2));
    setSelectedMedidaId(medidas[0]?.idMedida ?? null);
    setSelectedCategoriaId(categorias[0]?.idCategoria ?? null);
    setManejaLote(Boolean(item.requiereLote));
  };

  const handleSaveNewProduct = async () => {
    if (editingIndex === null || !scanData) return;
    const item = scanData.items[editingIndex];
    const priceNum = Number(prodPrice);
    if (!prodName.trim() || !Number.isFinite(priceNum) || priceNum <= 0) {
      showToast({
        title: 'Datos incompletos',
        message: 'Ingresa nombre y un precio de venta válido.',
        variant: 'warning',
      });
      return;
    }
    if (!selectedMedidaId || !selectedCategoriaId) {
      showToast({
        title: 'Faltan catálogos',
        message: 'Selecciona unidad de medida y categoría.',
        variant: 'warning',
      });
      return;
    }

    const catNombre =
      categorias.find((c) => c.idCategoria === selectedCategoriaId)?.nombre ?? 'General';
    const medNombre =
      medidas.find((m) => m.idMedida === selectedMedidaId)?.nombre ?? 'Unidad';

    setSavingProduct(true);
    try {
      const mov = await inventarioService.crearProducto({
        producto: {
          codigoUnico: item.codigoBarras || `COD-${Date.now()}`,
          codigoBarras: item.codigoBarras || undefined,
          nombreDescripcion: prodName.trim(),
          precioVenta: priceNum,
          precioMayorista: Number((priceNum * 0.92).toFixed(2)),
          precioDistribuidor: Number((priceNum * 0.85).toFixed(2)),
          idUnidadMedida: medNombre,
          idCategoria: catNombre,
          idEstado: ESTADO.PRODUCTO_ACTIVO,
          stock: 0,
          stockMinimo: 5,
          manejaLote,
        },
        lote: { stockLote: 0 },
      });

      const updatedItems = scanData.items.map((it, idx) =>
        idx === editingIndex
          ? {
              ...it,
              idProducto: mov.idProducto?.idProducto ?? it.idProducto,
              descripcion: prodName.trim(),
              esNuevoProducto: false,
              requiereLote: manejaLote,
            }
          : it,
      );
      setScanData({ ...scanData, items: updatedItems });
      setEditingIndex(null);
      await queryClient.invalidateQueries({ queryKey: productoKeys.all });
      showToast({
        title: 'Producto dado de alta',
        message: `${prodName.trim()} asociado a la factura`,
      });
    } catch (err) {
      showToast({
        title: 'Error al registrar producto',
        message: err instanceof Error ? err.message : 'Inténtalo de nuevo',
        variant: 'error',
      });
    } finally {
      setSavingProduct(false);
    }
  };

  const handleConfirmReception = async () => {
    if (!scanData) {
      showToast({
        title: 'Sin comprobante',
        message: 'Escanea o carga un QR de factura primero.',
        variant: 'warning',
      });
      return;
    }
    const pendingItems = scanData.items.filter((i) => i.esNuevoProducto);
    if (pendingItems.length > 0) {
      showToast({
        title: 'Productos sin registrar',
        message: `Configura ${pendingItems.length} producto(s) pendiente(s) antes de ingresar.`,
        variant: 'warning',
      });
      return;
    }

    setSubmitting(true);
    try {
      await comprasService.registrarQr({
        proveedor: scanData.proveedor,
        tipoComprobante: scanData.comprobante.tipoComprobante,
        serieCorrelativa: scanData.comprobante.serieCorrelativa,
        fechaCompra: scanData.comprobante.fechaCompra,
        montoTotal: scanData.comprobante.montoTotal,
        idUsuario,
        items: scanData.items,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['compras'] }),
        queryClient.invalidateQueries({ queryKey: productoKeys.all }),
        queryClient.invalidateQueries({ queryKey: inventarioKeys.all }),
      ]);
      showToast({
        title: 'Ingreso completado',
        message: `Factura ${scanData.comprobante.serieCorrelativa} registrada en inventario`,
      });
      setScanData(null);
    } catch (err) {
      showToast({
        title: 'Error al ingresar inventario',
        message: err instanceof Error ? err.message : 'Revisa los datos e intenta de nuevo',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const editingItem = editingIndex !== null && scanData ? scanData.items[editingIndex] : null;
  const costRef = Number(editingItem?.precioCostoUnitario ?? 0);
  const priceNum = Number(prodPrice || 0);
  const profit = priceNum - costRef;
  const marginPct = costRef > 0 ? Math.round((profit / costRef) * 100) : 0;

  return (
    <View style={{ paddingTop: insets.top }} className="flex-1 bg-[#F8F9FA]">
      <ToastBanner toast={toast} />

      <ScrollView
        contentContainerStyle={{ padding: 14, paddingBottom: 28, gap: 12 }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          title="Recepción de Mercadería"
          subtitle="Escaneo de factura electrónica SUNAT"
          rightBadge={
            <View className="flex-row items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1">
              <View className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <Text className="text-[10px] font-medium text-emerald-700">Online</Text>
            </View>
          }
        />

        {/* Visor de cámara real + fallback */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Activar cámara para escanear QR"
          onPress={() => void handleToggleCamera()}
          className={`h-56 justify-between overflow-hidden rounded-2xl border p-3 ${
            cameraActive ? 'border-blue-500 bg-slate-950' : 'border-slate-200 bg-slate-100'
          }`}
        >
          {cameraActive && (
            <CameraView
              style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
              facing="back"
              enableTorch={torchOn}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => {
                if (data && !scanning) {
                  void handleScanQr(data);
                }
              }}
            />
          )}

          <View className="z-10 flex-row items-center justify-between">
            <View className="flex-row items-center gap-1.5 rounded-md border border-slate-200 bg-white/95 px-2 py-0.5">
              <Camera size={12} color={cameraActive ? '#2563EB' : '#64748B'} />
              <Text className="text-[11px] font-semibold text-slate-700">
                {cameraActive ? 'Escaneando QR SUNAT...' : 'Cámara Principal'}
              </Text>
            </View>
            <View className="flex-row gap-2">
              <Pressable
                onPress={() => setTorchOn((v) => !v)}
                className={`h-7 w-7 items-center justify-center rounded-lg border ${
                  torchOn
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-slate-200 bg-white/95'
                }`}
              >
                <Zap size={13} color={torchOn ? '#2563EB' : '#475569'} />
              </Pressable>
              <Pressable
                onPress={() => setQrInputOpen(true)}
                className="h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white/95"
              >
                <RefreshCw size={13} color="#475569" />
              </Pressable>
            </View>
          </View>

          <View
            className={`relative z-10 mx-auto h-28 w-28 items-center justify-center rounded-xl border ${
              cameraActive
                ? 'border-white/40 bg-white/5'
                : 'border-slate-300 bg-white/70'
            }`}
          >
            {!cameraActive && (
              <View className="h-16 w-16 items-center justify-center rounded-lg border border-slate-200 bg-white">
                {scanning ? (
                  <ActivityIndicator color="#2563EB" />
                ) : (
                  <QrCode size={30} color="#334155" />
                )}
              </View>
            )}
            <View
              className={`absolute -left-1 -top-1 h-4 w-4 rounded-tl-md border-l-4 border-t-4 ${
                cameraActive ? 'border-blue-500' : 'border-slate-400'
              }`}
            />
            <View
              className={`absolute -right-1 -top-1 h-4 w-4 rounded-tr-md border-r-4 border-t-4 ${
                cameraActive ? 'border-blue-500' : 'border-slate-400'
              }`}
            />
            <View
              className={`absolute -bottom-1 -left-1 h-4 w-4 rounded-bl-md border-b-4 border-l-4 ${
                cameraActive ? 'border-blue-500' : 'border-slate-400'
              }`}
            />
            <View
              className={`absolute -bottom-1 -right-1 h-4 w-4 rounded-br-md border-b-4 border-r-4 ${
                cameraActive ? 'border-blue-500' : 'border-slate-400'
              }`}
            />
          </View>

          <View className="z-10 flex-row items-center justify-between rounded-lg bg-white/90 px-2.5 py-1">
            <Text className="text-[10px] font-medium text-slate-700">
              {cameraActive
                ? 'Apunta al QR impreso (toca para pausar)'
                : 'Toca el visor para abrir cámara'}
            </Text>
            <Text className="font-mono text-[10px] font-semibold text-blue-600">
              {cameraActive ? 'Activo' : 'Listo'}
            </Text>
          </View>
        </Pressable>

        {!scanData ? (
          <View className="items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white p-5">
            <QrCode size={28} color="#94A3B8" />
            <Text className="text-center text-xs font-semibold text-slate-700">
              Ningún comprobante cargado
            </Text>
            <Text className="text-center text-[11px] text-slate-500">
              Toca el visor superior para leer o pegar la cadena QR de la factura del proveedor.
            </Text>
            <Pressable
              onPress={() => setQrInputOpen(true)}
              className="mt-1 rounded-xl bg-blue-600 px-4 py-2 active:opacity-85"
            >
              <Text className="text-xs font-semibold text-white">Cargar QR SUNAT</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* Resumen del comprobante */}
            <View className="gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
              <View className="flex-row items-start justify-between border-b border-slate-100 pb-2">
                <View className="min-w-0 flex-1 pr-2">
                  <Text className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Proveedor
                  </Text>
                  <Text className="text-xs font-bold text-slate-800" numberOfLines={1}>
                    {scanData.proveedor.razonSocial}
                  </Text>
                  <Text className="font-mono text-[10px] text-slate-500">
                    RUC: {scanData.proveedor.ruc}
                  </Text>
                </View>
                <View className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5">
                  <Text className="text-[10px] font-medium text-emerald-700">Validado SUNAT</Text>
                </View>
              </View>

              <View className="flex-row justify-between pt-0.5">
                <View>
                  <Text className="text-[10px] text-slate-400">Comprobante</Text>
                  <Text className="font-mono text-[11px] font-medium text-slate-700">
                    {scanData.comprobante.serieCorrelativa}
                  </Text>
                </View>
                <View>
                  <Text className="text-[10px] text-slate-400">Fecha</Text>
                  <Text className="text-[11px] font-medium text-slate-700">
                    {String(scanData.comprobante.fechaCompra).slice(0, 10)}
                  </Text>
                </View>
                <View className="items-end">
                  <Text className="text-[10px] text-slate-400">Total Factura</Text>
                  <Text className="font-mono text-xs font-bold text-slate-900">
                    {formatMoney(scanData.comprobante.montoTotal)}
                  </Text>
                </View>
              </View>
            </View>

            {/* Lista de ítems detectados */}
            <View className="gap-2">
              <View className="flex-row items-center justify-between px-0.5">
                <Text className="text-xs font-semibold text-slate-700">
                  Ítems en comprobante ({scanData.items.length})
                </Text>
                <Text className="text-[10px] text-slate-500">SUNAT XML 2.1</Text>
              </View>

              {scanData.items.map((item, idx) => {
                const subtotal =
                  Number(item.cantidad || 0) * Number(item.precioCostoUnitario || 0);
                const isNew = item.esNuevoProducto;
                return (
                  <View
                    key={`${item.codigoBarras}-${idx}`}
                    className={`gap-2 rounded-xl border bg-white p-2.5 shadow-sm ${
                      isNew ? 'border-amber-200' : 'border-slate-200'
                    }`}
                  >
                    <View className="flex-row items-start gap-2.5">
                      <View className="h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-100">
                        <Package size={20} color="#64748B" />
                      </View>
                      <View className="min-w-0 flex-1">
                        <View className="flex-row items-start justify-between gap-1">
                          <Text
                            className="flex-1 text-xs font-semibold text-slate-800"
                            numberOfLines={1}
                          >
                            {item.descripcion}
                          </Text>
                          <View
                            className={`flex-row items-center gap-1 rounded-full border px-2 py-0.5 ${
                              isNew
                                ? 'border-amber-200 bg-amber-50'
                                : 'border-emerald-200 bg-emerald-50'
                            }`}
                          >
                            <View
                              className={`h-1.5 w-1.5 rounded-full ${
                                isNew ? 'bg-amber-500' : 'bg-emerald-600'
                              }`}
                            />
                            <Text
                              className={`text-[9px] font-semibold ${
                                isNew ? 'text-amber-700' : 'text-emerald-700'
                              }`}
                            >
                              {isNew ? 'No Registrado' : 'En Catálogo'}
                            </Text>
                          </View>
                        </View>
                        <Text className="mt-0.5 text-[10px] text-slate-500">
                          {item.cantidad} Und x {formatMoney(item.precioCostoUnitario)}
                        </Text>
                        <View className="mt-1 flex-row items-center justify-between border-t border-slate-100 pt-1">
                          <Text className="font-mono text-[10px] text-slate-400">
                            Cód: {item.codigoBarras || 'SIN-COD'}
                          </Text>
                          <Text className="font-mono text-xs font-bold text-slate-900">
                            {formatMoney(subtotal)}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {isNew && (
                      <View className="flex-row items-center justify-between border-t border-slate-100 pt-1.5">
                        <View className="flex-row items-center gap-1">
                          <Info size={12} color="#D97706" />
                          <Text className="text-[10px] text-slate-500">
                            Pendiente de alta comercial
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => openQuickRegister(idx, item)}
                          className="flex-row items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 active:opacity-80"
                        >
                          <Settings size={11} color="#64748B" />
                          <Text className="text-[10px] font-semibold text-slate-700">
                            Configurar Producto
                          </Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>

            {/* Botón primario inferior */}
            <Pressable
              disabled={submitting}
              onPress={handleConfirmReception}
              className="mt-1 flex-row items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 shadow-sm active:opacity-85 disabled:opacity-60"
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Check size={15} color="#FFFFFF" />
              )}
              <Text className="text-xs font-medium text-white">Ingresar a Inventario</Text>
            </Pressable>
          </>
        )}
      </ScrollView>

      {/* Modal para ingresar/pegar cadena QR */}
      <Modal
        visible={qrInputOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setQrInputOpen(false)}
      >
        <View className="flex-1 justify-end bg-slate-900/40">
          <View className="gap-3 rounded-t-3xl border-t border-slate-200 bg-white p-4">
            <View className="mx-auto h-1 w-10 rounded-full bg-slate-300" />
            <View className="flex-row items-center justify-between border-b border-slate-100 pb-2">
              <View>
                <Text className="text-sm font-bold text-slate-900">Leer QR SUNAT</Text>
                <Text className="text-[10px] text-slate-500">
                  Pega la cadena del QR o usa la factura de ejemplo
                </Text>
              </View>
              <Pressable
                onPress={() => setQrInputOpen(false)}
                className="h-7 w-7 items-center justify-center rounded-full bg-slate-100"
              >
                <X size={14} color="#64748B" />
              </Pressable>
            </View>

            <TextInput
              value={qrRawText}
              onChangeText={setQrRawText}
              multiline
              numberOfLines={4}
              placeholder="RUC|RAZON_SOCIAL|TIPO|SERIE|CORRELATIVO|FECHA|TOTAL|ITEMS"
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800"
            />

            <View className="flex-row gap-2">
              <Pressable
                onPress={() => setQrRawText(SAMPLE_QR)}
                className="flex-1 items-center rounded-xl border border-slate-200 bg-slate-50 py-2.5"
              >
                <Text className="text-xs font-medium text-slate-700">Usar Ejemplo</Text>
              </Pressable>
              <Pressable
                disabled={scanning}
                onPress={() => handleScanQr(qrRawText)}
                className="flex-1 items-center rounded-xl bg-blue-600 py-2.5 disabled:opacity-60"
              >
                <Text className="text-xs font-semibold text-white">
                  {scanning ? 'Validando...' : 'Validar Comprobante'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Bottom Sheet: Nuevo Producto Detectado */}
      <Modal
        visible={editingItem !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingIndex(null)}
      >
        <View className="flex-1 justify-end bg-slate-900/40">
          <View className="max-h-[90%] rounded-t-3xl border-t border-slate-200 bg-white p-4">
            <View className="mx-auto mb-2 h-1 w-10 rounded-full bg-slate-300" />
            <View className="flex-row items-center justify-between border-b border-slate-100 pb-2">
              <View>
                <Text className="text-sm font-bold text-slate-900">
                  Nuevo Producto Detectado
                </Text>
                <Text className="text-[10px] text-slate-500">
                  Complete los datos comerciales para dar de alta
                </Text>
              </View>
              <Pressable
                onPress={() => setEditingIndex(null)}
                className="h-7 w-7 items-center justify-center rounded-full bg-slate-100"
              >
                <X size={14} color="#64748B" />
              </Pressable>
            </View>

            <ScrollView
              className="mt-3"
              contentContainerStyle={{ gap: 12, paddingBottom: 12 }}
              showsVerticalScrollIndicator={false}
            >
              <View className="gap-1">
                <Text className="text-[11px] font-semibold text-slate-700">
                  Nombre del Producto
                </Text>
                <TextInput
                  value={prodName}
                  onChangeText={setProdName}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
                />
              </View>

              <View className="flex-row items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                <View className="flex-row items-center gap-1.5">
                  <Receipt size={14} color="#2563EB" />
                  <Text className="text-xs text-slate-600">Costo unitario en factura:</Text>
                </View>
                <Text className="font-mono text-xs font-bold text-slate-900">
                  {formatMoney(costRef)}
                </Text>
              </View>

              <View className="gap-1.5 rounded-xl border border-blue-200 bg-blue-50/50 p-2.5">
                <View className="flex-row items-center justify-between">
                  <Text className="text-[11px] font-bold text-blue-900">
                    Precio de Venta al Público (S/) *
                  </Text>
                  <Text
                    className={`font-mono text-[10px] font-medium ${
                      profit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    Margen: {marginPct >= 0 ? '+' : ''}
                    {marginPct}% ({formatMoney(profit)})
                  </Text>
                </View>
                <View className="flex-row items-center rounded-lg border border-blue-300 bg-white px-3 py-1.5">
                  <Text className="mr-1.5 text-sm font-bold text-blue-600">S/</Text>
                  <TextInput
                    value={prodPrice}
                    onChangeText={setProdPrice}
                    keyboardType="decimal-pad"
                    className="flex-1 font-mono text-base font-extrabold text-slate-900"
                  />
                </View>
              </View>

              <View className="gap-1">
                <Text className="text-[10px] font-semibold text-slate-600">Unidad de Medida</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View className="flex-row gap-1.5">
                    {medidas.map((m) => (
                      <Pressable
                        key={m.idMedida}
                        onPress={() => setSelectedMedidaId(m.idMedida)}
                        className={`rounded-lg border px-2.5 py-1.5 ${
                          selectedMedidaId === m.idMedida
                            ? 'border-blue-600 bg-blue-50'
                            : 'border-slate-200 bg-slate-50'
                        }`}
                      >
                        <Text
                          className={`text-xs ${
                            selectedMedidaId === m.idMedida
                              ? 'font-semibold text-blue-700'
                              : 'text-slate-700'
                          }`}
                        >
                          {m.nombre}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </ScrollView>
              </View>

              <View className="gap-1">
                <Text className="text-[10px] font-semibold text-slate-600">Categoría</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View className="flex-row gap-1.5">
                    {categorias.map((c) => (
                      <Pressable
                        key={c.idCategoria}
                        onPress={() => setSelectedCategoriaId(c.idCategoria)}
                        className={`rounded-lg border px-2.5 py-1.5 ${
                          selectedCategoriaId === c.idCategoria
                            ? 'border-blue-600 bg-blue-50'
                            : 'border-slate-200 bg-slate-50'
                        }`}
                      >
                        <Text
                          className={`text-xs ${
                            selectedCategoriaId === c.idCategoria
                              ? 'font-semibold text-blue-700'
                              : 'text-slate-700'
                          }`}
                        >
                          {c.nombre}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </ScrollView>
              </View>

              <View className="gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                <View className="flex-row items-center justify-between">
                  <View>
                    <Text className="text-xs font-semibold text-slate-800">
                      ¿Maneja Lote / Vencimiento?
                    </Text>
                    <Text className="text-[10px] text-slate-500">
                      {manejaLote ? 'Control por lotes activado' : 'Control desactivado'}
                    </Text>
                  </View>
                  <Switch
                    value={manejaLote}
                    onValueChange={setManejaLote}
                    trackColor={{ false: '#CBD5E1', true: '#2563EB' }}
                  />
                </View>
                <View className="flex-row items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50/70 p-2">
                  <ShieldAlert size={13} color="#D97706" />
                  <Text className="flex-1 text-[10px] leading-tight text-amber-800">
                    Nota: Activar el control por lotes es permanente para mantener la trazabilidad de
                    inventario.
                  </Text>
                </View>
              </View>

              <Pressable
                disabled={savingProduct}
                onPress={handleSaveNewProduct}
                className="flex-row items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 active:opacity-85 disabled:opacity-60"
              >
                <CheckCircle2 size={15} color="#FFFFFF" />
                <Text className="text-xs font-medium text-white">
                  {savingProduct ? 'Guardando...' : 'Guardar y Asociar a Factura'}
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
