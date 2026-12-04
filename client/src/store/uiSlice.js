// store/uiSlice.js
// حالة واجهة عابرة للمكوّنات (مودال الدخول/التسجيل) — مكوّنات بعيدة عن بعض
// في الشجرة (زرار "سجل" في الهيدر، وقفل التصميم المميز في المعرض) لازم
// تقدر تفتح نفس المودال، فده أنسب مكان لـ Redux بدل تمرير props/context يدوي.
import { createSlice } from '@reduxjs/toolkit';

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    authModalOpen: false,
    authModalTab: 'login', // 'login' | 'register'
    // ليه النافذة اتفتحت — 'pay' = من صفحة الدفع بعد ما الزائر اختار إيصاله (العنوان بيقوله
    // "خطوة أخيرة عشان دفعتك تتسجّل"). null = فتح عادي.
    authModalReason: null,
    // اسم العميل اللي لسه مسجّل — وجوده معناه نعرض شاشة الترحيب.
    // في الحالة مش في localStorage: دي لحظة واحدة مش تفضيل بيتحفظ.
    welcomeFor: null,
    // لوحة التواصل (SupportLauncher): بتتفتح من زرارها العايم على الكمبيوتر،
    // ومن أيقونة "الدعم" في الشريط السفلي على الموبايل — فحالتها هنا.
    supportOpen: false,
    // رسالة صغيرة بتظهر تحت وتختفي لوحدها (زي "تم تسجيل الخروج")
    flash: null,
  },
  reducers: {
    // openAuthModal('register') أو openAuthModal({ tab: 'register', reason: 'pay' })
    openAuthModal(state, action) {
      const p = action.payload;
      state.authModalOpen = true;
      state.authModalTab = (p && typeof p === 'object' ? p.tab : p) || 'login';
      state.authModalReason = (p && typeof p === 'object' && p.reason) || null;
    },
    // التنقل بين "دخول" و"حساب جديد" جوه النافذة — بيحافظ على السبب (مثلًا 'pay')
    switchAuthTab(state, action) {
      state.authModalTab = action.payload === 'register' ? 'register' : 'login';
    },
    closeAuthModal(state) {
      state.authModalOpen = false;
      state.authModalReason = null;
    },
    showWelcome(state, action) {
      state.welcomeFor = action.payload || '';
    },
    hideWelcome(state) {
      state.welcomeFor = null;
    },
    setSupportOpen(state, action) {
      state.supportOpen = !!action.payload;
    },
    toggleSupport(state) {
      state.supportOpen = !state.supportOpen;
    },
    showFlash(state, action) {
      state.flash = { text: String(action.payload || ''), at: Date.now() };
    },
    hideFlash(state) {
      state.flash = null;
    },
  },
});

export const {
  openAuthModal, switchAuthTab, closeAuthModal, showWelcome, hideWelcome, setSupportOpen, toggleSupport,
  showFlash, hideFlash,
} = uiSlice.actions;
export default uiSlice.reducer;
