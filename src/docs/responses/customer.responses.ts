import { z } from "zod";
import {
  discountTypeSchema,
  isoDateTimeSchema,
  messageResponseSchema,
  nullableIsoDateTimeSchema,
  orderIssueStatusSchema,
  orderIssueTypeSchema,
  unitTypeSchema,
} from "./shared.responses.ts";
import type { EndpointResponsesMap } from "./types.ts";

const deliveryAreaSummaryItemSchema = z
  .object({
    id: z.number().int(),
    name: z.string(),
    zoneId: z.number().int(),
    zoneName: z.string(),
    baseDeliveryFeePiasters: z.number().int().optional(),
    extraStoreFeePiasters: z.number().int().optional(),
    description: z.string().optional(),
  })
  .strict();

const customerAddressSchema = z
  .object({
    id: z.number().int(),
    userId: z.number().int(),
    areaId: z.number().int(),
    label: z.string(),
    street: z.string(),
    building: z.string().nullable(),
    floor: z.string().nullable(),
    apartment: z.string().nullable(),
    landmark: z.string().nullable(),
    phone: z.string(),
    secondaryPhone: z.string().nullable(),
    lat: z.number(),
    lng: z.number(),
    isDefault: z.boolean(),
    createdAt: isoDateTimeSchema,
    areaName: z.string().nullable(),
    zoneId: z.number().int().nullable(),
    zoneName: z.string().nullable(),
    areaMatchType: z.enum(["direct", "nearest"]).nullable(),
    areaDistanceMeters: z.number().nullable(),
    isSupported: z.boolean(),
  })
  .strict();

const bannerItemSchema = z
  .object({
    id: z.number().int(),
    imageUrl: z.string(),
    sortOrder: z.number().int(),
  })
  .strict();

const categoryItemSchema = z
  .object({
    id: z.number().int(),
    slug: z.string(),
    name: z.string(),
    iconUrl: z.string().nullable(),
    allowMultiStop: z.boolean(),
    sortOrder: z.number().int(),
  })
  .strict();

const headerDeliveryTimeSchema = z
  .object({
    baseDeliveryMinutes: z.number().int(),
    extraStopDeliveryMinutes: z.number().int(),
    bufferMinutes: z.number().int(),
    minMinutes: z.number().int(),
    maxMinutes: z.number().int(),
    source: z.enum(["nearest_shipping_company", "default_settings"]),
    nearestCompanyDistanceMeters: z.number().nullable(),
  })
  .strict();

const serviceCoverageSchema = z
  .object({
    supported: z.boolean(),
    region: z
      .object({
        code: z.string(),
        name: z.string(),
      })
      .strict()
      .nullable(),
    message: z.string().nullable(),
  })
  .strict();

const customerStoreListItemSchema = z
  .object({
    id: z.number().int(),
    name: z.string(),
    logoUrl: z.string().nullable(),
    coverUrl: z.string().nullable(),
    addressText: z.string().nullable(),
    categoryId: z.number().int(),
    categoryName: z.string(),
    isOpen: z.boolean(),
    closesAt: z.string().nullable(),
    opensAt: z.string().nullable(),
    opensInDays: z.number().int().nullable(),
    hasOffers: z.boolean(),
    maxDiscountPercent: z.number().nullable(),
    isNew: z.boolean(),
    ratingAvg: z.number(),
    ratingCount: z.number().int(),
    distanceMeters: z.number().nullable(),
  })
  .strict();

const featuredProductItemSchema = z
  .object({
    productId: z.number().int(),
    name: z.string(),
    featuredLabel: z.string().nullable(),
    storeId: z.number().int(),
    storeName: z.string(),
    categoryId: z.number().int(),
    imageUrl: z.string().nullable(),
    variantId: z.number().int().nullable(),
    variantLabel: z.string().nullable(),
    variantCount: z.number().int(),
    unitType: unitTypeSchema,
    pricePiasters: z.number().int().nullable(),
    startingPricePiasters: z.number().int().nullable(),
    discountType: discountTypeSchema.nullable(),
    discountValue: z.number().int().nullable(),
    discountEndsAt: nullableIsoDateTimeSchema,
    isOpen: z.boolean(),
  })
  .strict();

const customerVariantSchema = z
  .object({
    id: z.number().int(),
    label: z.string(),
    unitType: unitTypeSchema,
    pricePiasters: z.number().int().nullable(),
    finalPricePiasters: z.number().int().nullable(),
    discountType: discountTypeSchema.nullable(),
    discountValue: z.number().int().nullable(),
    discountEndsAt: nullableIsoDateTimeSchema,
    isAvailable: z.boolean(),
  })
  .strict();

const customerProductDetailSchema = z
  .object({
    id: z.number().int(),
    subCategoryId: z.number().int().nullable(),
    masterProductId: z.number().int().nullable(),
    name: z.string(),
    description: z.string().nullable(),
    unitType: unitTypeSchema,
    barcode: z.string().nullable(),
    isAvailable: z.boolean(),
    maxQtyPerOrder: z.number().int().nullable(),
    images: z.array(z.string()),
    variants: z.array(customerVariantSchema),
  })
  .strict();

const customerSubCategorySchema = z
  .object({
    id: z.number().int(),
    storeId: z.number().int(),
    name: z.string(),
    sortOrder: z.number().int(),
    isActive: z.boolean(),
  })
  .strict();

export const customerIssueSchema = z
  .object({
    id: z.number().int(),
    orderId: z.number().int(),
    orderNumber: z.string().nullable(),
    orderStopId: z.number().int().nullable(),
    issueType: orderIssueTypeSchema,
    description: z.string(),
    photoUrl: z.string().nullable(),
    status: orderIssueStatusSchema,
    adminReply: z.string().nullable(),
    repliedAt: nullableIsoDateTimeSchema,
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
  })
  .strict();

const customerProfileSchema = z
  .object({
    id: z.number().int(),
    name: z.string(),
    email: z.string().nullable(),
    phone: z.string().nullable(),
    avatarUrl: z.string().nullable(),
    hasPassword: z.boolean(),
    createdAt: isoDateTimeSchema,
    unpaidDebtPiasters: z.number().int(),
    ordersCount: z.number().int(),
  })
  .strict();

const SAMPLE_ADDRESS = {
  id: 3,
  userId: 9,
  areaId: 1,
  label: "المنزل",
  street: "شارع الجمهورية",
  building: "12",
  floor: "3",
  apartment: "5",
  landmark: "بجوار المسجد الكبير",
  phone: "01012345678",
  secondaryPhone: null,
  lat: 31.095,
  lng: 31.3035,
  isDefault: true,
  createdAt: "2026-12-20T10:00:00.000Z",
  areaName: "مدينة نبروه",
  zoneId: 1,
  zoneName: "مدينة نبروه",
  areaMatchType: "direct",
  areaDistanceMeters: 12,
  isSupported: true,
};

const SAMPLE_BANNER = {
  id: 1,
  imageUrl: "/uploads/banners/example-banner.webp",
  sortOrder: 0,
};

const SAMPLE_CATEGORY = {
  id: 1,
  slug: "supermarket",
  name: "سوبر ماركت",
  iconUrl: "/uploads/categories/supermarket.webp",
  allowMultiStop: true,
  sortOrder: 1,
};

const SAMPLE_STORE = {
  id: 1,
  name: "سوبر ماركت البركة",
  logoUrl: "/uploads/stores/al-baraka-logo.webp",
  coverUrl: "/uploads/stores/al-baraka-cover.webp",
  addressText: "نبروه - شارع الثورة",
  categoryId: 1,
  categoryName: "سوبر ماركت",
  isOpen: true,
  closesAt: "23:59",
  opensAt: null,
  opensInDays: null,
  hasOffers: true,
  maxDiscountPercent: 15,
  isNew: false,
  ratingAvg: 4.8,
  ratingCount: 34,
  distanceMeters: 850,
};

const SAMPLE_FEATURED = {
  productId: 10,
  name: "لبن جهينة كامل الدسم 1 لتر",
  featuredLabel: "الأكثر مبيعاً",
  storeId: 1,
  storeName: "سوبر ماركت البركة",
  categoryId: 1,
  imageUrl: "/uploads/products/milk-1l.webp",
  variantId: 20,
  variantLabel: "عبوة 1 لتر",
  variantCount: 2,
  unitType: "pack",
  pricePiasters: 5000,
  startingPricePiasters: 4500,
  discountType: "percentage",
  discountValue: 10,
  discountEndsAt: "2026-12-31T21:59:59.000Z",
  isOpen: true,
};

const SAMPLE_DELIVERY_TIME = {
  baseDeliveryMinutes: 25,
  extraStopDeliveryMinutes: 10,
  bufferMinutes: 10,
  minMinutes: 25,
  maxMinutes: 35,
  source: "nearest_shipping_company",
  nearestCompanyDistanceMeters: 1200,
};

const SAMPLE_PRODUCT_DETAIL = {
  id: 10,
  subCategoryId: 1,
  masterProductId: 5,
  name: "لبن جهينة كامل الدسم 1 لتر",
  description: "حليب طبيعي كامل الدسم معبأ حرارياً",
  unitType: "pack",
  barcode: "6221000000001",
  isAvailable: true,
  maxQtyPerOrder: 6,
  images: ["/uploads/products/milk-1l.webp"],
  variants: [
    {
      id: 20,
      label: "عبوة 1 لتر",
      unitType: "pack",
      pricePiasters: 5000,
      finalPricePiasters: 4500,
      discountType: "percentage",
      discountValue: 10,
      discountEndsAt: "2026-12-31T21:59:59.000Z",
      isAvailable: true,
    },
  ],
};

const SAMPLE_PROFILE = {
  id: 9,
  name: "محمد علي",
  email: "customer@example.com",
  phone: "01012345678",
  avatarUrl: "/uploads/avatars/customer-9.webp",
  hasPassword: true,
  createdAt: "2026-12-01T12:00:00.000Z",
  unpaidDebtPiasters: 0,
  ordersCount: 12,
};

const SAMPLE_ISSUE = {
  id: 4,
  orderId: 42,
  orderNumber: "OI-482910",
  orderStopId: 88,
  issueType: "missing_item",
  description: "عبوة اللبن غير موجودة في الشنطة",
  photoUrl: "/uploads/issues/issue-4.webp",
  status: "resolved",
  adminReply: "تم التواصل مع المتجر وإعادة المبلغ لحسابك",
  repliedAt: "2026-12-27T18:00:00.000Z",
  createdAt: "2026-12-27T15:30:00.000Z",
  updatedAt: "2026-12-27T18:00:00.000Z",
};

export const customerResponses: EndpointResponsesMap = {
  "GET /api/v1/customer/delivery-areas": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          showDeliveryFeeBeforeCart: z.boolean(),
          areas: z.array(deliveryAreaSummaryItemSchema),
        })
        .strict(),
      body: {
        showDeliveryFeeBeforeCart: true,
        areas: [
          {
            id: 1,
            name: "مدينة نبروه",
            zoneId: 1,
            zoneName: "مدينة نبروه",
            baseDeliveryFeePiasters: 1500,
            extraStoreFeePiasters: 1000,
            description: "التوصيل يبدأ من 15 ج.م، +10 ج.م لكل محل إضافي",
          },
          {
            id: 2,
            name: "خارج مدينة نبروه (القرى التابعة للمدينة)",
            zoneId: 2,
            zoneName: "خارج مدينة نبروه (القرى التابعة للمدينة)",
            baseDeliveryFeePiasters: 3000,
            extraStoreFeePiasters: 1000,
            description: "التوصيل يبدأ من 30 ج.م، +10 ج.م لكل محل إضافي",
          },
        ],
      },
    },
  ],
  "GET /api/v1/customer/addresses": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ addresses: z.array(customerAddressSchema) }).strict(),
      body: { addresses: [SAMPLE_ADDRESS] },
    },
  ],
  "POST /api/v1/customer/addresses": [
    {
      name: "201 Created",
      status: 201,
      statusText: "Created",
      schema: z.object({ address: customerAddressSchema }).strict(),
      body: { address: SAMPLE_ADDRESS },
    },
  ],
  "PATCH /api/v1/customer/addresses/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ address: customerAddressSchema }).strict(),
      body: { address: { ...SAMPLE_ADDRESS, label: "العمل", isDefault: false } },
    },
  ],
  "DELETE /api/v1/customer/addresses/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: messageResponseSchema,
      body: { message: "تم حذف العنوان بنجاح" },
    },
  ],
  "GET /api/v1/customer/banners": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ banners: z.array(bannerItemSchema) }).strict(),
      body: { banners: [SAMPLE_BANNER] },
    },
  ],
  "GET /api/v1/customer/categories": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ categories: z.array(categoryItemSchema) }).strict(),
      body: { categories: [SAMPLE_CATEGORY] },
    },
  ],
  "GET /api/v1/customer/home": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          banners: z.array(bannerItemSchema),
          categories: z.array(categoryItemSchema),
          nearbyStores: z.array(customerStoreListItemSchema),
          featuredProducts: z.array(featuredProductItemSchema),
          deliveryTime: headerDeliveryTimeSchema,
          serviceCoverage: serviceCoverageSchema.nullable(),
        })
        .strict(),
      body: {
        banners: [SAMPLE_BANNER],
        categories: [SAMPLE_CATEGORY],
        nearbyStores: [SAMPLE_STORE],
        featuredProducts: [SAMPLE_FEATURED],
        deliveryTime: SAMPLE_DELIVERY_TIME,
        serviceCoverage: {
          supported: true,
          region: { code: "nabroh", name: "مركز نبروه" },
          message: null,
        },
      },
    },
  ],
  "GET /api/v1/customer/app-settings": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          supportPhone: z.string().nullable(),
          supportWhatsapp: z.string().nullable(),
          supportEmail: z.string().nullable(),
          termsUrl: z.string().nullable(),
          minOrderEnabled: z.boolean(),
          minOrderAmountPiasters: z.number().int().nullable(),
          baseDeliveryMinutes: z.number().int(),
          extraStopDeliveryMinutes: z.number().int(),
          deliveryTimeBufferMinutes: z.number().int(),
          deliveryTime: headerDeliveryTimeSchema,
        })
        .strict(),
      body: {
        supportPhone: "01000000000",
        supportWhatsapp: "201000000000",
        supportEmail: "support@example.com",
        termsUrl: "https://example.com/terms",
        minOrderEnabled: true,
        minOrderAmountPiasters: 5000,
        baseDeliveryMinutes: 25,
        extraStopDeliveryMinutes: 10,
        deliveryTimeBufferMinutes: 10,
        deliveryTime: SAMPLE_DELIVERY_TIME,
      },
    },
  ],
  "GET /api/v1/customer/stores": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ stores: z.array(customerStoreListItemSchema) }).strict(),
      body: { stores: [SAMPLE_STORE] },
    },
  ],
  "GET /api/v1/customer/stores/{id}/products": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          store: z
            .object({
              id: z.number().int(),
              name: z.string(),
              logoUrl: z.string().nullable(),
              coverUrl: z.string().nullable(),
              isOpen: z.boolean(),
              closesAt: z.string().nullable(),
              opensAt: z.string().nullable(),
              opensInDays: z.number().int().nullable(),
              hasOffers: z.boolean(),
              maxDiscountPercent: z.number().nullable(),
              isNew: z.boolean(),
              ratingAvg: z.number(),
              ratingCount: z.number().int(),
              distanceMeters: z.number().nullable(),
            })
            .strict(),
          subCategories: z.array(customerSubCategorySchema),
          products: z.array(customerProductDetailSchema),
        })
        .strict(),
      body: {
        store: {
          id: 1,
          name: "سوبر ماركت البركة",
          logoUrl: "/uploads/stores/al-baraka-logo.webp",
          coverUrl: "/uploads/stores/al-baraka-cover.webp",
          isOpen: true,
          closesAt: "23:59",
          opensAt: null,
          opensInDays: null,
          hasOffers: true,
          maxDiscountPercent: 15,
          isNew: false,
          ratingAvg: 4.8,
          ratingCount: 34,
          distanceMeters: 850,
        },
        subCategories: [
          { id: 1, storeId: 1, name: "الألبان والأجبان", sortOrder: 1, isActive: true },
        ],
        products: [SAMPLE_PRODUCT_DETAIL],
      },
    },
  ],
  "GET /api/v1/customer/products/featured": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ products: z.array(featuredProductItemSchema) }).strict(),
      body: { products: [SAMPLE_FEATURED] },
    },
  ],
  "GET /api/v1/customer/products/search": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          results: z.array(
            z
              .object({
                productId: z.number().int(),
                name: z.string(),
                storeId: z.number().int(),
                storeName: z.string(),
                categoryId: z.number().int(),
                imageUrl: z.string().nullable(),
                variantLabel: z.string().nullable(),
                variantCount: z.number().int(),
                pricePiasters: z.number().int().nullable(),
                startingPricePiasters: z.number().int().nullable(),
              })
              .strict(),
          ),
        })
        .strict(),
      body: {
        results: [
          {
            productId: 10,
            name: "لبن جهينة كامل الدسم 1 لتر",
            storeId: 1,
            storeName: "سوبر ماركت البركة",
            categoryId: 1,
            imageUrl: "/uploads/products/milk-1l.webp",
            variantLabel: "عبوة 1 لتر",
            variantCount: 2,
            pricePiasters: 5000,
            startingPricePiasters: 4500,
          },
        ],
      },
    },
  ],
  "GET /api/v1/customer/products/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          product: customerProductDetailSchema,
          store: z
            .object({
              id: z.number().int(),
              name: z.string(),
              isOpen: z.boolean(),
              estimatedDeliveryMinutes: z.number().int(),
            })
            .strict(),
        })
        .strict(),
      body: {
        product: SAMPLE_PRODUCT_DETAIL,
        store: {
          id: 1,
          name: "سوبر ماركت البركة",
          isOpen: true,
          estimatedDeliveryMinutes: 25,
        },
      },
    },
  ],
  "GET /api/v1/customer/stores/{id}": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          store: z
            .object({
              id: z.number().int(),
              name: z.string(),
              logoUrl: z.string().nullable(),
              coverUrl: z.string().nullable(),
              categoryId: z.number().int(),
              categoryName: z.string(),
              phone: z.string(),
              addressText: z.string().nullable(),
              isOpen: z.boolean(),
              closesAt: z.string().nullable(),
              opensAt: z.string().nullable(),
              opensInDays: z.number().int().nullable(),
              hasOffers: z.boolean(),
              maxDiscountPercent: z.number().nullable(),
              isNew: z.boolean(),
              distanceMeters: z.number().nullable(),
              estimatedDeliveryMinutes: z.number().int(),
              ratingAvg: z.number(),
              ratingCount: z.number().int(),
              workingHours: z.array(
                z
                  .object({
                    dayOfWeek: z.number().int(),
                    openTime: z.string(),
                    closeTime: z.string(),
                    isClosedDay: z.boolean(),
                  })
                  .strict(),
              ),
            })
            .strict(),
        })
        .strict(),
      body: {
        store: {
          id: 1,
          name: "سوبر ماركت البركة",
          logoUrl: "/uploads/stores/al-baraka-logo.webp",
          coverUrl: "/uploads/stores/al-baraka-cover.webp",
          categoryId: 1,
          categoryName: "سوبر ماركت",
          phone: "01055551111",
          addressText: "نبروه - شارع الثورة",
          isOpen: true,
          closesAt: "23:59",
          opensAt: null,
          opensInDays: null,
          hasOffers: true,
          maxDiscountPercent: 15,
          isNew: false,
          distanceMeters: 850,
          estimatedDeliveryMinutes: 25,
          ratingAvg: 4.8,
          ratingCount: 34,
          workingHours: [
            { dayOfWeek: 0, openTime: "08:00", closeTime: "23:59", isClosedDay: false },
          ],
        },
      },
    },
  ],
  "GET /api/v1/customer/issues": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ issues: z.array(customerIssueSchema) }).strict(),
      body: { issues: [SAMPLE_ISSUE] },
    },
  ],
  "GET /api/v1/customer/me": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ customer: customerProfileSchema }).strict(),
      body: { customer: SAMPLE_PROFILE },
    },
  ],
  "PATCH /api/v1/customer/me": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ customer: customerProfileSchema }).strict(),
      body: { customer: { ...SAMPLE_PROFILE, name: "محمد علي حسن" } },
    },
  ],
  "POST /api/v1/customer/me/email/request": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          message: z.string(),
          expiresInSeconds: z.number().int(),
        })
        .strict(),
      body: {
        message: "تم إرسال رمز التحقق إلى البريد الإلكتروني الجديد",
        expiresInSeconds: 300,
      },
    },
  ],
  "POST /api/v1/customer/me/email/verify": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z.object({ customer: customerProfileSchema }).strict(),
      body: { customer: { ...SAMPLE_PROFILE, email: "newemail@example.com" } },
    },
  ],
  "PATCH /api/v1/customer/me/password": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: z
        .object({
          message: z.string(),
          requiresRelogin: z.literal(false),
          hasPassword: z.literal(true),
        })
        .strict(),
      body: {
        message: "تم تحديث كلمة المرور بنجاح",
        requiresRelogin: false,
        hasPassword: true,
      },
    },
  ],
  "DELETE /api/v1/customer/me": [
    {
      name: "200 OK",
      status: 200,
      statusText: "OK",
      schema: messageResponseSchema,
      body: {
        message: "تم إغلاق الحساب بنجاح. يتم الاحتفاظ بسجل الطلبات لأغراض التوثيق والمحاسبة.",
      },
    },
  ],
};
