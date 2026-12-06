/** Avijan PreSchool masters, as the API's PreSchoolController returns them. */

export interface PreSchoolSubject {
  id: number;
  classId: number;
  name: string;
  maxMarks: number;
  sortOrder: number;
  isActive: boolean;
}

export interface PreSchoolFeeHead {
  id: number;
  classId: number;
  name: string;
  monthlyAmount: number;
  sortOrder: number;
  isActive: boolean;
}

export interface PreSchoolClass {
  id: number;
  name: string;
  sortOrder: number;
  admissionFee: number;
  minAgeMonths: number | null;
  maxAgeMonths: number | null;
  isActive: boolean;
  /** Sum of the active monthly fee heads. */
  monthlyTotal: number;
  subjects: PreSchoolSubject[];
  feeHeads: PreSchoolFeeHead[];
  /** Head → usual amount for the Fee Receipt's other rows (Registration, Annual, AdmissionKit…). */
  chargeRates?: Record<string, number>;
}

export interface PreSchoolGradeBand {
  id: number;
  minPercent: number;
  grade: string;
  remark: string | null;
}

export interface PreSchoolSettings {
  schoolName: string;
  address: string | null;
  phone: string | null;
  /** The Champahati office number, shared with the Computer Centre branch there. */
  officePhone?: string | null;
  email: string | null;
  mapUrl: string | null;
  uniformShopName: string | null;
  uniformShopAddress: string | null;
  uniformShopPhone: string | null;
  uniformShopMapUrl: string | null;
  receiptPrefix: string;
  /** The Champahati centre's opening day, "yyyy-MM-dd". */
  opensOn?: string | null;
  /** The attendance fence: staff can mark only within geofenceMetres of this point. */
  latitude?: number | null;
  longitude?: number | null;
  geofenceMetres?: number;
  /** The referring teacher's or receptionist's share of each admission payment, in percent. */
  referralPercent?: number;
  /** "yyyy-MM-01": monthly fees are charged from this month (the session start) or the joining month, whichever is later. */
  feesStartMonth?: string | null;
  modifiedBy: string | null;
  modifiedOn: string | null;
}

export interface PreSchoolOverview {
  settings: PreSchoolSettings;
  classes: PreSchoolClass[];
  gradeBands: PreSchoolGradeBand[];
}

export interface PreSchoolClassSave {
  name: string;
  sortOrder: number;
  admissionFee: number;
  minAgeMonths: number | null;
  maxAgeMonths: number | null;
  isActive: boolean;
}

export interface PreSchoolSubjectSave {
  classId: number;
  name: string;
  maxMarks: number;
  sortOrder: number;
  isActive: boolean;
}

export interface PreSchoolFeeHeadSave {
  classId: number;
  name: string;
  monthlyAmount: number;
  sortOrder: number;
  isActive: boolean;
}

export interface PreSchoolGradeBandSave {
  minPercent: number;
  grade: string;
  remark: string | null;
}

export type PreSchoolSettingsSave = Omit<PreSchoolSettings, 'modifiedBy' | 'modifiedOn'> & {
  /** True to clear the fees start month, so fees run from each child's joining month. */
  clearFeesStartMonth?: boolean;
};

/** "2 yrs 6 mths" from months, for showing a class's age range. */
export function ageLabel(months: number | null | undefined): string {
  // The API leaves empty values out of its JSON, so "not set" arrives as undefined.
  if (months == null) return '';
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years ? `${years} yr${years === 1 ? '' : 's'}` : '', rest ? `${rest} mth${rest === 1 ? '' : 's'}` : '']
    .filter(Boolean).join(' ') || '0 mths';
}

/** The public PreSchool page's data: active classes only, no staff details. */
export interface PreSchoolPublicClass {
  name: string;
  minAgeMonths?: number | null;
  maxAgeMonths?: number | null;
  admissionFee: number;
  monthlyTotal: number;
  subjects: string[];
}

export interface PreSchoolPublic {
  schoolName: string;
  address?: string | null;
  phone?: string | null;
  officePhone?: string | null;
  email?: string | null;
  mapUrl?: string | null;
  uniformShopName?: string | null;
  uniformShopAddress?: string | null;
  uniformShopPhone?: string | null;
  uniformShopMapUrl?: string | null;
  opensOn?: string | null;
  /** When the school put up its own classroom picture; empty shows the drawn one. */
  smartClassPhotoOn?: string | null;
  classes: PreSchoolPublicClass[];
  holidays: PreSchoolHoliday[];
}

/**
 * The school's Enquiry Form. The person to call back is worked out by the API
 * from mother, father or guardian, whoever gave a name and a number first.
 */
export interface PreSchoolEnquirySave {
  childName: string;
  childDateOfBirth: string | null;
  email?: string | null;
  classWanted: string | null;
  message?: string | null;
  /** "2026-27". */
  session: string | null;
  gender: 'Female' | 'Male' | null;
  motherName: string | null;
  motherOccupation: string | null;
  motherPhone: string | null;
  motherEmail: string | null;
  motherAddress: string | null;
  fatherName: string | null;
  fatherOccupation: string | null;
  fatherPhone: string | null;
  fatherEmail: string | null;
  fatherAddress: string | null;
  guardianName: string | null;
  guardianOccupation: string | null;
  guardianPhone: string | null;
  guardianAddress: string | null;
  /** Advertisement, Friends, Facebook, Leaflet, Hoardings, Others. */
  heardFrom: string[];
  /** Website or App for one sent by a parent; Office for one typed in at the desk. */
  source?: 'Website' | 'App' | 'Office';
}

export interface PreSchoolEnquiryFeedback {
  id: number;
  feedbackOn: string;
  note: string;
  createdBy?: string | null;
}

/** As the API returns it: empty values are left out, so every optional field may be missing. */
export interface PreSchoolEnquiry extends Partial<Omit<PreSchoolEnquirySave, 'childName' | 'heardFrom' | 'source'>> {
  id: number;
  childName: string;
  parentName: string;
  phone: string;
  createdOn: string;
  isHandled: boolean;
  handledBy?: string | null;
  handledOn?: string | null;
  heardFrom?: string[];
  source?: 'Website' | 'App' | 'Office';
  createdBy?: string | null;
  feedback?: PreSchoolEnquiryFeedback[];
}

/** A blank Enquiry Form. */
export function emptyEnquiry(session: string | null = null): PreSchoolEnquirySave {
  return {
    childName: '', childDateOfBirth: null, classWanted: null, session, gender: null,
    motherName: null, motherOccupation: null, motherPhone: null, motherEmail: null, motherAddress: null,
    fatherName: null, fatherOccupation: null, fatherPhone: null, fatherEmail: null, fatherAddress: null,
    guardianName: null, guardianOccupation: null, guardianPhone: null, guardianAddress: null, heardFrom: []
  };
}

/** A PreSchool closure; dates are "yyyy-MM-dd" and the same for a single day. */
export interface PreSchoolHoliday {
  id: number;
  fromDate: string;
  toDate: string;
  title: string;
  note?: string | null;
}

export interface PreSchoolHolidaySave {
  fromDate: string;
  toDate: string | null;
  title: string;
  note: string | null;
}

/** Today as "yyyy-MM-dd" in local time. */
export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;
}

/**
 * True while the Champahati centre has not opened: no opening day set yet, or
 * one still ahead. From the opening day on, the "coming soon" tagline goes.
 */
export function isComingSoon(opensOn: string | null | undefined): boolean {
  return !opensOn || opensOn > todayIso();
}

/** Avijan PreSchool is run with My Chhota School's curriculum; shown under the name everywhere. */
export const PRESCHOOL_POWERED_BY = 'powered by My Chhota School';


/* ------------------------------------------------------------ social */

/** The PreSchool's public page; the tag lets "Website visitors" count where a visit came from. */
export const PRESCHOOL_URL = 'https://www.avijan.in/preschool';

/** What a parent sends a friend when they share the PreSchool. */
export const PRESCHOOL_SHARE_TEXT =
  'Avijan PreSchool, Champahati (powered by My Chhota School) — Pre-Nursery to UKG. Admissions open:';

export function preschoolShareUrl(source: string): string {
  return `${PRESCHOOL_URL}?utm_source=${encodeURIComponent(source)}`;
}

export const PRESCHOOL_SHARE_WHATSAPP =
  `https://wa.me/?text=${encodeURIComponent(`${PRESCHOOL_SHARE_TEXT} ${preschoolShareUrl('whatsapp')}`)}`;
export const PRESCHOOL_SHARE_FACEBOOK =
  `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(preschoolShareUrl('facebook'))}`;

/** A wa.me chat link to the school's phone (Indian numbers get 91 in front); null when there is none. */
export function preschoolWhatsAppChat(phone?: string | null): string | null {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length < 10) return null;
  const full = digits.length === 10 ? `91${digits}` : digits.replace(/^0+/, '');
  return `https://wa.me/${full}?text=${encodeURIComponent('Hello, I would like to know about admission at Avijan PreSchool.')}`;
}
