// store/api.js
// كل تواصل مع الباك إند (Express) من هنا بس — RTK Query بيدير الـ
// loading/error/caching state تلقائيًا بدل fetch يدوي في كل مكوّن.
// credentials:'include' ضروري عشان كوكي الجلسة (httpOnly، middleware/auth.js
// في الباك إند) يتبعت مع كل الطلبات، حتى وقت التطوير لما React بيتقدم من
// بورت Vite (5173) والـ API متعمل له proxy لبورت Express (3000).
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { earlyQueryFn, dropEarly } from '../lib/earlyData.js';

const baseQuery = fetchBaseQuery({ baseUrl: '/api', credentials: 'include' });

export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: ['Me', 'Packages', 'Dashboard', 'Support', 'SupportStatus', 'Insights', 'ShareLinks', 'Account', 'Editor', 'Quota', 'Ugc', 'GuestPhotos', 'OrderStatus'],
  endpoints: (builder) => ({
    // بنبعت اللغة عشان أسماء التصاميم وأوصافها وأسماء الأقسام ترجع مترجمة
    getTemplates: builder.query({
      // أول طلب في الرئيسية بيكون اتبعت خلاص من index.html (window.__mithaqEarly) قبل ما الكود
      // ده يتحمّل — بناخد نتيجته مرة واحدة. أي حاجة غير كده (لغة تانية، فشل) = الطلب العادي (lib/earlyData.js).
      queryFn: earlyQueryFn({
        key: 'templates',
        langOf: (lang) => lang || 'en',
        url: (lang) => `/templates?lang=${encodeURIComponent(lang || 'en')}`,
        valid: Array.isArray,
      }),
    }),
    getPublicStats: builder.query({
      query: () => '/public-stats',
    }),
    // في صفحة الباقات والدفع الطلب ده بيتبعت بدري من index.html (نفس القواعد: مرة واحدة، وأي دخول/خروج بيلغيه)
    getMe: builder.query({
      queryFn: earlyQueryFn({
        key: 'me',
        url: () => '/auth/me',
        valid: (d) => !!d && typeof d === 'object' && 'user' in d,
      }),
      providesTags: ['Me'],
    }),
    // الزائر منين (من الـ IP — routes/packages.js /api/geo): دولة التسجيل بتتحط لوحدها منها
    getGeo: builder.query({ query: () => '/geo', keepUnusedDataFor: 3600 }),
    login: builder.mutation({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
      onQueryStarted: dropEarly,
      invalidatesTags: ['Me'],
    }),
    register: builder.mutation({
      query: (body) => ({ url: '/auth/register', method: 'POST', body }),
      onQueryStarted: dropEarly,
      invalidatesTags: ['Me'],
    }),
    // الدخول بجوجل: الإعداد (الزرار يظهر ولا لأ) + التوكن + خطوة العميل الجديد
    getGoogleConfig: builder.query({ query: () => '/auth/google/config' }),
    googleLogin: builder.mutation({
      query: (body) => ({ url: '/auth/google', method: 'POST', body }),
      onQueryStarted: dropEarly,
      invalidatesTags: (r) => (r && r.user ? ['Me'] : []),
    }),
    googleComplete: builder.mutation({
      query: (body) => ({ url: '/auth/google/complete', method: 'POST', body }),
      onQueryStarted: dropEarly,
      invalidatesTags: ['Me'],
    }),
    logout: builder.mutation({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
      onQueryStarted: dropEarly,
      invalidatesTags: ['Me'],
    }),
    // بيرجع HTML خام (صفحة الدعوة الكاملة) مش JSON — لازم responseHandler
    // مخصص عشان RTK Query يقراه كنص بدل ما يحاول يعمل JSON.parse عليه.
    preview: builder.mutation({
      query: (body) => ({
        url: '/preview',
        method: 'POST',
        body,
        responseHandler: (response) => response.text(),
      }),
    }),
    createInvitation: builder.mutation({
      query: (body) => ({ url: '/invitations', method: 'POST', body }),
      // Me عشان رصيد الباقة اللي في الحساب ينقص فورًا بعد كل دعوة
      invalidatesTags: ['Packages', 'Me'],
    }),
    // الباقات بتتقفل على حالة تسجيل الدخول (العملة والرصيد بيتغيروا)،
    // فبنربطها بـ Me عشان تتحدّث لوحدها بعد الدخول أو الخروج.
    // صفحة الباقات والدفع: أول طلب بيكون اتبعت بدري من index.html (lib/earlyData.js)
    getPackages: builder.query({
      queryFn: earlyQueryFn({
        key: 'packages',
        langOf: (lang) => lang || 'en',
        url: (lang) => `/packages?lang=${encodeURIComponent(lang || 'en')}`,
        valid: (d) => !!d && typeof d === 'object' && Array.isArray(d.packages),
      }),
      providesTags: ['Packages', 'Me'],
    }),
    orderPackage: builder.mutation({
      query: (body) => ({ url: '/packages/order', method: 'POST', body }),
      invalidatesTags: ['Packages', 'OrderStatus'],
    }),
    // حالة طلب العميل: بنراجع إيصاله؟ + رسالة مرة واحدة (اتفعّلت/اترفض)
    getOrderStatus: builder.query({
      query: () => '/packages/status',
      providesTags: ['OrderStatus', 'Me'],
    }),
    markOrderNoticeSeen: builder.mutation({
      query: (orderId) => ({ url: `/packages/notice/${orderId}/seen`, method: 'POST' }),
      // الرسالة تختفي فورًا من غير ما نستنى السيرفر
      async onQueryStarted(orderId, { dispatch, queryFulfilled }) {
        const patch = dispatch(api.util.updateQueryData('getOrderStatus', undefined, (d) => {
          if (d && d.notice && d.notice.orderId === orderId) d.notice = null;
        }));
        try { await queryFulfilled; } catch { patch.undo(); }
      },
      invalidatesTags: ['OrderStatus'],
    }),
    getPaymentInfo: builder.query({
      query: () => '/packages/payment-info',
      providesTags: ['Me'],
    }),
    getDashboard: builder.query({
      query: () => '/dashboard',
      providesTags: ['Dashboard'],
    }),
    getRsvps: builder.query({
      query: (shortId) => `/dashboard/rsvps/${shortId}`,
    }),
    // ===== لوحة المسوّق (UGC) =====
    getUgcDashboard: builder.query({
      query: () => '/dashboard/ugc',
      providesTags: ['Ugc'],
    }),
    setPayoutPhone: builder.mutation({
      query: (phone) => ({ url: '/dashboard/ugc/payout-phone', method: 'POST', body: { phone } }),
      invalidatesTags: ['Ugc'],
    }),
    requestWithdrawal: builder.mutation({
      query: (body) => ({ url: '/dashboard/ugc/withdraw', method: 'POST', body }),
      invalidatesTags: ['Ugc'],
    }),
    // تغيير اسم الدعوة (بيميّزها في اللوحة). بيعمل invalidate لـ Dashboard
    // عشان الاسم الجديد يبان على طول.
    renameInvitation: builder.mutation({
      query: ({ shortId, name }) => ({
        url: `/dashboard/invitations/${shortId}/name`, method: 'PATCH', body: { name },
      }),
      invalidatesTags: ['Dashboard'],
    }),
    // بيرجّع رابط صفحة الإحصائيات السري (وبيولّده أول مرة للدعوات القديمة).
    // إحصائيات دعوة بالتفصيل (range: 7 | 30 | 90 | 0 = من الأول)
    getInsights: builder.query({
      query: ({ shortId, range }) => `/dashboard/invitations/${shortId}/insights?range=${range}`,
      providesTags: (r, e, { shortId }) => [{ type: 'Insights', id: shortId }],
    }),
    // كل لينكات المشاركة (الدعوة، الإحصائيات، الألبوم، التهاني)
    getShareLinks: builder.query({
      query: (shortId) => ({ url: `/dashboard/invitations/${shortId}/share-links`, method: 'POST' }),
      providesTags: (r, e, shortId) => [{ type: 'ShareLinks', id: shortId }],
    }),
    // ===== الحساب =====
    getAccount: builder.query({ query: () => '/account', providesTags: ['Account'] }),
    updateAccount: builder.mutation({
      query: (body) => ({ url: '/account', method: 'PATCH', body }),
      invalidatesTags: ['Account', 'Me', 'Dashboard'],
    }),
    changePassword: builder.mutation({
      query: (body) => ({ url: '/account/password', method: 'POST', body }),
      invalidatesTags: ['Account'],
    }),
    logoutOthers: builder.mutation({
      query: () => ({ url: '/account/logout-others', method: 'POST' }),
      invalidatesTags: ['Account'],
    }),
    getStatsLink: builder.mutation({
      query: (shortId) => ({
        url: `/dashboard/invitations/${shortId}/stats-link`, method: 'POST',
      }),
      invalidatesTags: ['Dashboard'],
    }),
    // ===== ألبوم صور الضيوف (routes/guestPhotos.js) =====
    // صفحة من الصور بالأحدث الأول — before = id آخر صورة في الصفحة اللي فاتت
    getGuestPhotos: builder.query({
      query: ({ shortId, before }) => `/dashboard/invitations/${shortId}/photos${before ? `?before=${encodeURIComponent(before)}` : ''}`,
      providesTags: ['GuestPhotos'],
    }),
    deleteGuestPhoto: builder.mutation({
      query: ({ shortId, id }) => ({ url: `/dashboard/invitations/${shortId}/photos/${id}`, method: 'DELETE' }),
      // Dashboard عشان عدّاد الصور على كارت الدعوة ينقص
      invalidatesTags: ['Dashboard'],
    }),
    getAlbumLink: builder.mutation({
      query: (shortId) => ({ url: `/dashboard/invitations/${shortId}/album-link`, method: 'POST' }),
    }),
    // ===== التهاني الصوتية من الضيوف (routes/guestVoices.js) =====
    getGuestVoices: builder.query({
      query: ({ shortId, before }) => `/dashboard/invitations/${shortId}/voices${before ? `?before=${encodeURIComponent(before)}` : ''}`,
    }),
    deleteGuestVoice: builder.mutation({
      query: ({ shortId, id }) => ({ url: `/dashboard/invitations/${shortId}/voices/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Dashboard'],
    }),
    markVoiceHeard: builder.mutation({
      query: ({ shortId, id }) => ({ url: `/dashboard/invitations/${shortId}/voices/${id}/heard`, method: 'POST' }),
      // عدّاد اللي ماتسمعش على كارت الدعوة ينقص
      invalidatesTags: ['Dashboard'],
    }),
    // المحادثة — ?peek=1 بيجيبها من غير ما يعلّمها مقروءة
    getSupport: builder.query({
      query: (arg) => (arg && arg.peek ? '/dashboard/support?peek=1' : '/dashboard/support'),
      providesTags: ['Support'],
    }),
    // خفيف: العدد + الدعم متصل ولا لأ + معاينة آخر رسالة (الويدجت بيسأله كل شوية)
    getSupportStatus: builder.query({
      query: () => '/dashboard/support/status',
      providesTags: ['SupportStatus'],
    }),
    sendSupportMessage: builder.mutation({
      query: (body) => ({ url: '/dashboard/support', method: 'POST', body }),
      invalidatesTags: ['Support', 'SupportStatus', 'Dashboard'],
    }),
    // فويس: FormData (file + duration)
    sendSupportVoice: builder.mutation({
      query: (form) => ({ url: '/dashboard/support/voice', method: 'POST', body: form }),
      invalidatesTags: ['Support', 'SupportStatus', 'Dashboard'],
    }),
    uploadPaymentProof: builder.mutation({
      query: (formData) => ({ url: '/uploads/payment-proof', method: 'POST', body: formData }),
      invalidatesTags: ['Packages', 'OrderStatus'],
    }),
    // بديل الإيصال (فودافون كاش / إنستاباي): رقم الموبايل اللي حوّل منه
    sendPaymentPhone: builder.mutation({
      query: (phone) => ({ url: '/uploads/payment-phone', method: 'POST', body: { phone } }),
      invalidatesTags: ['Packages', 'OrderStatus'],
    }),

    // ===== المحرر المباشر =====
    // بيرجع التخصيصات المحفوظة + الميزات المسموحة في باقة المستخدم +
    // قايمة الخطوط. الباك إند هو اللي بيقرر المسموح، مش الواجهة.
    getEditor: builder.query({
      query: (shortId) => `/editor/${shortId}`,
      providesTags: ['Editor'],
    }),
    saveCustomizations: builder.mutation({
      query: ({ shortId, ...body }) => ({ url: `/editor/${shortId}`, method: 'PATCH', body }),
      // مش بنعمل invalidate لـ Editor عشان المحرر مايعملش reload للـ iframe
      // بعد كل حفظ — الحالة المحلية أحدث من السيرفر أصلاً.
      invalidatesTags: ['Dashboard'],
    }),
    // العميل المشترك بيضغط "استخدم القالب ده" فبنعمله مسودة على طول
    // ونوديه المحرر — من غير ما نخصم من رصيده لحد ما ينشر.
    createDraft: builder.mutation({
      query: (body) => ({ url: '/editor/draft', method: 'POST', body }),
      invalidatesTags: ['Dashboard'],
    }),
    // تعديل نص بالضغط عليه جوه الدعوة. السيرفر بيقرر: لو النص ده اسم
    // عروسة/قاعة، بيعدّل الحقل نفسه (فيتغيّر في الدعوة كلها) ويرجّع
    // propagatedField؛ غير كده بيخزّنه كتعديل على العنصر ده لوحده.
    saveText: builder.mutation({
      query: ({ shortId, ...body }) => ({ url: `/editor/${shortId}/text`, method: 'PATCH', body }),
      invalidatesTags: ['Dashboard'],
    }),
    saveDetails: builder.mutation({
      query: ({ shortId, ...body }) => ({
        url: `/editor/${shortId}/details`, method: 'PATCH', body,
      }),
      invalidatesTags: ['Dashboard'],
    }),
    publishInvitation: builder.mutation({
      query: (shortId) => ({ url: `/editor/${shortId}/publish`, method: 'POST' }),
      invalidatesTags: ['Dashboard', 'Me', 'Packages', 'Editor'],
    }),
    resetInvitation: builder.mutation({
      query: (shortId) => ({ url: `/editor/${shortId}/reset`, method: 'POST' }),
      invalidatesTags: ['Dashboard'],
    }),
    deleteDraft: builder.mutation({
      query: (shortId) => ({ url: `/editor/${shortId}`, method: 'DELETE' }),
      invalidatesTags: ['Dashboard'],
    }),
    // مكتبة الموسيقى اللي الأدمن بيرفعها
    getLibraryTracks: builder.query({
      query: (q = '') => `/editor/tracks?q=${encodeURIComponent(q)}`,
    }),
    uploadImage: builder.mutation({
      query: (formData) => ({ url: '/uploads/image', method: 'POST', body: formData }),
    }),
    uploadAudio: builder.mutation({
      query: (formData) => ({ url: '/uploads/audio', method: 'POST', body: formData }),
    }),
  }),
});

export const {
  useGetInsightsQuery,
  useGetShareLinksQuery,
  useGetAccountQuery,
  useUpdateAccountMutation,
  useChangePasswordMutation,
  useLogoutOthersMutation,
  useGetTemplatesQuery,
  useGetPublicStatsQuery,
  useGetMeQuery,
  useGetGeoQuery,
  useLoginMutation,
  useRegisterMutation,
  useGetGoogleConfigQuery,
  useGoogleLoginMutation,
  useGoogleCompleteMutation,
  useLogoutMutation,
  usePreviewMutation,
  useCreateInvitationMutation,
  useGetPackagesQuery,
  useOrderPackageMutation,
  useGetPaymentInfoQuery,
  useGetOrderStatusQuery,
  useMarkOrderNoticeSeenMutation,
  useGetDashboardQuery,
  useGetRsvpsQuery,
  useRenameInvitationMutation,
  useGetStatsLinkMutation,
  useGetUgcDashboardQuery,
  useSetPayoutPhoneMutation,
  useRequestWithdrawalMutation,
  useGetSupportQuery,
  useLazyGetGuestPhotosQuery,
  useDeleteGuestPhotoMutation,
  useGetAlbumLinkMutation,
  useLazyGetGuestVoicesQuery,
  useDeleteGuestVoiceMutation,
  useMarkVoiceHeardMutation,
  useSendSupportMessageMutation,
  useGetSupportStatusQuery,
  useSendSupportVoiceMutation,
  useUploadPaymentProofMutation,
  useSendPaymentPhoneMutation,
  useGetEditorQuery,
  useSaveCustomizationsMutation,
  useCreateDraftMutation,
  useSaveDetailsMutation,
  useSaveTextMutation,
  usePublishInvitationMutation,
  useResetInvitationMutation,
  useDeleteDraftMutation,
  useGetLibraryTracksQuery,
  useUploadImageMutation,
  useUploadAudioMutation,
} = api;
