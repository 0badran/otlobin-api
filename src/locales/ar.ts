import { BRAND_NAME_AR } from "../config/constants.ts";

/**
 * المصدر المركزي الوحيد لجميع رسائل وإشعارات الـ API الموجهة للمستخدمين باللهجة المصرية.
 *
 * ملاحظة: أكواد الأخطاء (`error.code`) ورسائل الأخطاء الداخلية للمطورين (`throw new Error(...)`)
 * تبقى في مواضعها داخل الكود، بينما جميع الرسائل النصية الظاهرة للمستخدم تُقرأ من هنا.
 */
export const MESSAGES = {
  common: {
    notFound: "الحاجة اللي بتدور عليها مش موجودة",
    routeNotFound: "الرابط ده مش موجود",
    unauthorized: "سجّل دخولك الأول عشان تكمل",
    forbidden: "ملكش صلاحية تعمل الخطوة دي",
    serviceUnavailable: "الخدمة مش شغالة دلوقتي، جرب تاني بعد شوية",
    validationError: "البيانات اللي دخلتها مش مظبوطة",
    invalidInput: "البيانات اللي دخلتها مش صح",
    nothingToUpdate: "مفيش بيانات جديدة تتعدل",
    duplicateRecord: "الحاجة دي متسجلة قبل كده",
    unexpectedError: "حصلت مشكلة غير متوقعة، جرب تاني بعد شوية",
    accountNotFound: "الحساب ده مش موجود",
    accountBanned: "الحساب ده موقوف",
    accountInactive: "الحساب ده مش مفعّل",
    phoneTaken: "رقم الموبايل ده متسجل قبل كده",
    phoneTakenByOther: "رقم الموبايل ده مستخدم في حساب تاني",
    ownerPhoneTaken: "رقم موبايل صاحب المحل متسجل قبل كده",
    orderNotFound: "الطلب ده مش موجود",
    stopNotFound: "طلب المحل ده مش موجود",
    storeNotFound: "المحل ده مش موجود",
    productNotFound: "المنتج ده مش موجود",
    masterProductNotFound: "المنتج الأساسي مش موجود",
    invalidPassword: "كلمة السر غلط",
    invalidCurrentPassword: "كلمة السر الحالية غلط",
    noPasswordToChange: "الحساب ده ملوش كلمة سر تتغير",
    passwordChanged: "تم تغيير كلمة السر بنجاح",
    goodsAlreadyPickedUpReassign:
      "المندوب استلم الطلب من أحد المحلات فعلاً، فمينفعش نعيّن مندوب تاني",
    cannotReassignInOrderStage: "مينفعش نغيّر المندوب في المرحلة دي من الطلب",
    noActiveOtp: "مفيش كود تأكيد شغال للإيميل ده",
    otpExpired: "كود التأكيد انتهت صلاحيته، اطلب كود جديد",
    otpLocked: "جربت الكود غلط كتير، اطلب كود جديد",
    invalidOtp: "كود التأكيد غلط",
  },

  validation: {
    invalidEgyptPhone: "رقم الموبايل المصري مش مظبوط",
    invalidEmail: "الإيميل مش مظبوط",
    enterValidEmail: "دخل إيميل صح",
    emailMaxLength: "الإيميل مينفعش يزيد عن 160 حرف",
    invalidUrlProtocol: "الرابط لازم يبدأ بـ http:// أو https://",
    invalidDateTimeFormat: "صيغة التاريخ أو الوقت مش مظبوطة",
    invalidTimeFormat: "صيغة الوقت مش مظبوطة",
    coordsPaired: "لازم تبعت خط العرض وخط الطول مع بعض",
    fromBeforeTo: "تاريخ البداية لازم يكون قبل تاريخ النهاية",
    otpLength: (length: number) => `الكود لازم يكون ${length} أرقام`,
    otpVerifyLength: (length: number) => `كود التأكيد لازم يكون ${length} أرقام`,
    invalidBirthDate: (minAge: number, maxAge: number) =>
      `دخل تاريخ ميلاد صح (العمر لازم يكون بين ${minAge} و ${maxAge} سنة)`,
    invalidExistingProductImageUrl: "رابط صورة المنتج مش مظبوط",
  },

  rateLimit: {
    otpSend: "طلبت أكواد تأكيد كتير، استنى شوية وجرب تاني",
    authAttempt: "حاولت تسجل دخول كتير، استنى شوية وجرب تاني",
    stopOtpVerify: "جربت كود التحقق كتير، استنى شوية وجرب تاني",
    geoCheck: "عملت فحص للموقع كتير ورا بعض، استنى شوية وجرب تاني",
    geoReverse: "طلبت تحديد العنوان كتير ورا بعض، استنى شوية وجرب تاني",
  },

  media: {
    invalidImageType: "المسموح بس صور بصيغة JPEG أو PNG أو WebP",
    invalidImageFile: "ملف الصورة بايظ أو مش مظبوط",
    fileSizeExceeded: "حجم الصورة كبير، الحد الأقصى 5 ميجابايت",
    uploadFailed: "معرفناش نرفع الملف، اتأكد من الملف وجرب تاني",
    noPhotoUploaded: "لسه ما رفعتش صورة",
    noBannerUploaded: "لسه ما رفعتش صورة البانر",
    noCoverUploaded: "لسه ما رفعتش صورة الغلاف",
    atLeastOneImageRequired: "لازم ترفع صورة واحدة على الأقل",
    existingImageNotFound: "صورة المنتج اللي اخترتها مش موجودة",
  },

  auth: {
    otpSent: "بعتنالك كود التأكيد على الإيميل",
    loggedOut: "تم تسجيل الخروج من الجهاز ده",
    loggedOutAll: "تم تسجيل الخروج من كل الأجهزة التانية",
    deviceTokenRegistered: "تم تفعيل إشعارات الجهاز بنجاح",
    deviceTokenDeactivated: "تم إيقاف إشعارات الجهاز ده",
    invalidToken: "الجلسة انتهت، سجّل دخولك تاني",
    accountInactiveOrMissing: "الحساب ده مش مفعّل أو مش موجود",
    tokenRevoked: "تم تسجيل الخروج من الجلسة دي، سجّل دخولك تاني",
    useStaffLogin: "الحساب ده بيدخل من شاشة دخول الإدارة والموظفين",
    invalidRegistrationToken: "وقت تأكيد الإيميل خلص، أكّده تاني عشان تكمل",
    emailMismatch: "الإيميل ده مش نفس الإيميل اللي اتأكد",
    emailTaken: "الإيميل ده متسجل قبل كده",
    emailTakenByOtherProvider: "الإيميل ده متسجل قبل كده بطريقة دخول تانية",
    invalidEmailOrPassword: "الإيميل أو كلمة السر غلط",
    invalidCredentials: "بيانات الدخول غلط",
    verifiedEmailRequiredFirstLogin: "لازم يكون عندك إيميل متأكد في أول تسجيل دخول",
    sessionExpired: "الجلسة انتهت، سجّل دخولك تاني",
    sessionInvalidated: "الجلسة مبقيتش شغالة، سجّل دخولك تاني",
    noPasswordToVerify: "الحساب ده ملوش كلمة سر عشان نأكدها",
    phoneRequired: "الحساب ده مفيش عليه رقم موبايل",
    emailNotConfigured: "خدمة الإيميل مش متاحة دلوقتي",
    googleNotConfigured: "الدخول بجوجل مش متاح دلوقتي",
    googleVerifyFailed: "معرفناش نتأكد من حساب جوجل، جرب تاني",
    googleEmailMissing: "معرفناش نتأكد من حساب جوجل لأن الإيميل ناقص أو مش متأكد",
    appleNotConfigured: "الدخول بأبل مش متاح دلوقتي",
    appleVerifyFailed: "معرفناش نتأكد من حساب أبل، جرب تاني",
  },

  geo: {
    outOfCoverage: "لسه موصلناش للمنطقة دي دلوقتي",
    noActiveDeliveryArea: "مفيش مناطق توصيل شغالة دلوقتي",
    deliveryFeeSummary: (baseEgp: number, extraEgp: number) =>
      `التوصيل بيبدأ من ${baseEgp} ج.م، و+${extraEgp} ج.م لكل محل زيادة`,
  },

  shippingCompany: {
    notFound: "شركة الشحن مش موجودة",
    driverNotFound: "المندوب ده مش موجود في الشركة دي",
    orderNotFound: "الطلب ده مش موجود عند الشركة دي",
    orderAlreadyAssigned: "الطلب ده متعيّن له مندوب فعلاً",
    orderNotReadyForAssignment: "الطلب لسه مش جاهز يتعيّن له مندوب",
    goodsAlreadyPickedUpAssign:
      "المندوب استلم الطلب من أحد المحلات فعلاً، فمينفعش نعيّنه تاني",
    driverInactive: "حساب المندوب مش مفعّل",
    driverNotAvailable: "المندوب مش فاضي دلوقتي",
    driverAlreadyAssignedToOrder: "المندوب ده متعيّن للطلب ده فعلاً",
    collectionOnlyDelivered: "تأكيد التحصيل للطلبات اللي اتسلمت بس",
    collectionAlreadyConfirmed: "التحصيل متأكد قبل كده",
  },

  driver: {
    profileNotFound: "ملف المندوب مش موجود",
    assignedStopNotFound: "المحل ده مش موجود ضمن طلباتك",
    stopNotReadyForArrival: "لسه بدري على تأكيد الوصول للمحل ده",
    stopNotReadyForReturnArrival: "الطلب مش في حالة إرجاع عشان تأكد وصولك للمحل",
    outOfGeofence: (distanceMeters: number, maxMeters: number) =>
      `إنت بعيد عن المحل بـ ${distanceMeters} متر (المسموح لحد ${maxMeters} متر بس)`,
    assignedOrderNotFound: "الطلب ده مش موجود عندك",
    orderNotOutForDeliveryYet: "الطلب لسه مش في مرحلة التوصيل",
    orderNotOutForDelivery: "الطلب مش في مرحلة التوصيل",
  },

  store: {
    noStoreAssigned: "الحساب ده مش مربوط بأي محل",
    invalidCategory: "القسم اللي اخترته مش موجود أو مش شغال",
    joinRequestPending: "في طلب انضمام بيتراجع فعلاً لنفس الرقم ده",
    subCategoryNotFound: "القسم الفرعي ده مش موجود",
    categoryMismatchWarning: "المنتج ده مش من قسم محلك، بس عادي تقدر تضيفه",
    barcodeNotFound: "ملقيناش الباركود ده، تقدر تضيفه كمنتج جديد",
    barcodeWithoutArabicName: "لقينا الباركود بس من غير اسم عربي، تقدر تضيفه كمنتج جديد",
    masterProductNotApproved: "المنتج ده في الكتالوج لسه ماتوافقش عليه فمينفعش تربطه دلوقتي",
    barcodeAlreadyExists: "عندك منتج بنفس الباركود ده فعلاً في محلك",
    variantNotFound: "الحجم ده مش موجود",
    archivedProductNotFound: "المنتج المؤرشف ده مش موجود",
    productArchived: "تم أرشفة المنتج بنجاح",
    stopNotAwaitingConfirmation: "الطلب مش مستني تأكيد المحل",
    halfItemsUnavailableReason: "المحل مقدرش يوفر نص أصناف الطلب أو أكتر",
    stopCannotBeRejected: "مينفعش ترفض الطلب في حالته الحالية",
    defaultRejectReason: "المحل مقدرش يقبل الطلب",
    emergencyCancelBeforePickupOnly: "الإلغاء الطارئ مسموح قبل الاستلام بس",
    defaultEmergencyCancelReason: "إلغاء طارئ من المحل",
    driverNotArrived: "المندوب لسه موصلش المحل",
    stopNotReturning: "الطلب مش في حالة إرجاع",
  },

  customer: {
    addressNotFound: "العنوان ده مش موجود",
    selectedAddressNotFound: "العنوان اللي اخترته مش موجود",
    addressDeleted: "تم حذف العنوان بنجاح",
    emailOtpSent: "بعتنالك كود التأكيد على الإيميل الجديد",
    emailUnchanged: "ده نفس الإيميل المتسجل على حسابك فعلاً",
    emailTakenByOther: "الإيميل ده مستخدم في حساب تاني",
    passwordUpdated: "تم تحديث كلمة السر بنجاح",
    currentPasswordRequired: "دخل كلمة السر الحالية الأول",
    passwordRequiredForClose: "دخل كلمة السر عشان تأكد قفل الحساب",
    accountClosed: "تم قفل الحساب بنجاح، وبنحتفظ بسجل الطلبات لأغراض التوثيق والمحاسبة",
  },

  cart: {
    notFound: "السلة مش موجودة",
    variantNotFound: "المنتج أو الحجم اللي اخترته مش موجود",
    itemNotFound: "المنتج ده مش موجود في السلة",
    storeNotApproved: "المحل ده مش متاح للطلب دلوقتي",
    storeClosed: "المحل مقفول دلوقتي",
    productUnavailable: "المنتج ده مش متوفر دلوقتي",
    multiStopNotAllowed: "مينفعش تطلب من القسم ده مع محلات تانية في نفس الطلب",
    maxStoresExceeded: (maxStores: number) =>
      `مينفعش تطلب من أكتر من ${maxStores} محلات في طلب واحد`,
    maxQtyForItem: (maxQty: number | null) =>
      `أقصى كمية مسموح بيها من المنتج ده هي ${maxQty}`,
    maxQtyInOrder: (maxQty: number | null) =>
      `أقصى كمية مسموح بيها في الطلب هي ${maxQty}`,
    maxQtyForProduct: (productName: string, maxQty: number | null) =>
      `أقصى كمية مسموح بيها من "${productName}" هي ${maxQty}`,
    productUnavailableNamed: (productName: string) =>
      `المنتج "${productName}" مش متوفر دلوقتي`,
    unavailability: {
      productArchived: "المحل شال المنتج ده من القائمة",
      productPaused: "المحل وقّف المنتج ده مؤقتاً",
      variantArchived: "المحل شال الحجم ده من القائمة",
      variantPaused: "الحجم ده مش متوفر دلوقتي",
    },
  },

  orders: {
    idempotencyKeyReused: "الطلب ده اتبعت قبل كده ببيانات مختلفة",
    accountUnavailableForCheckout: "الحساب ده موقوف أو مبقاش متاح",
    codBlocked: "الدفع عند الاستلام مش متاح لحسابك دلوقتي",
    invalidAddress: "عنوان التوصيل مش مظبوط أو بره نطاق التغطية",
    addressPhoneRequired: "ضيف رقم موبايل على عنوان التوصيل الأول",
    emptyCart: "السلة فاضية",
    storeClosedNamed: (storeName: string) => `محل "${storeName}" مقفول دلوقتي`,
    productNoLongerAvailable: (productName: string) =>
      `المنتج "${productName}" مبقاش متوفر`,
    minOrderNotMet: (amountEgp: number) => `أقل قيمة للطلب هي ${amountEgp} جنيه`,
    maxOrderExceeded: (amountEgp: number) => `أقصى قيمة للطلب هي ${amountEgp} جنيه`,
    confirmReceiptDeliveredOnly: "تأكيد الاستلام للطلبات اللي اتسلمت بس",
    cannotCancelCurrentState: "مينفعش تلغي الطلب في حالته الحالية",
    selfCancelLocked: "مينفعش تلغي الطلب بعد ما المحل أكده وبدأ يجهزه",
    defaultCustomerCancelReason: "تم الإلغاء بناءً على طلب العميل",
    rateDeliveredOnly: "التقييم للطلبات اللي اتسلمت بس",
    ratingUpdated: "تم تحديث تقييمك بنجاح",
    ratingSubmitted: "تم إرسال تقييمك، شكراً ليك",
    reorderItemRemoved: "المنتج ده مبقاش موجود عند المحل",
    reorderStoreUnavailable: "المحل ده مش بيستقبل طلبات دلوقتي",
    reorderStoreClosed: "المحل ده مقفول دلوقتي",
    reorderMultiStopNotAllowed: "مينفعش تدمج القسم ده مع المحلات اللي في السلة دلوقتي",
    otpLabels: {
      pickup: "الاستلام",
      return: "الإرجاع",
    },
    stopOtpNotFound: (otpLabel: string) => `مفيش كود ${otpLabel} شغال للطلب ده`,
    stopOtpExpired: (otpLabel: string) => `كود ${otpLabel} انتهت صلاحيته`,
    stopOtpLocked: (otpLabel: string) =>
      `كود ${otpLabel} اتقفل عشان جربته غلط كتير`,
    stopOtpInvalid: (otpLabel: string) => `كود ${otpLabel} (4 أرقام) غلط`,
    invalidSubstitute: "البديل اللي اخترته مش متاح في المحل ده",
    duplicateItem: "في صنف مكرر في القائمة",
    itemNotInStop: "الصنف ده مش تابع للمحل ده",
    itemAlreadyDecided: "اتاخد قرار في الصنف ده قبل كده",
  },

  admin: {
    masterProductInUse: "لسه في محلات بتبيع المنتج ده من الكتالوج",
    mergeIntoSelf: "مينفعش تدمج المنتج مع نفسه",
    targetMasterProductNotFound: "المنتج الأساسي المستهدف مش موجود",
    targetMasterProductNotApproved: "مينفعش تنقل الروابط غير لمنتج معتمد في الكتالوج",
    categoryNotFound: "القسم ده مش موجود",
    zoneNotFound: "نطاق التوصيل ده مش موجود",
    areaNotFound: "منطقة التوصيل دي مش موجودة",
    invalidBoundaryCode: "كود المنطقة الجغرافية مش معروف",
    bannerNotFound: "البانر ده مش موجود",
    bannerDeleted: "تم حذف البانر بنجاح",
    joinRequestNotFound: "طلب انضمام المحل ده مش موجود",
    joinRequestAlreadyReviewed: "الطلب ده اتراجع قبل كده",
    storeOwnerNotFound: "صاحب المحل ده مش موجود",
    passwordResetToDefault: "تم إرجاع كلمة السر للافتراضية (رقم الموبايل)",
    targetDriverNotFoundOrInactive: "المندوب المستهدف مش موجود أو مش مفعّل",
    issueNotFound: "الشكوى دي مش موجودة",
    customerNotFound: "العميل ده مش موجود",
    stopNotAwaitingStore: "مينفعش تحول الطلب لأنه مش مستني تأكيد المحل",
    stopSlaDeadlineNotReached: "مينفعش تحول الطلب قبل ما مهلة رد المحل تخلص",
    defaultStoreReassignReason: "الإدارة حوّلت الطلب عشان المحل ماردش",
  },

  commissionClaims: {
    noOutstandingCommission: "مفيش عمولات مستحقة للمطالبة دلوقتي",
    alreadyPending: "في مطالبة بتتراجع فعلاً",
    notFound: "المطالبة دي مش موجودة",
    alreadyReviewed: "المطالبة دي اتراجعت قبل كده",
    balanceChanged: "رصيد العمولات اتغير بعد ما بعتّ المطالبة دي",
    settlementOverlap: "فترة التسوية متداخلة مع تسوية تانية موجودة",
  },

  notifications: {
    notFound: "الإشعار ده مش موجود",
    driverAssignedTitle: `${BRAND_NAME_AR} - طلب جديد`,
    driverAssignedBody: (orderNumber: string, storesCount: number, totalStorePayEgp: number) =>
      `طلب ${orderNumber} - ${storesCount} محل - ${totalStorePayEgp} ج.م للمحلات`,
    companyDriverNoPickupTitle: `${BRAND_NAME_AR} - المندوب لسه ما استلمش`,
    companyDriverNoPickupBody: (driverName: string, orderNumber: string) =>
      `المندوب ${driverName} لسه ما استلمش حاجة من المحلات (طلب ${orderNumber})`,
    storeNewStopTitle: `${BRAND_NAME_AR} - طلب جديد`,
    storeReplacementStopTitle: `${BRAND_NAME_AR} - طلب بديل جديد`,
    storeNewStopBody: (stopCode: string) =>
      `جالك طلب جديد ${stopCode}، مستني موافقتك خلال 5 دقايق`,
    storeSlaReminder1mTitle: `${BRAND_NAME_AR} - تذكير بطلب مستنيك`,
    storeSlaReminder1mBody: (stopCode: string) =>
      `الطلب ${stopCode} مستني تأكيدك بقاله دقيقة`,
    storeSlaDeadlineWarningTitle: `${BRAND_NAME_AR} - مهلة الرد قربت تخلص`,
    storeSlaDeadlineWarningBody: (stopCode: string, minutesLeft: number) =>
      `فاضل ${minutesLeft} دقيقة على مهلة الرد للطلب ${stopCode}، أكده بسرعة قبل ما نبلغ الإدارة`,
    adminStoreNoResponseTitle: `${BRAND_NAME_AR} - محل ماردش على الطلب`,
    adminStoreNoResponseBody: (
      storeName: string,
      stopCode: string,
      orderNumber: string,
      minutesWaited: number,
    ) =>
      `محل ${storeName} ماردش على الطلب ${orderNumber} (محطة ${stopCode}) بقاله ${minutesWaited} دقيقة`,
    storeReassignedByAdminTitle: `${BRAND_NAME_AR} - الطلب اتحوّل`,
    storeReassignedByAdminBody: (stopCode: string) =>
      `الإدارة حوّلت الطلب ${stopCode} لمحل تاني عشان مفيش رد في الوقت المحدد`,
    storeDroppedByAdminTitle: `${BRAND_NAME_AR} - الطلب اتلغى من عندك`,
    storeDroppedByAdminBody: (stopCode: string) =>
      `الإدارة شالت الطلب ${stopCode} من عندك عشان مفيش رد في الوقت المحدد`,
    storeAdminEmergencyCancelTitle: `${BRAND_NAME_AR} - إلغاء طارئ من الإدارة`,
    storeAdminEmergencyCancelBody: (stopCode: string, reason: string) =>
      `الإدارة لغت الطلب ${stopCode}: ${reason}`,
    adminStoreReliabilityTitle: `${BRAND_NAME_AR} - محل أداؤه مش مستقر`,
    adminStoreReliabilityBody: (
      storeName: string,
      lostStops: number,
      receivedStops: number,
      lostRatioPercent: number,
      windowDays: number,
    ) =>
      `محل ${storeName} رفض أو ساب ${lostStops} من ${receivedStops} طلب (${lostRatioPercent}%) في آخر ${windowDays} أيام`,
    adminGeofenceWarningTitle: `${BRAND_NAME_AR} - تنبيه مكان وصول مندوب`,
    adminGeofenceWarningBody: (stopCode: string, distanceMeters: number) =>
      `المندوب أكد وصوله للمحطة ${stopCode} وهو بعيد بـ ${distanceMeters} متر`,
    driverOrderCancelledByCustomerTitle: `${BRAND_NAME_AR} - الطلب اتلغى`,
    driverOrderCancelledByCustomerBody: (orderNumber: string) =>
      `العميل لغى الطلب ${orderNumber}`,
    companyClaimAcceptedTitle: `${BRAND_NAME_AR} - تم قبول مطالبة العمولة`,
    companyClaimAcceptedBody: (amountEgp: string) =>
      `تم قبول مطالبة العمولة بمبلغ ${amountEgp} جنيه`,
    companyClaimRejectedTitle: `${BRAND_NAME_AR} - مطالبة العمولة اترفضت`,
    companyClaimRejectedBody: (amountEgp: string) =>
      `مطالبة العمولة اترفضت، ولسه ${amountEgp} جنيه مستحقة`,
    availableOrderTitle: `${BRAND_NAME_AR} - طلب جديد متاح`,
    availableOrderBody: (areaName: string, storesCount: number, storePayEgp: number) =>
      `طلب جديد في ${areaName} - ${storesCount} محل - ${storePayEgp} ج.م للمحلات`,
    companyOrderStatus: {
      inPickupTitle: `${BRAND_NAME_AR} - جاري الاستلام`,
      inPickupBody: (orderNumber: string) => `المندوب بدأ يستلم الطلب ${orderNumber} من المحلات`,
      outForDeliveryTitle: `${BRAND_NAME_AR} - الطلب في الطريق`,
      outForDeliveryBody: (orderNumber: string) =>
        `الطلب ${orderNumber} اتستلم كله وفي الطريق للعميل`,
      deliveredTitle: `${BRAND_NAME_AR} - تم التسليم`,
      deliveredBody: (orderNumber: string) => `الطلب ${orderNumber} اتسلم للعميل بالسلامة`,
      returningTitle: `${BRAND_NAME_AR} - مرتجع جاي`,
      returningBody: (orderNumber: string) =>
        `معرفناش نسلم الطلب ${orderNumber} وجاري إرجاعه للمحلات`,
      returnedTitle: `${BRAND_NAME_AR} - تم الإرجاع`,
      returnedBody: (orderNumber: string) => `الطلب ${orderNumber} رجع للمحلات كله`,
      cancelledTitle: `${BRAND_NAME_AR} - الطلب اتلغى`,
      cancelledBody: (orderNumber: string) => `الطلب ${orderNumber} اتلغى`,
    },
    customerOrderConfirmedTitle: `${BRAND_NAME_AR} - طلبك اتأكد`,
    customerOrderConfirmedBody: (orderNumber: string) =>
      `طلبك ${orderNumber} اتأكد وشغالين على تجهيزه دلوقتي`,
    customerOutForDeliveryTitle: `${BRAND_NAME_AR} - المندوب في طريقه ليك`,
    customerOutForDeliveryBody: (orderNumber: string) =>
      `المندوب في الطريق ليك بطلبك ${orderNumber}`,
    customerOrderUpdatedTitle: `${BRAND_NAME_AR} - تحديث على طلبك`,
    customerEmergencyCancelUpdateBody: (totalDueEgp: number) =>
      `حصل إلغاء طارئ في واحد من المحلات، واتعدلت الفاتورة لـ ${totalDueEgp} ج.م`,
    customerOrderDeliveredTitle: `${BRAND_NAME_AR} - تم التسليم`,
    customerOrderDeliveredBody: (orderNumber: string) =>
      `طلبك ${orderNumber} وصلك بالسلامة، بالهنا والشفا`,
    customerDeliveryFailedTitle: `${BRAND_NAME_AR} - معرفناش نسلم الطلب`,
    customerDeliveryFailedWithDebtBody: (addedDebtEgp: number) =>
      `الطلب رجع واتسجلت رسوم التوصيل (${addedDebtEgp} ج.م) كمديونية عليك، تكرار الرفض ممكن يوقف حسابك`,
    customerDeliveryFailedNoDebtBody: "الطلب رجع للمحلات",
    storeReturnIncomingTitle: `${BRAND_NAME_AR} - مرتجع جاي للمحل`,
    storeReturnIncomingBody: (stopCode: string) =>
      `المندوب في طريقه يرجعلك الطلب ${stopCode}، جهز كود الإرجاع من فضلك`,
    customerItemSubstitutedBody: (itemName: string, orderNumber: string, totalEgp: number) =>
      `تم استبدال ${itemName} في طلبك ${orderNumber} بسعر ${totalEgp} ج.م`,
    customerItemRefundedBody: (itemName: string, orderNumber: string) =>
      `خصمنا قيمة ${itemName} من طلبك ${orderNumber}`,
    customerStoreChangedTitle: `${BRAND_NAME_AR} - غيّرنا المحل`,
    customerStoreChangedBody: (oldStoreName: string, newStoreName: string, orderNumber: string) =>
      `بدّلنا محل ${oldStoreName} بمحل ${newStoreName} لنفس الأصناف وبنفس السعر في طلبك ${orderNumber}`,
    customerStoreRemovedBody: (storeName: string, totalDueEgp: number) =>
      `مقدرناش نوفر أصناف محل ${storeName} فشيلناها من طلبك وخصمنا قيمتها، وإجمالي طلبك دلوقتي ${totalDueEgp} ج.م`,
    customerOrderCancelledTitle: `${BRAND_NAME_AR} - طلبك اتلغى`,
    customerOrderCancelledBody: (orderNumber: string, reason: string) =>
      `طلبك ${orderNumber} اتلغى. السبب: ${reason}`,
    cancelReasons: {
      byCustomer: "اتلغى بناءً على طلبك",
      lastStoreByCustomer: "لغيت آخر محل في الطلب بناءً على طلبك",
      noStoreCouldSupply: "مفيش محل قدر يوفر أصناف الطلب",
      everyItemUnavailable: "كل الأصناف مش متوفرة في المحل",
      customerRefused: "العميل رفض يستلم الطلب",
      customerNoAnswer: "معرفناش نوصل للعميل",
      driverIssue: "مشكلة حصلت أثناء التوصيل",
      storeIssue: "مشكلة في الطلب من المحل",
      other: "سبب تاني",
      unspecified: "مفيش سبب متحدد",
      storeTimeout: "مهلة رد المحل خلصت من غير تأكيد",
    },
    adminMasterProductDraftTitle: `${BRAND_NAME_AR} - مسودة جديدة في الكتالوج`,
    adminMasterProductDraftBody: (storeName: string, name: string, barcode: string | null) =>
      `${storeName} بعت مسودة: ${name}${barcode ? ` (${barcode})` : ""}`,
    masterFieldLabels: {
      name: "الاسم",
      brand: "الماركة",
      description: "الوصف",
      unitType: "الوحدة",
      imageUrl: "الصورة",
      barcode: "الباركود",
      categoryId: "القسم",
    },
    storeMasterProductApprovedTitle: `${BRAND_NAME_AR} - صنفك اتوافق عليه`,
    storeMasterProductApprovedBody: (name: string) => `تم اعتماد صنفك ${name} في الكتالوج`,
    storeMasterProductApprovedWithChangesBody: (name: string, changedFields: string) =>
      `تم اعتماد صنفك ${name} في الكتالوج بعد تعديل: ${changedFields}`,
    storeMasterProductRejectedTitle: `${BRAND_NAME_AR} - صنفك ماتوافقش عليه`,
    storeMasterProductRejectedBody: (name: string, reason: string) =>
      `ماتوافقش على مسودة ${name}. السبب: ${reason}`,
    adminStoreJoinRequestTitle: `${BRAND_NAME_AR} - طلب انضمام محل جديد`,
    adminStoreJoinRequestBody: (storeName: string, ownerPhone: string) =>
      `طلب انضمام محل جديد: ${storeName} (${ownerPhone})`,
  },
} as const;
