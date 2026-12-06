import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import {
  PreSchoolAdmissionReport, PreSchoolCollect, PreSchoolPaymentSave, PreSchoolPendingReport, PreSchoolReceipt, PreSchoolStudentDetail,
  PreSchoolPhotoSlot, PreSchoolStudentListItem, PreSchoolParentChild, PreSchoolReceiptMailResult, PreSchoolReferrer, PreSchoolStudentPhotos, PreSchoolStudentSave
} from '../models/preschool-student.model';
import { PreSchoolCollectionReport } from '../models/preschool-finance.model';

/** Avijan PreSchool admissions, fee collection, receipts and their reports. */
@Injectable({ providedIn: 'root' })
export class PreSchoolStudentService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/preschool`;

  list(filter: { search?: string; classId?: number | null; status?: string | null }): Observable<PreSchoolStudentListItem[]> {
    const params: Record<string, string> = {};
    if (filter.search) params['search'] = filter.search;
    if (filter.classId) params['classId'] = String(filter.classId);
    if (filter.status) params['status'] = filter.status;
    return this.http.get<ApiResponse<PreSchoolStudentListItem[]>>(`${this.base}/students`, { params }).pipe(map(r => r.data));
  }

  /** Marks a child Active or Inactive (PreSchool admin or receptionist). */
  setStatus(id: number, status: 'Active' | 'Inactive', on?: string | null): Observable<PreSchoolStudentDetail> {
    return this.http.put<ApiResponse<PreSchoolStudentDetail>>(`${this.base}/students/${id}/status`, { status, on: on || null })
      .pipe(map(r => r.data));
  }

  get(id: number): Observable<PreSchoolStudentDetail> {
    return this.http.get<ApiResponse<PreSchoolStudentDetail>>(`${this.base}/students/${id}`).pipe(map(r => r.data));
  }

  save(id: number | null, body: PreSchoolStudentSave): Observable<PreSchoolStudentDetail> {
    const call = id === null
      ? this.http.post<ApiResponse<PreSchoolStudentDetail>>(`${this.base}/students`, body)
      : this.http.put<ApiResponse<PreSchoolStudentDetail>>(`${this.base}/students/${id}`, body);
    return call.pipe(map(r => r.data));
  }

  photos(id: number): Observable<PreSchoolStudentPhotos> {
    return this.http.get<ApiResponse<PreSchoolStudentPhotos>>(`${this.base}/students/${id}/photos`).pipe(map(r => r.data));
  }

  /** Saves one photo; null removes it. */
  savePhoto(id: number, slot: PreSchoolPhotoSlot, dataUrl: string | null): Observable<PreSchoolStudentPhotos> {
    return this.http.put<ApiResponse<PreSchoolStudentPhotos>>(`${this.base}/students/${id}/photos/${slot}`, { dataUrl })
      .pipe(map(r => r.data));
  }

  collect(studentId: number, body: PreSchoolCollect): Observable<PreSchoolReceipt> {
    return this.http.post<ApiResponse<PreSchoolReceipt>>(`${this.base}/students/${studentId}/receipts`, body).pipe(map(r => r.data));
  }

  receipt(id: number): Observable<PreSchoolReceipt> {
    return this.http.get<ApiResponse<PreSchoolReceipt>>(`${this.base}/receipts/${id}`).pipe(map(r => r.data));
  }

  cancelReceipt(id: number): Observable<PreSchoolReceipt> {
    return this.http.put<ApiResponse<PreSchoolReceipt>>(`${this.base}/receipts/${id}/cancel`, null).pipe(map(r => r.data));
  }

  /** upTo: count unpaid months up to this month ("yyyy-MM-01"), even one still ahead. */
  pending(classId: number | null, minMonths: number, upTo?: string | null): Observable<PreSchoolPendingReport> {
    const params: Record<string, string> = { minMonths: String(minMonths) };
    if (classId) params['classId'] = String(classId);
    if (upTo) params['upTo'] = upTo;
    return this.http.get<ApiResponse<PreSchoolPendingReport>>(`${this.base}/reports/pending-fees`, { params }).pipe(map(r => r.data));
  }

  /** Corrects a saved receipt's admission fee and other charges; money received stays as recorded. */
  correctReceipt(id: number, body: { admissionAmount: number | null; charges: { head: string; amount: number; note?: string | null }[] }): Observable<PreSchoolReceipt> {
    return this.http.put<ApiResponse<PreSchoolReceipt>>(`${this.base}/receipts/${id}/charges`, body).pipe(map(r => r.data));
  }

  /** Deletes a receipt entered by mistake (the PreSchool admin is alerted). */
  deleteReceipt(id: number): Observable<boolean> {
    return this.http.delete<ApiResponse<boolean>>(`${this.base}/receipts/${id}`).pipe(map(r => r.data));
  }

  /** Deletes the latest instalment of a receipt, entered by mistake. */
  deletePayment(receiptId: number, paymentId: number): Observable<PreSchoolReceipt> {
    return this.http.delete<ApiResponse<PreSchoolReceipt>>(`${this.base}/receipts/${receiptId}/payments/${paymentId}`).pipe(map(r => r.data));
  }

  /** The signed-in parent's children, with fees, receipts and results. */
  parentChildren(): Observable<PreSchoolParentChild[]> {
    return this.http.get<ApiResponse<PreSchoolParentChild[]>>(`${this.base}/parent/children`).pipe(map(r => r.data));
  }

  /** One of the parent's own receipts, to print or save. */
  parentReceipt(id: number): Observable<PreSchoolReceipt> {
    return this.http.get<ApiResponse<PreSchoolReceipt>>(`${this.base}/parent/receipts/${id}`).pipe(map(r => r.data));
  }

  /** Emails a receipt to the child's guardian; pdfBase64 is the parent copy to attach. */
  emailReceipt(receiptId: number, pdfBase64: string | null): Observable<PreSchoolReceiptMailResult> {
    return this.http.post<ApiResponse<PreSchoolReceiptMailResult>>(`${this.base}/receipts/${receiptId}/email`, { pdfBase64 })
      .pipe(map(r => r.data));
  }

  /** The teachers and receptionists who can be named as a child's referrer. */
  referrers(): Observable<PreSchoolReferrer[]> {
    return this.http.get<ApiResponse<PreSchoolReferrer[]>>(`${this.base}/referrers`).pipe(map(r => r.data));
  }

  /** Every payment received between two dates ("yyyy-MM-dd"), with who collected it. */
  collections(from: string, to: string): Observable<PreSchoolCollectionReport> {
    return this.http.get<ApiResponse<PreSchoolCollectionReport>>(`${this.base}/reports/collections`, { params: { from, to } })
      .pipe(map(r => r.data));
  }

  /** A further instalment against a receipt being paid in parts. */
  addPayment(receiptId: number, body: PreSchoolPaymentSave): Observable<PreSchoolReceipt> {
    return this.http.post<ApiResponse<PreSchoolReceipt>>(`${this.base}/receipts/${receiptId}/payments`, body).pipe(map(r => r.data));
  }

  /** Admissions between two dates ("yyyy-MM-dd"), by joining date. */
  admissions(from: string, to: string, classId: number | null): Observable<PreSchoolAdmissionReport> {
    const params: Record<string, string> = { from, to };
    if (classId) params['classId'] = String(classId);
    return this.http.get<ApiResponse<PreSchoolAdmissionReport>>(`${this.base}/reports/admissions`, { params }).pipe(map(r => r.data));
  }
}
