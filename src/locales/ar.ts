import { BRAND_NAME_AR } from "../config/constants.ts";

/**
 * المصدر المركزي الوحيد لجميع رسائل ونصوص الـ API الموجهة للمستخدمين.
 *
 * ملاحظة: أكواد الأخطاء (`error.code`) ورسائل الأخطاء الداخلية للمطورين (`throw new Error(...)`)
 * تبقى في مواضعها داخل الكود، بينما جميع الرسائل النصية الظاهرة للمستخدم تُقرأ من هنا.
 */
export const MESSAGES = {
  common: {
    notFound: "العنصر المطلوب غير موجود",
    routeNotFound: "المسار المطلوب غير موجود",
    unauthorized: "يرجى تسجيل الدخول للمتابعة",
    forbidden: "ليس لديك صلاحية للقيام بهذا الإجراء",
    serviceUnavailable: "الخدمة غير متاحة مؤقتاً، يرجى المحاولة لاحقاً",
    validationError: "البيانات المدخلة غير صحيحة",
    invalidInput: "البيانات المدخلة غير صالحة",
    nothingToUpdate: "لا توجد بيانات لتحديثها",
    duplicateRecord: "هذا العنصر مسجل بالفعل",
    unexpectedError: "حدث خطأ غير متوقع، يرجى المحاولة لاحقاً",
    accountNotFound: "الحساب غير موجود",
    accountBanned: "تم إيقاف هذا الحساب",
    accountInactive: "هذا الحساب غير نشط",
    phoneTaken: "رقم الهاتف مسجل بالفعل",
    phoneTakenByOther: "رقم الهاتف هذا مستخدم في حساب آخر",
    ownerPhoneTaken: "رقم هاتف المالك مسجل بالفعل",
    orderNotFound: "الطلب غير موجود",
    stopNotFound: "محطة الطلب غير موجودة",
    storeNotFound: "المتجر غير موجود",
    productNotFound: "المنتج غير موجود",
    masterProductNotFound: "المنتج الرئيسي غير موجود",
    invalidPassword: "كلمة المرور غير صحيحة",
    invalidCurrentPassword: "كلمة المرور الحالية غير صحيحة",
    noPasswordToChange: "هذا الحساب لا يحتوي على كلمة مرور لتغييرها",
    passwordChanged: "تم تغيير كلمة المرور بنجاح",
    goodsAlreadyPickedUpReassign:
      "استلم المندوب البضائع من أحد المتاجر بالفعل، لذلك لا يمكن إعادة تعيين الطلب",
    cannotReassignInOrderStage: "لا يمكن إعادة تعيين المندوب في هذه المرحلة من الطلب",
    noActiveOtp: "لا يوجد رمز تحقق نشط لهذا البريد الإلكتروني",
    otpExpired: "انتهت صلاحية رمز التحقق",
    otpLocked: "تم تجاوز الحد الأقصى لمحاولات إدخال الرمز، يرجى طلب رمز جديد",
    invalidOtp: "رمز التحقق غير صحيح",
  },

  validation: {
    invalidEgyptPhone: "رقم الهاتف المصري غير صحيح",
    invalidEmail: "البريد الإلكتروني غير صحيح",
    enterValidEmail: "يرجى إدخال بريد إلكتروني صحيح",
    emailMaxLength: "يجب ألا يتجاوز البريد الإلكتروني 160 حرفاً",
    invalidUrlProtocol: "يجب أن يبدأ الرابط بـ http:// أو https://",
    invalidDateTimeFormat: "صيغة التاريخ أو الوقت غير صحيحة",
    invalidTimeFormat: "صيغة الوقت غير صحيحة",
    coordsPaired: "يجب إرسال خط العرض وخط الطول معاً",
    fromBeforeTo: "يجب أن يكون تاريخ البداية قبل تاريخ النهاية",
    otpLength: (length: number) => `يجب أن يتكون الرمز من ${length} أرقام`,
    otpVerifyLength: (length: number) => `يجب أن يتكون رمز التحقق من ${length} أرقام`,
    invalidBirthDate: (minAge: number, maxAge: number) =>
      `يرجى إدخال تاريخ ميلاد صحيح لعمر يتراوح بين ${minAge} و ${maxAge} سنة`,
    invalidExistingProductImageUrl: "رابط صورة المنتج غير صالح",
  },

  rateLimit: {
    otpSend: "تم إرسال عدد كبير من رموز التحقق، يرجى المحاولة بعد قليل.",
    authAttempt: "عدد محاولات تسجيل الدخول كبير جداً، يرجى المحاولة لاحقاً.",
    stopOtpVerify: "عدد محاولات التحقق كبير جداً، يرجى المحاولة لاحقاً.",
    geoCheck: "تم إرسال عدد كبير من طلبات فحص الموقع، يرجى المحاولة بعد قليل.",
    geoReverse: "تم إرسال عدد كبير من طلبات تحديد العنوان، يرجى المحاولة بعد قليل.",
  },

  media: {
    invalidImageType: "يُسمح فقط برفع صور بصيغة JPEG أو PNG أو WebP",
    invalidImageFile: "ملف الصورة غير صالح أو تالف",
    fileSizeExceeded: "حجم الصورة يتجاوز الحد المسموح به (5 ميجابايت)",
    uploadFailed: "فشل رفع الملف، يرجى التحقق من الملف المرفق",
    noPhotoUploaded: "لم يتم رفع صورة",
    noBannerUploaded: "لم يتم رفع صورة البانر",
    noCoverUploaded: "لم يتم رفع صورة الغلاف",
    atLeastOneImageRequired: "يجب رفع صورة واحدة على الأقل",
    existingImageNotFound: "صورة المنتج المحددة غير موجودة",
  },

  auth: {
    otpSent: "تم إرسال رمز التحقق بنجاح",
    loggedOut: "تم تسجيل الخروج من الجلسة الحالية",
    loggedOutAll: "تم تسجيل الخروج من جميع الأجهزة الأخرى",
    deviceTokenRegistered: "تم تسجيل رمز الجهاز بنجاح",
    deviceTokenDeactivated: "تم إلغاء تفعيل رمز الجهاز",
    invalidToken: "انتهت صلاحية الجلسة أو رمز الدخول غير صالح",
    accountInactiveOrMissing: "الحساب غير نشط أو غير موجود",
    tokenRevoked: "تم تسجيل الخروج من هذه الجلسة، يرجى تسجيل الدخول مجدداً",
    useStaffLogin: "يرجى استخدام شاشة دخول الإدارة/الموظفين لهذا الحساب",
    invalidRegistrationToken: "انتهت صلاحية جلسة التحقق، يرجى تأكيد البريد الإلكتروني مجدداً",
    emailMismatch: "البريد الإلكتروني لا يطابق البريد الذي تم التحقق منه",
    emailTaken: "هذا البريد الإلكتروني مسجل بالفعل",
    emailTakenByOtherProvider: "هذا البريد الإلكتروني مسجل بالفعل بطريقة دخول أخرى",
    invalidEmailOrPassword: "البريد الإلكتروني أو كلمة المرور غير صحيحة",
    invalidCredentials: "بيانات الدخول غير صحيحة",
    verifiedEmailRequiredFirstLogin: "يلزم توفير بريد إلكتروني موثّق عند تسجيل الدخول لأول مرة",
    sessionExpired: "انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً",
    sessionInvalidated: "الجلسة لم تعد صالحة، يرجى تسجيل الدخول مجدداً",
    noPasswordToVerify: "هذا الحساب لا يحتوي على كلمة مرور للتحقق",
    phoneRequired: "الحساب لا يحتوي على رقم هاتف",
    emailNotConfigured: "خدمة إرسال البريد الإلكتروني غير متاحة حالياً",
    googleNotConfigured: "تسجيل الدخول عبر جوجل غير متاح حالياً",
    googleVerifyFailed: "تعذر التحقق من حساب جوجل، يرجى المحاولة مجدداً",
    googleEmailMissing: "تعذر التحقق من حساب جوجل، البريد الإلكتروني مفقود أو غير موثّق",
    appleNotConfigured: "تسجيل الدخول عبر أبل غير متاح حالياً",
    appleVerifyFailed: "تعذر التحقق من حساب أبل، يرجى المحاولة مجدداً",
  },

  geo: {
    outOfCoverage: "المنطقة الحالية غير مدعومة حالياً في خدمة التوصيل",
    noActiveDeliveryArea: "لا توجد مناطق توصيل مفعّلة حالياً",
  },

  shippingCompany: {
    notFound: "شركة الشحن غير موجودة",
    driverNotFound: "المندوب غير موجود لدى هذه الشركة",
    orderNotFound: "الطلب غير موجود لدى هذه الشركة",
    orderAlreadyAssigned: "تم تعيين مندوب لهذا الطلب بالفعل",
    orderNotReadyForAssignment: "الطلب غير جاهز للتعيين حالياً",
    goodsAlreadyPickedUpAssign:
      "استلم المندوب البضائع من أحد المتاجر بالفعل، لذلك لا يمكن تعيين الطلب مرة أخرى",
    driverInactive: "حساب المندوب غير نشط",
    driverNotAvailable: "المندوب غير متاح للتعيين حالياً",
    driverAlreadyAssignedToOrder: "هذا المندوب معيّن بالفعل لهذا الطلب",
    collectionOnlyDelivered: "يمكن تأكيد التحصيل للطلبات التي تم توصيلها فقط",
    collectionAlreadyConfirmed: "تم تأكيد التحصيل بالفعل",
  },

  driver: {
    profileNotFound: "ملف المندوب غير موجود",
    assignedStopNotFound: "المحطة المعيّنة غير موجودة لهذا المندوب",
    stopNotReadyForArrival: "المحطة غير جاهزة لتأكيد وصول المندوب",
    stopNotReadyForReturnArrival: "المحطة ليست في حالة إرجاع لتأكيد وصول المندوب",
    outOfGeofence: (distanceMeters: number, maxMeters: number) =>
      `أنت على بُعد ${distanceMeters} متر من المتجر (الحد الأقصى المسموح به ${maxMeters} متر)`,
    assignedOrderNotFound: "الطلب المعيّن غير موجود",
    orderNotOutForDeliveryYet: "الطلب ليس في مرحلة التوصيل بعد",
    orderNotOutForDelivery: "الطلب ليس في مرحلة التوصيل",
  },

  store: {
    noStoreAssigned: "المستخدم غير مرتبط بأي متجر",
    invalidCategory: "التصنيف المحدد غير موجود أو غير نشط",
    joinRequestPending: "يوجد طلب انضمام قيد المراجعة بالفعل لهذا الرقم",
    subCategoryNotFound: "القسم الفرعي غير موجود",
    categoryMismatchWarning: "هذا المنتج لا ينتمي لتصنيف متجرك، ومع ذلك يمكنك إضافته.",
    barcodeNotFound: "لم يتم العثور على الباركود؛ يمكنك المتابعة بإنشاء منتج مخصص",
    barcodeWithoutArabicName:
      "تم العثور على الباركود بدون اسم عربي للمنتج؛ يمكنك المتابعة بإنشاء منتج مخصص",
    masterProductNotApproved: "عنصر الكتالوج هذا لم تتم الموافقة عليه بعد ولا يمكن ربطه حالياً",
    barcodeAlreadyExists: "يوجد منتج بنفس الباركود بالفعل في متجرك",
    variantNotFound: "الحجم غير موجود",
    archivedProductNotFound: "المنتج المؤرشف غير موجود",
    productArchived: "تم أرشفة المنتج بنجاح",
    stopNotAwaitingConfirmation: "المحطة ليست بانتظار تأكيد المتجر",
    halfItemsUnavailableReason: "تعذر على المتجر توفير نصف أصناف الطلب أو أكثر",
    stopCannotBeRejected: "لا يمكن رفض المحطة في حالتها الحالية",
    defaultRejectReason: "تعذر قبول الطلب من المتجر",
    emergencyCancelBeforePickupOnly: "الإلغاء الطارئ مسموح به قبل الاستلام فقط",
    defaultEmergencyCancelReason: "إلغاء طارئ من المتجر",
    driverNotArrived: "لم يصل المندوب إلى هذا المتجر بعد",
    stopNotReturning: "المحطة ليست في حالة إرجاع",
  },

  customer: {
    addressNotFound: "العنوان غير موجود",
    selectedAddressNotFound: "العنوان المحدد غير موجود",
    addressDeleted: "تم حذف العنوان بنجاح",
    emailOtpSent: "تم إرسال رمز التحقق إلى البريد الإلكتروني الجديد",
    emailUnchanged: "هذا البريد الإلكتروني مسجل بالفعل على حسابك",
    emailTakenByOther: "هذا البريد الإلكتروني مستخدم في حساب آخر",
    passwordUpdated: "تم تحديث كلمة المرور بنجاح",
    currentPasswordRequired: "يرجى إدخال كلمة المرور الحالية",
    passwordRequiredForClose: "يرجى إدخال كلمة المرور لتأكيد إغلاق الحساب",
    accountClosed: "تم إغلاق الحساب بنجاح. يتم الاحتفاظ بسجل الطلبات لأغراض التوثيق والمحاسبة.",
  },

  cart: {
    notFound: "السلة غير موجودة",
    variantNotFound: "المنتج أو الحجم المطلوب غير موجود",
    itemNotFound: "المنتج غير موجود في السلة",
    storeNotApproved: "المتجر غير متاح للطلب حالياً",
    storeClosed: "المتجر مغلق حالياً",
    productUnavailable: "المنتج غير متوفر حالياً",
    multiStopNotAllowed: "لا يمكن دمج هذا التصنيف مع متاجر أخرى في نفس الطلب",
    maxStoresExceeded: (maxStores: number) =>
      `لا يمكن الطلب من أكثر من ${maxStores} متاجر في طلب واحد`,
    maxQtyForItem: (maxQty: number | null) =>
      `الحد الأقصى للكمية المسموح بها من هذا المنتج هو ${maxQty}`,
    maxQtyInOrder: (maxQty: number | null) =>
      `الحد الأقصى للكمية المسموح بها في الطلب هو ${maxQty}`,
    maxQtyForProduct: (productName: string, maxQty: number | null) =>
      `الحد الأقصى للكمية من المنتج "${productName}" هو ${maxQty}`,
    productUnavailableNamed: (productName: string) =>
      `المنتج "${productName}" غير متوفر حالياً`,
    unavailability: {
      productArchived: "تم حذف هذا المنتج من كتالوج المتجر",
      productPaused: "أوقف المتجر هذا المنتج مؤقتاً",
      variantArchived: "تم حذف هذا الحجم من كتالوج المتجر",
      variantPaused: "هذا الحجم غير متوفر حالياً",
    },
  },

  orders: {
    idempotencyKeyReused: "تم استخدام مفتاح منع التكرار هذا لطلب مختلف بالفعل",
    accountUnavailableForCheckout: "تم إيقاف هذا الحساب أو لم يعد متاحاً",
    codBlocked: "الدفع عند الاستلام غير متاح لهذا الحساب",
    invalidAddress: "عنوان التوصيل غير صالح أو خارج نطاق التغطية",
    addressPhoneRequired: "يرجى إضافة رقم هاتف على عنوان التوصيل",
    emptyCart: "السلة فارغة",
    storeClosedNamed: (storeName: string) => `المتجر "${storeName}" مغلق حالياً`,
    productNoLongerAvailable: (productName: string) =>
      `المنتج "${productName}" لم يعد متوفراً`,
    minOrderNotMet: (amountEgp: number) => `الحد الأدنى لقيمة الطلب هو ${amountEgp} جنيه`,
    maxOrderExceeded: (amountEgp: number) => `الحد الأقصى لقيمة الطلب هو ${amountEgp} جنيه`,
    confirmReceiptDeliveredOnly: "يمكن تأكيد الاستلام للطلبات التي تم توصيلها فقط",
    cannotCancelCurrentState: "لا يمكن إلغاء الطلب في حالته الحالية",
    selfCancelLocked: "لا يمكن إلغاء الطلب بعد تأكيد المتجر وبداية التجهيز",
    defaultCustomerCancelReason: "تم الإلغاء بناءً على طلب العميل",
    rateDeliveredOnly: "يمكن تقييم الطلبات التي تم توصيلها فقط",
    ratingUpdated: "تم تحديث التقييم بنجاح",
    ratingSubmitted: "تم إرسال التقييم بنجاح",
    reorderItemRemoved: "هذا المنتج لم يعد متوفراً في كتالوج المتجر",
    reorderStoreUnavailable: "هذا المتجر لا يستقبل طلبات حالياً",
    reorderStoreClosed: "هذا المتجر مغلق حالياً",
    reorderMultiStopNotAllowed: "لا يمكن دمج هذا التصنيف مع المتاجر الموجودة في السلة حالياً",
    otpLabels: {
      pickup: "الاستلام",
      return: "الإرجاع",
    },
    stopOtpNotFound: (otpLabel: string) => `لا يوجد رمز ${otpLabel} نشط لهذه المحطة`,
    stopOtpExpired: (otpLabel: string) => `انتهت صلاحية رمز ${otpLabel}`,
    stopOtpLocked: (otpLabel: string) =>
      `تم قفل رمز ${otpLabel} بسبب تجاوز الحد الأقصى للمحاولات الفاشلة`,
    stopOtpInvalid: (otpLabel: string) => `رمز ${otpLabel} المكون من 4 أرقام غير صحيح`,
    invalidSubstitute: "البديل المقترح غير متاح في هذا المتجر",
    duplicateItem: "تم تكرار نفس العنصر في القائمة",
    itemNotInStop: "العنصر لا ينتمي لهذه المحطة",
    itemAlreadyDecided: "تم اتخاذ قرار بشأن هذا العنصر بالفعل",
  },

  admin: {
    masterProductInUse: "لا يزال هناك متاجر تبيع هذا العنصر من الكتالوج",
    mergeIntoSelf: "لا يمكن دمج العنصر مع نفسه",
    targetMasterProductNotFound: "المنتج الرئيسي المستهدف غير موجود",
    targetMasterProductNotApproved: "يمكن نقل الروابط إلى عنصر كتالوج معتمد فقط",
    categoryNotFound: "التصنيف غير موجود",
    zoneNotFound: "نطاق التوصيل غير موجود",
    areaNotFound: "منطقة التوصيل غير موجودة",
    invalidBoundaryCode: "رمز المضلع الجغرافي غير معروف",
    bannerNotFound: "البانر غير موجود",
    bannerDeleted: "تم حذف البانر بنجاح",
    joinRequestNotFound: "طلب انضمام المتجر غير موجود",
    joinRequestAlreadyReviewed: "هذا الطلب تمت مراجعته بالفعل",
    storeOwnerNotFound: "مالك المتجر غير موجود",
    passwordResetToDefault: "تم إعادة تعيين كلمة المرور إلى القيمة الافتراضية (رقم الهاتف)",
    targetDriverNotFoundOrInactive: "المندوب المستهدف غير موجود أو غير نشط",
    issueNotFound: "الشكوى غير موجودة",
    customerNotFound: "العميل غير موجود",
    stopNotAwaitingStore: "لا يمكن تحويل المحطة لأنها ليست بانتظار تأكيد المتجر",
    stopSlaDeadlineNotReached: "لا يمكن تحويل المحطة قبل انتهاء مهلة رد المتجر",
    defaultStoreReassignReason: "تم تحويل المحطة من قِبل الإدارة لعدم رد المتجر",
  },

  commissionClaims: {
    noOutstandingCommission: "لا توجد عمولات مستحقة للمطالبة بها حالياً",
    alreadyPending: "توجد مطالبة قيد المراجعة بالفعل",
    notFound: "المطالبة غير موجودة",
    alreadyReviewed: "تمت مراجعة هذه المطالبة بالفعل",
    balanceChanged: "تغيّر رصيد العمولات بعد إرسال هذه المطالبة",
    settlementOverlap: "فترة التسوية تتداخل مع تسوية أخرى قائمة",
  },

  notifications: {
    notFound: "الإشعار غير موجود",
    driverAssignedTitle: `${BRAND_NAME_AR} - طلب جديد`,
    driverAssignedBody: (orderNumber: string, storesCount: number, totalStorePayEgp: number) =>
      `طلب ${orderNumber} - ${storesCount} محل - ${totalStorePayEgp} ج.م للمحلات`,
    companyDriverNoPickupTitle: `${BRAND_NAME_AR} - السائق لم يستلم بعد`,
    companyDriverNoPickupBody: (driverName: string, orderNumber: string) =>
      `السائق ${driverName} لم يستلم أي شيء من المحلات بعد (طلب ${orderNumber})`,
    storeNewStopTitle: `${BRAND_NAME_AR} - طلب جديد`,
    storeReplacementStopTitle: `${BRAND_NAME_AR} - طلب بديل جديد`,
    storeNewStopBody: (stopCode: string) =>
      `طلب جديد ${stopCode} بانتظار موافقتك خلال 5 دقائق`,
    storeSlaReminder1mTitle: `${BRAND_NAME_AR} - تذكير طلب معلق`,
    storeSlaReminder1mBody: (stopCode: string) =>
      `الطلب ${stopCode} ينتظر تأكيدك منذ دقيقة`,
    storeSlaDeadlineWarningTitle: `${BRAND_NAME_AR} - مهلة الرد تقترب`,
    storeSlaDeadlineWarningBody: (stopCode: string, minutesLeft: number) =>
      `باقي ${minutesLeft} دقيقة على انتهاء مهلة الرد على الطلب ${stopCode}، يرجى التأكيد سريعاً قبل إبلاغ الإدارة.`,
    adminStoreNoResponseTitle: `${BRAND_NAME_AR} - متجر لم يرد على الطلب`,
    adminStoreNoResponseBody: (
      storeName: string,
      stopCode: string,
      orderNumber: string,
      minutesWaited: number,
    ) =>
      `المتجر ${storeName} لم يرد على الطلب ${orderNumber} (محطة ${stopCode}) منذ ${minutesWaited} دقيقة.`,
    storeReassignedByAdminTitle: `${BRAND_NAME_AR} - تم تحويل الطلب`,
    storeReassignedByAdminBody: (stopCode: string) =>
      `تم تحويل الطلب ${stopCode} من قِبل الإدارة لمتجر آخر لعدم الرد في الوقت المحدد.`,
    storeDroppedByAdminTitle: `${BRAND_NAME_AR} - تم إلغاء المحطة`,
    storeDroppedByAdminBody: (stopCode: string) =>
      `تم استبعاد الطلب ${stopCode} من قِبل الإدارة لعدم الرد في الوقت المحدد.`,
    availableOrderTitle: `${BRAND_NAME_AR} - طلب جديد متاح`,
    availableOrderBody: (areaName: string, storesCount: number, storePayEgp: number) =>
      `طلب جديد في ${areaName} - ${storesCount} محل - ${storePayEgp} ج.م للمحلات`,
    companyOrderStatus: {
      inPickupTitle: `${BRAND_NAME_AR} - جاري الاستلام`,
      inPickupBody: (orderNumber: string) => `بدأ السائق استلام الطلب ${orderNumber} من المحلات`,
      outForDeliveryTitle: `${BRAND_NAME_AR} - الطلب في الطريق`,
      outForDeliveryBody: (orderNumber: string) =>
        `الطلب ${orderNumber} تم استلامه بالكامل وفي الطريق للعميل`,
      deliveredTitle: `${BRAND_NAME_AR} - تم التسليم`,
      deliveredBody: (orderNumber: string) => `تم تسليم الطلب ${orderNumber} بنجاح`,
      returningTitle: `${BRAND_NAME_AR} - مرتجع قادم`,
      returningBody: (orderNumber: string) =>
        `تعذر تسليم الطلب ${orderNumber} وجاري إرجاعه للمحلات`,
      returnedTitle: `${BRAND_NAME_AR} - تم الإرجاع`,
      returnedBody: (orderNumber: string) => `تم إرجاع الطلب ${orderNumber} للمحلات بالكامل`,
      cancelledTitle: `${BRAND_NAME_AR} - تم إلغاء الطلب`,
      cancelledBody: (orderNumber: string) => `تم إلغاء الطلب ${orderNumber}`,
    },
    customerOrderConfirmedTitle: `${BRAND_NAME_AR} - تم تأكيد طلبك`,
    customerOrderConfirmedBody: (orderNumber: string) =>
      `تم تأكيد طلبك ${orderNumber} وجاري تجهيزه`,
    customerOutForDeliveryTitle: `${BRAND_NAME_AR} - الدليفري في طريقه إليك`,
    customerOutForDeliveryBody: (orderNumber: string) =>
      `الدليفري في طريقه إليك بالطلب ${orderNumber}`,
    customerOrderUpdatedTitle: `${BRAND_NAME_AR} - تحديث على طلبك`,
    customerEmergencyCancelUpdateBody: (totalDueEgp: number) =>
      `حدث إلغاء طارئ في أحد المحلات؛ تم تحديث الفاتورة إلى ${totalDueEgp} ج.`,
    customerOrderDeliveredTitle: `${BRAND_NAME_AR} - تم التسليم`,
    customerOrderDeliveredBody: (orderNumber: string) => `تم تسليم طلبك ${orderNumber} بنجاح`,
    customerDeliveryFailedTitle: `${BRAND_NAME_AR} - تعذر تسليم الطلب`,
    customerDeliveryFailedWithDebtBody: (addedDebtEgp: number) =>
      `تم إرجاع الطلب وتسجيل رسوم التوصيل (${addedDebtEgp} ج) كمديونية; تكرار الرفض يؤدي لحظر الحساب.`,
    customerDeliveryFailedNoDebtBody: "تم إرجاع الطلب للمحلات.",
    storeReturnIncomingTitle: `${BRAND_NAME_AR} - مرتجع قادم للمحل`,
    storeReturnIncomingBody: (stopCode: string) =>
      `المندوب في طريقه لإرجاع الطلب ${stopCode}، برجاء تجهيز كود الإرجاع.`,
    customerItemSubstitutedBody: (itemName: string, orderNumber: string, totalEgp: number) =>
      `تم استبدال ${itemName} في طلبك ${orderNumber} بقيمة ${totalEgp} ج.م`,
    customerItemRefundedBody: (itemName: string, orderNumber: string) =>
      `تم استرداد قيمة ${itemName} من طلبك ${orderNumber}`,
    customerStoreChangedTitle: `${BRAND_NAME_AR} - تم تغيير المحل`,
    customerStoreChangedBody: (oldStoreName: string, newStoreName: string, orderNumber: string) =>
      `تم استبدال محل ${oldStoreName} بمحل ${newStoreName} لنفس الأصناف وبنفس القيمة في طلبك ${orderNumber}.`,
    customerStoreRemovedBody: (storeName: string, totalDueEgp: number) =>
      `لم نتمكن من توفير أصناف محل ${storeName}؛ تم استبعادها من طلبك واسترداد قيمتها. إجمالي طلبك الآن ${totalDueEgp} ج.م.`,
    customerOrderCancelledTitle: `${BRAND_NAME_AR} - تم إلغاء الطلب`,
    customerOrderCancelledBody: (orderNumber: string, reason: string) =>
      `تم إلغاء طلبك ${orderNumber} (الحالة: ملغي). السبب: ${reason}`,
    cancelReasons: {
      byCustomer: "تم الإلغاء بناءً على طلبك",
      lastStoreByCustomer: "تم إلغاء آخر متجر في الطلب بناءً على طلبك",
      noStoreCouldSupply: "لم يتمكن أي متجر من توفير أصناف الطلب",
      everyItemUnavailable: "عدم توفر جميع الأصناف في المتجر",
      customerRefused: "رفض العميل استلام الطلب",
      customerNoAnswer: "تعذر الوصول إلى العميل",
      driverIssue: "مشكلة أثناء التوصيل",
      storeIssue: "مشكلة في الطلب من المتجر",
      other: "سبب آخر",
      unspecified: "لم يتم تحديد سبب",
      storeTimeout: "انتهت مهلة رد المتجر دون تأكيد",
    },
    adminMasterProductDraftTitle: `${BRAND_NAME_AR} - مسودة جديدة في الكتالوج`,
    adminMasterProductDraftBody: (storeName: string, name: string, barcode: string | null) =>
      `${storeName} أرسل مسودة: ${name}${barcode ? ` (${barcode})` : ""}`,
    masterFieldLabels: {
      name: "الاسم",
      brand: "الماركة",
      description: "الوصف",
      unitType: "الوحدة",
      imageUrl: "الصورة",
      barcode: "الباركود",
      categoryId: "التصنيف",
    },
    storeMasterProductApprovedTitle: `${BRAND_NAME_AR} - تم اعتماد صنفك`,
    storeMasterProductApprovedBody: (name: string) => `تم اعتماد صنفك ${name} في الكتالوج.`,
    storeMasterProductApprovedWithChangesBody: (name: string, changedFields: string) =>
      `تم اعتماد صنفك ${name} في الكتالوج بعد تعديل: ${changedFields}.`,
    storeMasterProductRejectedTitle: `${BRAND_NAME_AR} - لم يتم اعتماد صنفك`,
    storeMasterProductRejectedBody: (name: string, reason: string) =>
      `لم يتم اعتماد مسودة ${name}. السبب: ${reason}`,
    adminStoreJoinRequestTitle: `${BRAND_NAME_AR} - طلب انضمام متجر جديد`,
    adminStoreJoinRequestBody: (storeName: string, ownerPhone: string) =>
      `طلب انضمام متجر جديد: ${storeName} (${ownerPhone})`,
  },
} as const;
