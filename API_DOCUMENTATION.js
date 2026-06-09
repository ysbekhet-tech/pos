// ============================================
// توثيق الـ APIs الجديدة لنظام التأخير
// ============================================

/**
 * API: POST /api/attendance/quick-checkin
 * الغرض: تسجيل دخول/خروج سريع مع حساب التأخير تلقائياً
 * 
 * Request Body:
 * {
 *   "employeeId": "emp-123",
 *   "branchId": "branch-456" (اختياري)
 * }
 * 
 * Response (نجاح - دخول):
 * {
 *   "success": true,
 *   "message": "تم تسجيل دخول أحمد محمد بنجاح - متأخر بـ 1 ساعة و 30 دقيقة",
 *   "data": {
 *     "id": "att-789",
 *     "employeeId": "emp-123",
 *     "date": "2024-01-15",
 *     "checkIn": "2024-01-15T09:30:00Z",
 *     "checkOut": null,
 *     "status": "late",
 *     "lateMinutes": 90,
 *     "lateDeduction": 75.50,
 *     "overtimeMinutes": 0,
 *     "employee": {
 *       "id": "emp-123",
 *       "fullName": "أحمد محمد",
 *       "employeeNumber": "1001"
 *     }
 *   }
 * }
 * 
 * Response (نجاح - خروج):
 * {
 *   "success": true,
 *   "message": "تم تسجيل خروج أحمد محمد بنجاح - عمل ساعات إضافية: 1 ساعة و 30 دقيقة",
 *   "data": { ... }
 * }
 * 
 * Errors:
 * - 401: غير مصرح (لا يوجد token)
 * - 400: معرف الموظف مطلوب
 * - 404: الموظف غير موجود أو غير نشط
 * - 400: الموظف مسجل خروجه بالفعل
 */

/**
 * API: GET /api/attendance/quick-checkin?employeeId=emp-123
 * الغرض: جلب حالة التسجيل الحالية للموظف اليوم
 * 
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "hasCheckedIn": true,
 *     "hasCheckedOut": false,
 *     "checkInTime": "09:30:45",
 *     "checkOutTime": null,
 *     "record": {
 *       "id": "att-789",
 *       "checkIn": "2024-01-15T09:30:45Z",
 *       "checkOut": null,
 *       "lateMinutes": 90,
 *       "lateDeduction": 75.50,
 *       ...
 *     }
 *   }
 * }
 */

/**
 * API: PUT /api/employees (محدّث)
 * الحقول الجديدة:
 * {
 *   "id": "emp-123",
 *   "fullName": "أحمد محمد",
 *   "baseSalary": "5000",
 *   // الحقول الجديدة:
 *   "workStartTime": "08:00",      // HH:MM format
 *   "workEndTime": "17:00",        // HH:MM format
 *   "workHoursPerDay": "8",        // يمكن 7.5, 9, إلخ
 *   "lateDeductionPerHour": "50"   // مبلغ بالعملة المحلية
 * }
 * 
 * Response: Employee object مع الحقول الجديدة
 */

/**
 * API: POST /api/payroll (محدّث)
 * حسابات جديدة:
 * 
 * موجود من قبل:
 * - absenceDeductions: عدد أيام الغياب × الراتب اليومي
 * - advanceDeductions: مجموع التسليفات المعتمدة
 * 
 * جديد:
 * - lateDeductions: مجموع خصومات التأخير من جدول Attendance
 *   = SUM(attendance.lateDeduction) WHERE employeeId=X AND date في الشهر
 * 
 * الحساب:
 * totalDeductions = absenceDeductions + lateDeductions + advanceDeductions
 * netSalary = totalEarnings - totalDeductions
 * 
 * Response Payroll Object:
 * {
 *   "id": "payroll-123",
 *   "month": 1,
 *   "year": 2024,
 *   "baseSalary": 5000,
 *   "totalEarnings": 5500,
 *   "absenceDeductions": 0,
 *   "lateDeductions": 150.50,      // جديد
 *   "advanceDeductions": 500,
 *   "totalDeductions": 650.50,
 *   "netSalary": 4849.50,
 *   "notes": "أيام غياب: 0, خصم تأخير: 150.50"
 * }
 */

/**
 * Database Schema Changes:
 * 
 * Employee Table (NEW COLUMNS):
 * - work_start_time VARCHAR(5) DEFAULT '08:00'
 * - work_end_time VARCHAR(5) DEFAULT '17:00'
 * - work_hours_per_day DECIMAL(4,2) DEFAULT 8
 * - late_deduction_per_hour DECIMAL(15,2) DEFAULT 0
 * 
 * Attendance Table (NEW COLUMNS):
 * - late_minutes INT DEFAULT 0
 * - late_deduction DECIMAL(15,2) DEFAULT 0
 * - overtime_minutes INT DEFAULT 0
 * 
 * Payroll Table (MODIFIED):
 * - absence_deductions DECIMAL(15,2) DEFAULT 0   (جديد)
 * - late_deductions DECIMAL(15,2) DEFAULT 0      (جديد)
 * - تم فصل الخصومات بدلاً من عمود واحد "deductions"
 */

/**
 * Calculation Logic (من quick-checkin API):
 * 
 * function calculateLateAndOvertime(
 *   checkIn: DateTime,
 *   checkOut: DateTime | null,
 *   workStartTime: string,     // مثال: "08:00"
 *   workEndTime: string,       // مثال: "17:00"
 *   workHoursPerDay: number,   // مثال: 8
 *   lateDeductionPerHour: number // مثال: 50
 * )
 * 
 * 1. Parse workStartTime: [hours, minutes]
 * 2. Create expectedCheckIn = today at workStartTime
 * 3. Calculate lateMinutes = max(0, (checkIn - expectedCheckIn) / 60000)
 * 4. Calculate lateHours = lateMinutes / 60
 * 5. Calculate lateDeduction = lateHours × lateDeductionPerHour
 * 6. If checkOut exists:
 *    - Calculate actualWorkMinutes = (checkOut - checkIn) / 60000
 *    - Calculate expectedWorkMinutes = workHoursPerDay × 60
 *    - Calculate overtimeMinutes = max(0, actualWorkMinutes - expectedWorkMinutes)
 */

/**
 * UI Components:
 * 
 * 1. QuickCheckinModal (src/components/pos/QuickCheckinModal.tsx)
 *    - Employee dropdown selector
 *    - Current day status display
 *    - Check-in/Check-out button (يتغير حسب الحالة)
 *    - Success/Error message display
 *    - Modal styling with Arabic RTL support
 * 
 * 2. Employee Form Update (src/app/(dashboard)/employees/page.tsx)
 *    - Time inputs for workStartTime/workEndTime
 *    - Number inputs for workHoursPerDay and lateDeductionPerHour
 *    - Form validation before submission
 *    - Display in section "إعدادات ساعات العمل"
 * 
 * 3. POS Page Update (src/app/(dashboard)/pos/page.tsx)
 *    - "تسجيل حضور" button in top bar
 *    - Integrated QuickCheckinModal
 *    - Primary button styling
 */

/**
 * Error Handling:
 * 
 * ✓ Invalid employee ID → 404
 * ✓ Invalid time format → 400
 * ✓ Already checked out → 400 (cannot check in again same day)
 * ✓ Server errors → 500
 * 
 * All errors include descriptive Arabic messages
 */

/**
 * Testing Scenarios:
 * 
 * Scenario 1: Employee checks in on time
 * - Expected: status = 'present', lateMinutes = 0, lateDeduction = 0
 * 
 * Scenario 2: Employee checks in 1 hour late
 * - Expected: status = 'late', lateMinutes = 60, lateDeduction = 50 (if rate=50)
 * 
 * Scenario 3: Payroll generation with late deductions
 * - Expected: lateDeductions aggregated from attendance records
 *   totalDeductions includes late deductions
 */
