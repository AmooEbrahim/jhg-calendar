/**
 * Localized month, weekday and UI labels for the three supported calendars.
 *
 * Names are display-only: storage and transport stay Gregorian ISO dates.
 */

import type { CalendarType } from './constants';

/** Languages shipped with the package. */
export type LocaleCode = 'en' | 'fa' | 'ar';

/** Writing direction of the locale's script. */
export type Direction = 'ltr' | 'rtl';

/** Numeral system used when rendering numbers for the locale. */
export type DigitSet = 'latin' | 'persian' | 'arabic';

/** Strings used by the date picker's chrome. */
export interface CalendarLocaleUi {
    today: string;
    selectDate: string;
    selectRange: string;
    startDate: string;
    endDate: string;
    clear: string;
    close: string;
    apply: string;
    previousMonth: string;
    nextMonth: string;
    previousYear: string;
    nextYear: string;
    chooseMonth: string;
    chooseYear: string;
    month: string;
    year: string;
    hour: string;
    minute: string;
    holiday: string;
    weekend: string;
    thisWeek: string;
    thisMonth: string;
    thisYear: string;
    noDate: string;
    calendar: string;
    gregorian: string;
    jalali: string;
    hijri: string;
    time: string;
    am: string;
    pm: string;
    increase: string;
    decrease: string;
    /** `{count}` is replaced by the number of days. */
    dayCount: string;
    dayCountOne: string;
}

/** Everything needed to render the picker in one language. */
export interface CalendarLocale {
    code: LocaleCode;
    dir: Direction;
    digits: DigitSet;
    months: Record<CalendarType, readonly string[]>;
    monthsShort: Record<CalendarType, readonly string[]>;
    /** Full weekday names, Sunday-first. */
    weekdays: readonly string[];
    /** Compact weekday names, Sunday-first. */
    weekdaysShort: readonly string[];
    /** Two-letter (or one-letter) weekday names, Sunday-first. */
    weekdaysMin: readonly string[];
    ui: CalendarLocaleUi;
}

const EN_UI: CalendarLocaleUi = {
    today: 'Today',
    selectDate: 'Select date',
    selectRange: 'Select date range',
    startDate: 'Start date',
    endDate: 'End date',
    clear: 'Clear',
    close: 'Close',
    apply: 'Apply',
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    previousYear: 'Previous year',
    nextYear: 'Next year',
    chooseMonth: 'Choose month',
    chooseYear: 'Choose year',
    month: 'Month',
    year: 'Year',
    hour: 'Hour',
    minute: 'Minute',
    holiday: 'Holiday',
    weekend: 'Weekend',
    thisWeek: 'This week',
    thisMonth: 'This month',
    thisYear: 'This year',
    noDate: 'No date',
    calendar: 'Calendar',
    gregorian: 'Gregorian',
    jalali: 'Jalali',
    hijri: 'Hijri',
    time: 'Time',
    am: 'AM',
    pm: 'PM',
    increase: 'Increase',
    decrease: 'Decrease',
    dayCount: '{count} days',
    dayCountOne: '{count} day',
};

const FA_UI: CalendarLocaleUi = {
    today: 'امروز',
    selectDate: 'انتخاب تاریخ',
    selectRange: 'انتخاب بازه',
    startDate: 'تاریخ شروع',
    endDate: 'تاریخ پایان',
    clear: 'پاک کردن',
    close: 'بستن',
    apply: 'اعمال',
    previousMonth: 'ماه قبل',
    nextMonth: 'ماه بعد',
    previousYear: 'سال قبل',
    nextYear: 'سال بعد',
    chooseMonth: 'انتخاب ماه',
    chooseYear: 'انتخاب سال',
    month: 'ماه',
    year: 'سال',
    hour: 'ساعت',
    minute: 'دقیقه',
    holiday: 'تعطیل',
    weekend: 'آخر هفته',
    thisWeek: 'این هفته',
    thisMonth: 'این ماه',
    thisYear: 'این سال',
    noDate: 'بدون تاریخ',
    calendar: 'تقویم',
    gregorian: 'میلادی',
    jalali: 'شمسی',
    hijri: 'قمری',
    time: 'زمان',
    am: 'ق.ظ',
    pm: 'ب.ظ',
    increase: 'افزایش',
    decrease: 'کاهش',
    dayCount: '{count} روز',
    dayCountOne: '{count} روز',
};

const AR_UI: CalendarLocaleUi = {
    today: 'اليوم',
    selectDate: 'اختر التاريخ',
    selectRange: 'اختر النطاق',
    startDate: 'تاريخ البداية',
    endDate: 'تاريخ النهاية',
    clear: 'مسح',
    close: 'إغلاق',
    apply: 'تطبيق',
    previousMonth: 'الشهر السابق',
    nextMonth: 'الشهر التالي',
    previousYear: 'السنة السابقة',
    nextYear: 'السنة التالية',
    chooseMonth: 'اختر الشهر',
    chooseYear: 'اختر السنة',
    month: 'الشهر',
    year: 'السنة',
    hour: 'الساعة',
    minute: 'الدقيقة',
    holiday: 'عطلة',
    weekend: 'نهاية الأسبوع',
    thisWeek: 'هذا الأسبوع',
    thisMonth: 'هذا الشهر',
    thisYear: 'هذه السنة',
    noDate: 'بلا تاريخ',
    calendar: 'التقويم',
    gregorian: 'ميلادي',
    jalali: 'شمسي',
    hijri: 'قمري',
    time: 'الوقت',
    am: 'ص',
    pm: 'م',
    increase: 'زيادة',
    decrease: 'إنقاص',
    dayCount: 'عدد الأيام: {count}',
    dayCountOne: 'يوم واحد',
};

/** Locale data for every shipped language. */
export const LOCALES: Record<LocaleCode, CalendarLocale> = {
    en: {
        code: 'en',
        dir: 'ltr',
        digits: 'latin',
        months: {
            gregorian: [
                'January',
                'February',
                'March',
                'April',
                'May',
                'June',
                'July',
                'August',
                'September',
                'October',
                'November',
                'December',
            ],
            jalali: [
                'Farvardin',
                'Ordibehesht',
                'Khordad',
                'Tir',
                'Mordad',
                'Shahrivar',
                'Mehr',
                'Aban',
                'Azar',
                'Dey',
                'Bahman',
                'Esfand',
            ],
            hijri: [
                'Muharram',
                'Safar',
                'Rabi al-Awwal',
                'Rabi al-Thani',
                'Jumada al-Awwal',
                'Jumada al-Thani',
                'Rajab',
                'Shaban',
                'Ramadan',
                'Shawwal',
                'Dhu al-Qadah',
                'Dhu al-Hijjah',
            ],
        },
        monthsShort: {
            gregorian: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
            jalali: ['Far', 'Ord', 'Kho', 'Tir', 'Mor', 'Sha', 'Meh', 'Aba', 'Aza', 'Dey', 'Bah', 'Esf'],
            hijri: [
                'Muh',
                'Saf',
                'Rab I',
                'Rab II',
                'Jum I',
                'Jum II',
                'Raj',
                'Sha',
                'Ram',
                'Shaw',
                'Dhu Q',
                'Dhu H',
            ],
        },
        weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
        weekdaysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        weekdaysMin: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
        ui: EN_UI,
    },
    fa: {
        code: 'fa',
        dir: 'rtl',
        digits: 'persian',
        months: {
            gregorian: [
                'ژانویه',
                'فوریه',
                'مارس',
                'آوریل',
                'مه',
                'ژوئن',
                'ژوئیه',
                'اوت',
                'سپتامبر',
                'اکتبر',
                'نوامبر',
                'دسامبر',
            ],
            jalali: [
                'فروردین',
                'اردیبهشت',
                'خرداد',
                'تیر',
                'مرداد',
                'شهریور',
                'مهر',
                'آبان',
                'آذر',
                'دی',
                'بهمن',
                'اسفند',
            ],
            hijri: [
                'محرم',
                'صفر',
                'ربیع‌الاول',
                'ربیع‌الثانی',
                'جمادی‌الاول',
                'جمادی‌الثانی',
                'رجب',
                'شعبان',
                'رمضان',
                'شوال',
                'ذی‌القعده',
                'ذی‌الحجه',
            ],
        },
        monthsShort: {
            gregorian: ['ژان', 'فور', 'مار', 'آور', 'مه', 'ژوئن', 'ژوئی', 'اوت', 'سپت', 'اکت', 'نوا', 'دسا'],
            jalali: ['فرو', 'ارد', 'خرد', 'تیر', 'مرد', 'شهر', 'مهر', 'آبا', 'آذر', 'دی', 'بهم', 'اسف'],
            hijri: ['محر', 'صفر', 'ربیع ۱', 'ربیع ۲', 'جمادی ۱', 'جمادی ۲', 'رجب', 'شعب', 'رمض', 'شوا', 'ذی‌ق', 'ذی‌ح'],
        },
        weekdays: ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'],
        weekdaysShort: ['ی', 'د', 'س', 'چ', 'پ', 'ج', 'ش'],
        weekdaysMin: ['ی', 'د', 'س', 'چ', 'پ', 'ج', 'ش'],
        ui: FA_UI,
    },
    ar: {
        code: 'ar',
        dir: 'rtl',
        digits: 'arabic',
        months: {
            gregorian: [
                'يناير',
                'فبراير',
                'مارس',
                'أبريل',
                'مايو',
                'يونيو',
                'يوليو',
                'أغسطس',
                'سبتمبر',
                'أكتوبر',
                'نوفمبر',
                'ديسمبر',
            ],
            jalali: [
                'فروردين',
                'أرديبهشت',
                'خرداد',
                'تير',
                'مرداد',
                'شهريور',
                'مهر',
                'آبان',
                'آذر',
                'دي',
                'بهمن',
                'إسفند',
            ],
            hijri: [
                'محرم',
                'صفر',
                'ربيع الأول',
                'ربيع الآخر',
                'جمادى الأولى',
                'جمادى الآخرة',
                'رجب',
                'شعبان',
                'رمضان',
                'شوال',
                'ذو القعدة',
                'ذو الحجة',
            ],
        },
        monthsShort: {
            gregorian: ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس'],
            jalali: ['فرو', 'أرد', 'خرد', 'تير', 'مرد', 'شهر', 'مهر', 'آبا', 'آذر', 'دي', 'بهم', 'إسف'],
            hijri: ['محر', 'صفر', 'ربيع ١', 'ربيع ٢', 'جمادى ١', 'جمادى ٢', 'رجب', 'شعب', 'رمض', 'شوا', 'ذو ق', 'ذو ح'],
        },
        weekdays: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
        weekdaysShort: ['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'],
        weekdaysMin: ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'],
        ui: AR_UI,
    },
};

/** Default locale per display calendar: gregorian -> en, jalali -> fa, hijri -> ar. */
export const DEFAULT_LOCALE_FOR_CALENDAR: Record<CalendarType, LocaleCode> = {
    gregorian: 'en',
    jalali: 'fa',
    hijri: 'ar',
};

/** Safe lookup: unknown codes fall back to English. */
export function getLocale(code: string | null | undefined): CalendarLocale {
    if (code === 'en' || code === 'fa' || code === 'ar') {
        return LOCALES[code];
    }

    return LOCALES.en;
}
