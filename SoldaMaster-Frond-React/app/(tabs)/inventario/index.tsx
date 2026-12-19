import { useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Edit3,
  Package,
  Search,
  ShieldCheck,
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

import { productosService } from '@/api/services/productos';
import { ScreenHeader } from '@/components/screen-header';
import { ToastBanner, type ToastState } from '@/components/toast-banner';
import { ESTADO } from '@/constants/system';
import { productoKeys } from '@/hooks/query-keys';
import { useCatalogos } from '@/hooks/useCatalogos';
import { useProductosTodos } from '@/hooks/useProductos';
import type { ProductoResponse } from '@/types/api';
import { formatMoney } from '@/utils/format';

export default function StockCatalogoScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { data: productos = [], isLoading, refetch, isRefetching } = useProductosTodos();
  const { categorias } = useCatalogos();

  const [toast, setToast] = useState<ToastState | null>(null);
  const [searchText, setSearchText] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);

  // Modal Actualizar Precios
  const [editingProduct, setEditingProduct] = useState<ProductoResponse | null>(null);
  const [pricePublic, setPricePublic] = useState('');
  const [priceWholesale, setPriceWholesale] = useState('');
  const [priceDistributor, setPriceDistributor] = useState('');
  const [saving, setSaving] = useState(false);

  const showToast = (t: ToastState) => {
    setToast(t);
    setTimeout(() => setToast(null), 3000);
  };

  const filteredProducts = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return productos.filter((p) => {
      if (
        selectedCategoryId !== null &&
        p.idCategoria?.idCategoria !== selectedCategoryId
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.nombreDescripcion.toLowerCase().includes(q) ||
        (p.codigoBarras ?? '').toLowerCase().includes(q) ||
        p.codigoUnico.toLowerCase().includes(q)
      );
    });
  }, [productos, searchText, selectedCategoryId]);

  const openEditPrices = (product: ProductoResponse) => {
    setEditingProduct(product);
    setPricePublic(Number(product.precioVenta ?? 0).toFixed(2));
    setPriceWholesale(
      Number(product.precioMayorista ?? product.precioVenta ?? 0).toFixed(2),
    );
    setPriceDistributor(
      Number(product.precioDistribuidor ?? product.precioVenta ?? 0).toFixed(2),
    );
  };

  const handleSavePrices = async () => {
    if (!editingProduct) return;
    const pvp = Number(pricePublic);
    const may = Number(priceWholesale);
    const dist = Number(priceDistributor);

    if (
      !Number.isFinite(pvp) ||
      pvp <= 0 ||
      !Number.isFinite(may) ||
      may <= 0 ||
      !Number.isFinite(dist) ||
      dist <= 0
    ) {
      showToast({
        title: 'Precios inválidos',
        message: 'Todos los precios deben ser mayores a 0.',
        variant: 'warning',
      });
      return;
    }

    setSaving(true);
    try {
      await productosService.update(editingProduct.idProducto, {
        codigoBarras: editingProduct.codigoBarras ?? undefined,
        nombreDescripcion: editingProduct.nombreDescripcion,
        precioVenta: pvp,
        precioMayorista: may,
        precioDistribuidor: dist,
        stock: editingProduct.stock,
        stockMinimo: editingProduct.stockMinimo ?? 0,
        imagenUrl: editingProduct.imagenUrl ?? undefined,
        manejaLote: Boolean(editingProduct.manejaLote),
        codigoUnico: editingProduct.codigoUnico,
        idCategoria: editingProduct.idCategoria?.nombre,
        idEstado: editingProduct.idEstado?.idEstado ?? ESTADO.PRODUCTO_ACTIVO,
        idUnidadMedida: editingProduct.idUnidadMedida?.nombre,
      });

      await queryClient.invalidateQueries({ queryKey: productoKeys.all });
      setEditingProduct(null);
      showToast({
        title: 'Precios actualizados',
        message: `${editingProduct.nombreDescripcion} · PVP ${formatMoney(pvp)}`,
      });
    } catch (err) {
      showToast({
        title: 'Error al actualizar',
        message: err instanceof Error ? err.message : 'Intenta nuevamente',
        variant: 'error',
      });
    } finally {
      setSaving(false);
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
          title="Catálogo de Productos"
          subtitle="Consulta de stock y edición de precios"
          rightBadge={
            <View className="rounded-md border border-slate-200 bg-white px-2 py-1 shadow-sm">
              <Text className="font-mono text-[10px] text-slate-600">
                {filteredProducts.length} productos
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
            placeholder="Buscar por descripción o código de barras..."
            placeholderTextColor="#94A3B8"
            className="ml-2 flex-1 text-xs text-slate-800"
          />
        </View>

        {/* Filtros de categoría */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-1.5 pb-0.5">
            <Pressable
              onPress={() => setSelectedCategoryId(null)}
              className={`rounded-lg border px-2.5 py-1 ${
                selectedCategoryId === null
                  ? 'border-blue-600 bg-blue-50'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <Text
                className={`text-[11px] ${
                  selectedCategoryId === null
                    ? 'font-semibold text-blue-700'
                    : 'font-medium text-slate-600'
                }`}
              >
                Todos
              </Text>
            </Pressable>
            {categorias.map((cat) => {
              const active = selectedCategoryId === cat.idCategoria;
              return (
                <Pressable
                  key={cat.idCategoria}
                  onPress={() => setSelectedCategoryId(cat.idCategoria)}
                  className={`rounded-lg border px-2.5 py-1 ${
                    active
                      ? 'border-blue-600 bg-blue-50'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <Text
                    className={`text-[11px] ${
                      active
                        ? 'font-semibold text-blue-700'
                        : 'font-medium text-slate-600'
                    }`}
                  >
                    {cat.nombre}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        {/* Lista de productos */}
        {isLoading ? (
          <View className="items-center py-8">
            <ActivityIndicator color="#2563EB" />
          </View>
        ) : filteredProducts.length === 0 ? (
          <View className="items-center rounded-2xl border border-dashed border-slate-300 bg-white p-6">
            <Text className="text-xs font-semibold text-slate-700">
              No se encontraron productos
            </Text>
          </View>
        ) : (
          <View className="gap-2">
            {filteredProducts.map((p) => {
              const min = p.stockMinimo ?? 5;
              const isOut = p.stock <= 0;
              const isLow = !isOut && p.stock <= min;
              const unit = p.idUnidadMedida?.nombre ?? 'und';

              return (
                <View
                  key={p.idProducto}
                  className="gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
                >
                  <View className="flex-row items-start gap-2.5">
                    <View className="h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-100">
                      <Package size={19} color="#64748B" />
                    </View>
                    <View className="min-w-0 flex-1">
                      <View className="flex-row items-start justify-between gap-1.5">
                        <Text
                          className="flex-1 text-xs font-bold text-slate-800"
                          numberOfLines={1}
                        >
                          {p.nombreDescripcion}
                        </Text>
                        <View
                          className={`rounded-full border px-2 py-0.5 ${
                            isOut
                              ? 'border-rose-200 bg-rose-50'
                              : isLow
                                ? 'border-amber-200 bg-amber-50'
                                : 'border-emerald-200 bg-emerald-50'
                          }`}
                        >
                          <Text
                            className={`font-mono text-[10px] font-semibold ${
                              isOut
                                ? 'text-rose-700'
                                : isLow
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                            }`}
                          >
                            {p.stock} {unit}
                          </Text>
                        </View>
                      </View>
                      <Text className="mt-0.5 font-mono text-[10px] text-slate-500">
                        {p.codigoUnico} · {p.idCategoria?.nombre ?? 'General'}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center justify-between border-t border-slate-100 pt-2">
                    <View className="flex-row gap-3">
                      <View>
                        <Text className="text-[9px] text-slate-400">PVP</Text>
                        <Text className="font-mono text-xs font-bold text-slate-900">
                          {formatMoney(p.precioVenta)}
                        </Text>
                      </View>
                      <View>
                        <Text className="text-[9px] text-slate-400">Mayorista</Text>
                        <Text className="font-mono text-[11px] font-medium text-slate-700">
                          {formatMoney(p.precioMayorista ?? p.precioVenta)}
                        </Text>
                      </View>
                      <View>
                        <Text className="text-[9px] text-slate-400">Distrib.</Text>
                        <Text className="font-mono text-[11px] font-medium text-slate-700">
                          {formatMoney(p.precioDistribuidor ?? p.precioVenta)}
                        </Text>
                      </View>
                    </View>

                    <Pressable
                      onPress={() => openEditPrices(p)}
                      className="flex-row items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 active:opacity-80"
                    >
                      <Edit3 size={11} color="#2563EB" />
                      <Text className="text-[10px] font-semibold text-blue-600">
                        Editar Precios
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Bottom Sheet: Actualizar Precios */}
      <Modal
        visible={editingProduct !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingProduct(null)}
      >
        {editingProduct && (
          <View className="flex-1 justify-end bg-slate-900/40">
            <View className="max-h-[75%] rounded-t-3xl border-t border-slate-200 bg-white">
              <View className="mx-auto my-2 h-1 w-10 rounded-full bg-gray-300" />
              <View className="flex-row items-start justify-between border-b border-slate-100 px-4 pb-2.5">
                <View className="min-w-0 flex-1 gap-1 pr-2">
                  <View className="flex-row items-center gap-2">
                    <Text className="text-sm font-bold text-slate-900">
                      Actualizar Precios
                    </Text>
                    <View className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5">
                      <Text className="font-mono text-[10px] font-medium text-emerald-700">
                        Stock: {editingProduct.stock}
                      </Text>
                    </View>
                  </View>
                  <Text className="font-mono text-[11px] text-slate-500" numberOfLines={1}>
                    {editingProduct.nombreDescripcion} · {editingProduct.codigoUnico}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setEditingProduct(null)}
                  className="h-7 w-7 items-center justify-center rounded-full bg-slate-100"
                >
                  <X size={14} color="#64748B" />
                </Pressable>
              </View>

              <ScrollView
                contentContainerStyle={{ padding: 16, gap: 14 }}
                showsVerticalScrollIndicator={false}
              >
                <View className="gap-1">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs font-bold text-slate-800">
                      Precio Venta (Público General)
                    </Text>
                    <Text className="text-[10px] font-semibold text-blue-600">
                      PVP Principal
                    </Text>
                  </View>
                  <View className="flex-row items-center rounded-xl border-2 border-blue-500 bg-slate-50 px-3 py-2">
                    <Text className="mr-1.5 text-xs font-bold text-slate-400">S/</Text>
                    <TextInput
                      value={pricePublic}
                      onChangeText={setPricePublic}
                      keyboardType="decimal-pad"
                      className="flex-1 font-mono text-sm font-bold text-slate-900"
                    />
                  </View>
                </View>

                <View className="gap-1">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs font-medium text-slate-700">
                      Precio Mayorista
                    </Text>
                    <Text className="text-[10px] text-slate-400">Por volumen</Text>
                  </View>
                  <View className="flex-row items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                    <Text className="mr-1.5 text-xs font-bold text-slate-400">S/</Text>
                    <TextInput
                      value={priceWholesale}
                      onChangeText={setPriceWholesale}
                      keyboardType="decimal-pad"
                      className="flex-1 font-mono text-xs font-semibold text-slate-900"
                    />
                  </View>
                </View>

                <View className="gap-1">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs font-medium text-slate-700">
                      Precio Distribuidor
                    </Text>
                    <Text className="text-[10px] text-slate-400">Talleres y obras</Text>
                  </View>
                  <View className="flex-row items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                    <Text className="mr-1.5 text-xs font-bold text-slate-400">S/</Text>
                    <TextInput
                      value={priceDistributor}
                      onChangeText={setPriceDistributor}
                      keyboardType="decimal-pad"
                      className="flex-1 font-mono text-xs font-semibold text-slate-900"
                    />
                  </View>
                </View>

                <View className="flex-row items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/70 p-2.5">
                  <ShieldCheck size={14} color="#2563EB" />
                  <Text className="flex-1 text-[10px] text-blue-900">
                    La actualización de precios se reflejará de inmediato en el catálogo principal
                    y mostrador.
                  </Text>
                </View>

                <Pressable
                  disabled={saving}
                  onPress={handleSavePrices}
                  className="flex-row items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-3 active:opacity-85 disabled:opacity-60"
                >
                  {saving ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Check size={14} color="#FFFFFF" />
                  )}
                  <Text className="text-xs font-medium text-white">
                    Guardar Nuevos Precios
                  </Text>
                </Pressable>
              </ScrollView>
            </View>
          </View>
        )}
      </Modal>
    </View>
  );
}
