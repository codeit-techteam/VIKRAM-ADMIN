import { API_ENDPOINTS } from "@/constants/api-endpoints";
import api, { getApiErrorMessage } from "@/services/api";
import axios from "axios";
import type {
  ApiResponse,
  PaginatedResponse,
  PaginationParams,
} from "@/types/api";
import type { HubInventorySkuDraft } from "@/types/hub-onboarding.types";

export interface CatalogProductVariant {
  id: string;
  attributes?: Record<string, string>;
  attribute?: string | null;
  value?: string | null;
  label: string;
  unit?: string | null;
  displayUnit?: string | null;
  size?: number | string | null;
  sizeUnit?: string | null;
  sku?: string | null;
  price?: number | string;
  sellingPrice?: number | string;
  mrp?: number | string | null;
  discount?: number;
  discountAmount?: number;
  discountPercent?: number;
  stock?: number;
  inStock?: boolean;
  isActive?: boolean;
  imageUrl?: string | null;
  displayOrder?: number;
}

/** Marker stored in altText when production backend has no VIDEO media type yet. */
export const PRODUCT_VIDEO_ALT = "PRODUCT_VIDEO";

export function isProductVideoMedia(input: {
  url?: string | null;
  type?: string | null;
  mimeType?: string | null;
  altText?: string | null;
}): boolean {
  if (input.type === "VIDEO") return true;
  const alt = input.altText?.trim().toUpperCase();
  if (
    alt === PRODUCT_VIDEO_ALT ||
    alt === "__PRODUCT_VIDEO__" ||
    alt === "VIDEO"
  ) {
    return true;
  }
  if (input.mimeType?.toLowerCase().startsWith("video/")) return true;
  const url = input.url?.trim() ?? "";
  const path = url.split("?")[0].split("#")[0].toLowerCase();
  if (/\.(mp4|webm|mov|m4v)$/.test(path)) return true;
  if (path.includes("/videos/") || path.includes("/products/video/"))
    return true;
  return false;
}

export interface CatalogProductImage {
  id: string;
  url: string;
  type?: "IMAGE" | "VIDEO";
  altText?: string | null;
  isPrimary?: boolean;
  displayOrder?: number;
  storageKey?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
  thumbnailUrl?: string | null;
}

export interface CatalogProduct {
  id: string;
  name: string;
  slug?: string;
  sku?: string | null;
  unit: string;
  brand?: string | null;
  description?: string | null;
  retailPrice?: number | string;
  mrp?: number | string | null;
  bulkPrice?: number | string | null;
  bulkThreshold?: number | null;
  status?: string;
  stockLeft?: number;
  fulfilmentAvailable?: number;
  warehouseAvailable?: number;
  warehouseReserved?: number;
  warehouseCurrent?: number;
  entityStatus?: string;
  isVisible?: boolean;
  categoryId?: string;
  category?: { id: string; name: string; slug?: string | null } | null;
  productType?: string | null;
  grade?: string | null;
  images?: CatalogProductImage[];
  variants?: CatalogProductVariant[];
  hasVariants?: boolean;
  defaultVariantId?: string | null;
  hsnCode?: string | null;
  gst?: number | string | null;
}

export interface CatalogCategory {
  id: string;
  name: string;
  slug?: string;
  imageUrl?: string | null;
  iconUrl?: string | null;
  displayOrder?: number;
  isVisible?: boolean;
  status?: string;
  updatedAt?: string;
  _count?: { products?: number; children?: number };
}

export interface CreateCatalogProductInput {
  name: string;
  slug: string;
  sku?: string;
  categoryId: string;
  brand?: string;
  description?: string;
  retailPrice: number;
  mrp?: number;
  bulkPrice?: number | null;
  bulkThreshold?: number | null;
  membershipPrice?: number;
  unit?: string;
  productType?: string | null;
  grade?: string | null;
  isFeatured?: boolean;
  imageUrls?: string[];
  isVisible?: boolean;
  displayOrder?: number;
  gst?: number;
  hsnCode?: string;
  initialStock?: number;
  lowStockThreshold?: number;
  minimumStock?: number;
  maximumStock?: number;
  hasVariants?: boolean;
}

export interface CatalogVariantInput {
  attribute: string;
  customAttribute?: string;
  attributes?: Record<string, string>;
  value: string;
  unit?: string;
  sku?: string;
  price: number;
  mrp?: number;
  stock?: number;
  isActive?: boolean;
  imageUrl?: string;
  displayOrder?: number;
}

function mapProductToSku(
  product: CatalogProduct,
  index: number,
): HubInventorySkuDraft {
  const variant = product.variants?.[0];
  const variantLabel =
    variant?.label ||
    (variant?.size != null
      ? `${variant.size}${variant.sizeUnit ? ` ${variant.sizeUnit}` : ""}`
      : product.unit || "Unit");

  const opening = Math.max(product.stockLeft ?? 50, 10);
  const reorder = Math.max(Math.round(opening * 0.2), 5);
  const safety = Math.max(Math.round(opening * 0.1), 2);

  return {
    id: `catalog-${product.id}${variant ? `-${variant.id}` : ""}`,
    materialId: product.id,
    productId: product.id,
    variantId: variant?.id,
    sku: product.sku || product.id.slice(0, 8).toUpperCase(),
    category: product.category?.name || "Uncategorized",
    productName: product.name,
    variant: variantLabel,
    unit: variant?.displayUnit || product.unit || "Bag",
    openingStock: opening,
    reorderLevel: reorder,
    safetyStock: safety,
    maxStock: Math.max(opening * 3, 100),
    selected: index < 5,
  };
}

function compactPayload<T extends Record<string, unknown>>(
  input: T,
): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null) continue;
    if (typeof value === "string" && value.trim() === "") continue;
    out[key] = value;
  }
  return out as Partial<T>;
}

function forbiddenPropertyNames(message: string): string[] {
  return [...message.matchAll(/property\s+(\w+)\s+should not exist/gi)].map(
    (match) => match[1],
  );
}

async function patchDroppingUnknownProperties<T>(
  request: (payload: Record<string, unknown>) => Promise<T>,
  payload: object,
): Promise<T> {
  let body = compactPayload({ ...payload } as Record<string, unknown>);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await request(body);
    } catch (error) {
      const status = axios.isAxiosError(error)
        ? error.response?.status
        : undefined;
      if (status !== 400) throw error;
      const forbidden = forbiddenPropertyNames(getApiErrorMessage(error));
      if (!forbidden.length) throw error;
      let dropped = false;
      const next = { ...body };
      for (const key of forbidden) {
        if (key in next) {
          delete next[key];
          dropped = true;
        }
      }
      if (!dropped) throw error;
      body = next;
    }
  }
  throw new Error("Request failed with status code 400");
}

export const catalogService = {
  listProducts: async (
    params?: PaginationParams & {
      search?: string;
      categoryId?: string;
      status?: string;
      productType?: string;
      grade?: string;
    },
  ): Promise<PaginatedResponse<CatalogProduct>> => {
    const { data } = await api.get<
      ApiResponse<{
        data: CatalogProduct[];
        meta: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
      }>
    >(API_ENDPOINTS.PRODUCTS.BASE, {
      params: {
        page: params?.page ?? 1,
        limit: params?.limit ?? 20,
        search: params?.search,
        categoryId: params?.categoryId,
        status: params?.status,
        productType: params?.productType,
        grade: params?.grade,
      },
    });

    const payload = data.data;
    return {
      data: payload.data,
      meta: {
        page: payload.meta.page,
        limit: payload.meta.limit,
        total: payload.meta.total,
        totalPages: payload.meta.totalPages,
        hasNextPage: payload.meta.page < payload.meta.totalPages,
        hasPreviousPage: payload.meta.page > 1,
      },
    };
  },

  getProduct: async (id: string): Promise<CatalogProduct> => {
    const { data } = await api.get<ApiResponse<CatalogProduct>>(
      API_ENDPOINTS.PRODUCTS.BY_ID(id),
    );
    return data.data;
  },

  createProduct: async (
    payload: CreateCatalogProductInput,
  ): Promise<CatalogProduct> => {
    return patchDroppingUnknownProperties(async (body) => {
      const { data } = await api.post<ApiResponse<CatalogProduct>>(
        API_ENDPOINTS.PRODUCTS.BASE,
        body,
      );
      return data.data;
    }, payload);
  },

  updateProduct: async (
    id: string,
    payload: Partial<CreateCatalogProductInput> & {
      entityStatus?: string;
      isVisible?: boolean;
      bulkThreshold?: number;
      hasVariants?: boolean;
      unit?: string;
    },
  ): Promise<CatalogProduct> => {
    return patchDroppingUnknownProperties(async (body) => {
      const { data } = await api.patch<ApiResponse<CatalogProduct>>(
        API_ENDPOINTS.PRODUCTS.BY_ID(id),
        body,
      );
      return data.data;
    }, payload);
  },

  deleteProduct: async (id: string): Promise<void> => {
    await api.delete(API_ENDPOINTS.PRODUCTS.BY_ID(id));
  },

  setImages: async (
    id: string,
    images: Array<{
      url: string;
      isPrimary?: boolean;
      altText?: string;
      storageKey?: string;
      mimeType?: string;
      fileSize?: number;
    }>,
  ) => {
    // Production DO currently accepts only url / altText / isPrimary
    // (forbidNonWhitelisted). Drop extra media fields so gallery save works.
    const compatibleImages = images.map((img) => ({
      url: img.url,
      isPrimary: img.isPrimary,
      ...(img.altText ? { altText: img.altText } : {}),
    }));
    return patchDroppingUnknownProperties(
      async (body) => {
        const { data } = await api.patch<ApiResponse<CatalogProduct>>(
          `${API_ENDPOINTS.PRODUCTS.BY_ID(id)}/images`,
          body,
        );
        return data.data;
      },
      { images: compatibleImages },
    );
  },

  setVideo: async (
    id: string,
    payload: {
      url: string;
      storageKey?: string;
      mimeType?: string;
      fileSize?: number;
      thumbnailUrl?: string | null;
    },
  ) => {
    try {
      const { data } = await api.post<ApiResponse<CatalogProduct>>(
        `${API_ENDPOINTS.PRODUCTS.BY_ID(id)}/media/video`,
        compactPayload(payload as Record<string, unknown>),
      );
      return data.data;
    } catch (error) {
      const status = axios.isAxiosError(error)
        ? error.response?.status
        : undefined;
      if (status !== 404) throw error;

      // Production DO fallback: persist video as a gallery row marked PRODUCT_VIDEO.
      const product = await catalogService.getProduct(id);
      for (const img of product.images ?? []) {
        if (!isProductVideoMedia(img)) continue;
        await api.delete(
          `${API_ENDPOINTS.PRODUCTS.BY_ID(id)}/images/${img.id}`,
        );
      }
      await api.post(`${API_ENDPOINTS.PRODUCTS.BY_ID(id)}/images`, {
        url: payload.url,
        altText: PRODUCT_VIDEO_ALT,
        isPrimary: false,
      });
      return catalogService.getProduct(id);
    }
  },

  removeVideo: async (id: string) => {
    try {
      const { data } = await api.delete<ApiResponse<CatalogProduct>>(
        `${API_ENDPOINTS.PRODUCTS.BY_ID(id)}/media/video`,
      );
      return data.data;
    } catch (error) {
      const status = axios.isAxiosError(error)
        ? error.response?.status
        : undefined;
      if (status !== 404) throw error;

      const product = await catalogService.getProduct(id);
      for (const img of product.images ?? []) {
        if (!isProductVideoMedia(img)) continue;
        await api.delete(
          `${API_ENDPOINTS.PRODUCTS.BY_ID(id)}/images/${img.id}`,
        );
      }
      return catalogService.getProduct(id);
    }
  },

  listVariants: async (productId: string): Promise<CatalogProductVariant[]> => {
    const { data } = await api.get<ApiResponse<CatalogProductVariant[]>>(
      API_ENDPOINTS.PRODUCTS.VARIANTS(productId),
    );
    return data.data;
  },

  createVariant: async (
    productId: string,
    payload: CatalogVariantInput,
  ): Promise<CatalogProductVariant> => {
    return patchDroppingUnknownProperties(async (body) => {
      const { data } = await api.post<ApiResponse<CatalogProductVariant>>(
        API_ENDPOINTS.PRODUCTS.VARIANTS(productId),
        body,
      );
      return data.data;
    }, payload);
  },

  updateVariant: async (
    productId: string,
    variantId: string,
    payload: Partial<CatalogVariantInput>,
  ): Promise<CatalogProductVariant> => {
    return patchDroppingUnknownProperties(async (body) => {
      const { data } = await api.patch<ApiResponse<CatalogProductVariant>>(
        API_ENDPOINTS.PRODUCTS.VARIANT(productId, variantId),
        body,
      );
      return data.data;
    }, payload);
  },

  deleteVariant: async (
    productId: string,
    variantId: string,
  ): Promise<void> => {
    await api.delete(API_ENDPOINTS.PRODUCTS.VARIANT(productId, variantId));
  },

  setVariantStatus: async (
    productId: string,
    variantId: string,
    isActive: boolean,
  ): Promise<CatalogProductVariant> => {
    const { data } = await api.patch<ApiResponse<CatalogProductVariant>>(
      API_ENDPOINTS.PRODUCTS.VARIANT_STATUS(productId, variantId),
      { isActive },
    );
    return data.data;
  },

  duplicateVariant: async (
    productId: string,
    variantId: string,
  ): Promise<CatalogProductVariant> => {
    const { data } = await api.post<ApiResponse<CatalogProductVariant>>(
      API_ENDPOINTS.PRODUCTS.VARIANT_DUPLICATE(productId, variantId),
    );
    return data.data;
  },

  reorderVariants: async (
    productId: string,
    variantIds: string[],
  ): Promise<CatalogProductVariant[]> => {
    const { data } = await api.patch<ApiResponse<CatalogProductVariant[]>>(
      API_ENDPOINTS.PRODUCTS.VARIANTS_REORDER(productId),
      { variantIds },
    );
    return data.data;
  },

  listCategories: async (): Promise<CatalogCategory[]> => {
    const { data } = await api.get<ApiResponse<CatalogCategory[]>>(
      API_ENDPOINTS.CATEGORIES.BASE,
    );
    return data.data;
  },

  getCategory: async (id: string): Promise<CatalogCategory> => {
    const { data } = await api.get<ApiResponse<CatalogCategory>>(
      API_ENDPOINTS.CATEGORIES.BY_ID(id),
    );
    return data.data;
  },

  createCategory: async (payload: {
    name: string;
    slug: string;
    displayOrder?: number;
    imageUrl?: string;
    iconUrl?: string;
    isVisible?: boolean;
    status?: string;
  }) => {
    const { data } = await api.post<ApiResponse<CatalogCategory>>(
      API_ENDPOINTS.CATEGORIES.BASE,
      payload,
    );
    return data.data;
  },

  updateCategory: async (
    id: string,
    payload: Partial<{
      name: string;
      displayOrder: number;
      imageUrl: string;
      iconUrl: string;
      isVisible: boolean;
      status: string;
    }>,
  ) => {
    const { data } = await api.patch<ApiResponse<CatalogCategory>>(
      API_ENDPOINTS.CATEGORIES.BY_ID(id),
      payload,
    );
    return data.data;
  },

  deleteCategory: async (id: string) => {
    await api.delete(API_ENDPOINTS.CATEGORIES.BY_ID(id));
  },

  reorderCategories: async (
    items: Array<{ id: string; displayOrder: number }>,
  ) => {
    await api.patch(API_ENDPOINTS.CATEGORIES.REORDER, { items });
  },

  toggleCategory: async (id: string) => {
    const { data } = await api.patch<ApiResponse<CatalogCategory>>(
      `${API_ENDPOINTS.CATEGORIES.BY_ID(id)}/toggle`,
    );
    return data.data;
  },

  fetchInventorySkus: async (): Promise<HubInventorySkuDraft[]> => {
    const result = await catalogService.listProducts({ page: 1, limit: 100 });
    return result.data.map((product, index) => mapProductToSku(product, index));
  },
};
