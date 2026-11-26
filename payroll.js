/* ===========================
   1) إعداد Supabase
=========================== */

const SUPABASE_URL = "https://nfqlfgiujcsccktqcpuh.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5mcWxmZ2l1amNzY2NrdHFjcHVoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjAyOTQ0NDcsImV4cCI6MjA3NTg3MDQ0N30.IqrKyzEIqHCupk51wCRPcce_X4sQMo4tyBvyu0_pgzw"; // ضع مفتاحك هنا

if (!window.supabase || !window.supabase.createClient) {
  throw new Error("Supabase SDK not loaded. تأكد من تضمين CDN قبل payroll.js");
}

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/* ===========================
   2) عناصر الواجهة
=========================== */

const el = {
  notice: document.getElementById("topNotice"),
  noticeText: document.getElementById("topNoticeText"),
  noticeClose: document.getElementById("topNoticeClose"),

  btnAddMonthlyPayroll: document.getElementById("btnAddMonthlyPayroll"),
btnAddHourlyTask: document.getElementById("btnAddHourlyTask"),

  btnRefresh: document.getElementById("btnRefresh"),
  btnAddEmployee: document.getElementById("btnAddEmployee"),

  monthInput: document.getElementById("monthInput"),
  btnNextMonth: document.getElementById("btnNextMonth"),
  btnLoadMonth: document.getElementById("btnLoadMonth"),
  btnGenerateMonth: document.getElementById("btnGenerateMonth"),

  employeesCount: document.getElementById("employeesCount"),
  payrollCount: document.getElementById("payrollCount"),

  sumPlanned: document.getElementById("sumPlanned"),
  sumPaid: document.getElementById("sumPaid"),
  remaining: document.getElementById("remaining"),

  filterStatus: document.getElementById("filterStatus"),
  searchInput: document.getElementById("searchInput"),

  payrollTbody: document.getElementById("payrollTbody"),
  dataStatus: document.getElementById("dataStatus"),

  // Payroll Modal
  modalPayroll: document.getElementById("modalPayroll"),
  payrollModalClose: document.getElementById("payrollModalClose"),
  payrollCancel: document.getElementById("payrollCancel"),
  payrollForm: document.getElementById("payrollForm"),
  payrollModalTitle: document.getElementById("payrollModalTitle"),
  employeeSelect: document.getElementById("employeeSelect"),
  payrollMonth: document.getElementById("payrollMonth"),
  payrollAmount: document.getElementById("payrollAmount"),
  payrollNote: document.getElementById("payrollNote"),

  // Employee Modal
  modalEmployee: document.getElementById("modalEmployee"),
  employeeModalClose: document.getElementById("employeeModalClose"),
  employeeCancel: document.getElementById("employeeCancel"),
  employeeForm: document.getElementById("employeeForm"),
  empName: document.getElementById("empName"),
  empRole: document.getElementById("empRole"),
  empSalaryType: document.getElementById("empSalaryType"),
  empBaseSalary: document.getElementById("empBaseSalary"),
};

/* ===========================
   3) State
=========================== */

let state = {
  employees: [],
  payrolls: [],           // payroll rows for selected month (with employee join)
  selectedMonth: "",
  editingPayrollId: null, // if not null => update instead of insert
};

/* ===========================
   4) Helpers
=========================== */

function showNotice(message) {
  el.noticeText.textContent = message;
  el.notice.classList.remove("hidden");
}
function hideNotice() {
  el.notice.classList.add("hidden");
  el.noticeText.textContent = "";
}

function fmtCurrency(n) {
  const x = Number(n || 0);
  return x.toLocaleString("en-US") + " ل.س";
}

function safeNumber(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function getNextMonthYYYYMM() {
  const d = new Date();
  const y = d.getFullYear();
  const m = d.getMonth() + 1; // 1..12
  const next = new Date(y, m, 1); // next month
  const yyyy = next.getFullYear();
  const mm = String(next.getMonth() + 1).padStart(2, "0");
  return `${yyyy}-${mm}`;
}

function escapeHtml(s) {
  const str = String(s ?? "");
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function statusPill(status) {
  if (status === "paid") return `<span class="pill pill--paid">مدفوع</span>`;
  return `<span class="pill pill--planned">غير مدفوع</span>`;
}

/* ===========================
   5) Supabase Queries
=========================== */

// Employees
async function fetchEmployees() {
  const { data, error } = await supabaseClient
    .from("employees")
    .select("id, full_name, role, salary_type, base_salary, is_active")
    .eq("is_active", true)
    .order("full_name", { ascending: true });

  if (error) throw error;
  return data || [];
}

async function insertEmployee(row) {
  const { data, error } = await supabaseClient
    .from("employees")
    .insert(row)
    .select("id, full_name, role, salary_type, base_salary, is_active")
    .single();

  if (error) throw error;
  return data;
}

// Payrolls
async function fetchPayrollsForMonth(month) {
  const { data, error } = await supabaseClient
    .from("payrolls")
    .select(`
      id,
      employee_id,
      month,
      expected_amount,
      status,
      paid_at,
      note,
      created_at,
      employees:employee_id (
        id,
        full_name,
        role,
        base_salary
      )
    `)
    .eq("month", month)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

async function insertPayroll(row) {
  // row: { employee_id, month, expected_amount, status?, note? }
  const { data, error } = await supabaseClient
    .from("payrolls")
    .insert(row)
    .select(`
      id, employee_id, month, expected_amount, status, paid_at, note, created_at,
      employees:employee_id (id, full_name, role, base_salary)
    `)
    .single();

  if (error) throw error;
  return data;
}

async function updatePayroll(payrollId, patch) {
  const { data, error } = await supabaseClient
    .from("payrolls")
    .update(patch)
    .eq("id", payrollId)
    .select(`
      id, employee_id, month, expected_amount, status, paid_at, note, created_at,
      employees:employee_id (id, full_name, role, base_salary)
    `)
    .single();

  if (error) throw error;
  return data;
}

async function deletePayroll(payrollId) {
  const { error } = await supabaseClient
    .from("payrolls")
    .delete()
    .eq("id", payrollId);

  if (error) throw error;
}

async function generatePayrollsForMonth(month) {
  // 1) get active employees
  const employees = await fetchEmployees();

  // 2) get current payrolls for month
  const payrolls = await fetchPayrollsForMonth(month);
  const existingEmployeeIds = new Set((payrolls || []).map(p => p.employee_id));

  // 3) insert missing payroll rows
  const toInsert = employees
    .filter(e => !existingEmployeeIds.has(e.id))
    .map(e => ({
      employee_id: e.id,
      month,
      expected_amount: safeNumber(e.base_salary),
      status: "planned",
      note: null
    }));

  if (toInsert.length === 0) return { inserted: 0 };

  const { error } = await supabaseClient
    .from("payrolls")
    .insert(toInsert);

  if (error) throw error;
  return { inserted: toInsert.length };
}

async function markPayrollPaid(payroll) {
  const paidAt = new Date().toISOString();

  // 1) تحديث الراتب إلى مدفوع
  const { data: updated, error } = await supabaseClient
    .from("payrolls")
    .update({
      status: "paid",
      paid_at: paidAt
    })
    .eq("id", payroll.id)
    .select(`
      id,
      expected_amount,
      employees:employee_id (
        full_name
      )
    `)
    .single();

  if (error) throw error;

  // 2) تسجيله كمصروف في الصندوق
  const employeeName = updated?.employees?.full_name || "راتب موظف";

  const { error: cashError } = await supabaseClient
  .from("cash_expenses")
  .upsert({
    category: "رواتب",
    expense_type: "salary",
    source: employeeName,
    amount: Number(updated.expected_amount),
    note: `راتب شهر ${state.selectedMonth}`,
    ref_id: updated.id,
    created_at: new Date().toISOString()
  }, {
    onConflict: "ref_id"
  });



  if (cashError) {
    // الراتب مدفوع، لكن الصندوق لم يُسجل
    // نُظهر تنبيه ولا نكسر النظام
    showNotice(
      "تم دفع الراتب، لكن لم يتم تسجيله في الصندوق. تحقق من جدول cash_expenses أو الصلاحيات."
    );
  }

  return updated;
}


/* ===========================
   6) UI Rendering
=========================== */

function renderEmployeesSelect(filterType = null) {
  el.employeeSelect.innerHTML = "";

  const list = filterType
    ? state.employees.filter(e => e.salary_type === filterType)
    : state.employees;

  if (!list.length) {
    el.employeeSelect.innerHTML =
      `<option value="">لا يوجد موظفين مطابقين</option>`;
    return;
  }

  for (const emp of list) {
    const label = `${emp.full_name}${emp.role ? " — " + emp.role : ""}`;
    const opt = document.createElement("option");
    opt.value = emp.id;
    opt.textContent = label;
    el.employeeSelect.appendChild(opt);
  }
}


function computeMonthTotals(payrolls) {
  let planned = 0;
  let paid = 0;
  for (const p of payrolls || []) {
    const amt = safeNumber(p.expected_amount);
    if (p.status === "paid") paid += amt;
    else planned += amt;
  }
  return { planned, paid, remaining: planned };
}

function passesFilters(row) {
  const status = el.filterStatus.value;
  const q = (el.searchInput.value || "").trim().toLowerCase();

  if (status !== "all" && row.status !== status) return false;

  if (q) {
    const name = row?.employees?.full_name || "";
    const role = row?.employees?.role || "";
    const hay = `${name} ${role} ${row.month}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

function renderSummary() {
  const { planned, paid, remaining } = computeMonthTotals(state.payrolls);
  el.sumPlanned.textContent = fmtCurrency(planned);
  el.sumPaid.textContent = fmtCurrency(paid);
  el.remaining.textContent = fmtCurrency(remaining);

  el.remaining.classList.remove("card__value--income", "card__value--expense");
  if (remaining > 0) el.remaining.classList.add("card__value--expense");
  else el.remaining.classList.add("card__value--income");
}

function renderTable() {
  const rows = (state.payrolls || []).filter(passesFilters);

  el.payrollCount.textContent = `${rows.length} راتب`;
  el.payrollTbody.innerHTML = "";

  if (!rows.length) {
    el.payrollTbody.innerHTML = `
      <tr>
        <td colspan="6" class="muted" style="padding:18px 14px;">
          لا توجد رواتب لهذا الشهر أو لا توجد نتائج مطابقة.
        </td>
      </tr>
    `;
    return;
  }

  const html = rows.map(p => {
    const empName = p?.employees?.full_name || "—";
    const empRole = p?.employees?.role || "—";
    const amount = safeNumber(p.expected_amount);
    const amountText = amount.toLocaleString("en-US") + " ل.س";

    const btnPay = (p.status === "paid")
      ? `<button class="btn btn--ghost" type="button" data-action="unpay" data-id="${p.id}" disabled>مدفوع</button>`
      : `<button class="btn btn--success" type="button" data-action="pay" data-id="${p.id}">دفع</button>`;

    return `
      <tr>
        <td>${escapeHtml(empName)}</td>
        <td>${escapeHtml(empRole)}</td>
        <td>${escapeHtml(p.month || "-")}</td>
        <td>${statusPill(p.status)}</td>
        <td class="amount">${escapeHtml(amountText)}</td>
        <td>
          <div class="rowActions">
            ${btnPay}
            <button class="btn btn--ghost" type="button" data-action="edit" data-id="${p.id}">تعديل</button>
            <button class="btn btn--danger" type="button" data-action="delete" data-id="${p.id}">حذف</button>
          </div>
        </td>
      </tr>
    `;
  }).join("");

  el.payrollTbody.innerHTML = html;
}

/* ===========================
   7) Modals
=========================== */

function openModal(modalEl) {
  modalEl.classList.remove("hidden");
}
function closeModal(modalEl) {
  modalEl.classList.add("hidden");
}

function resetPayrollFormToAddMode() {
  state.editingPayrollId = null;
  el.payrollModalTitle.textContent = "إضافة راتب للشهر";
  el.payrollMonth.value = state.selectedMonth || el.monthInput.value || "";
  el.payrollAmount.value = "";
  el.payrollNote.value = "";
}

function fillPayrollFormForEdit(payroll) {
  state.editingPayrollId = payroll.id;
  el.payrollModalTitle.textContent = "تعديل راتب";
  el.employeeSelect.value = payroll.employee_id;
  el.payrollMonth.value = payroll.month || "";
  el.payrollAmount.value = safeNumber(payroll.expected_amount);
  el.payrollNote.value = payroll.note || "";
}

/* ===========================
   8) Load / Actions
=========================== */

async function reloadEmployees() {
  const employees = await fetchEmployees();
  state.employees = employees;
  el.employeesCount.textContent = `${employees.length} موظف`;
  renderEmployeesSelect();
}

async function loadMonth(month) {
  hideNotice();

  if (!month || !/^\d{4}-\d{2}$/.test(month)) {
    showNotice("الرجاء إدخال الشهر بصيغة صحيحة: YYYY-MM مثل 2026-02");
    return;
  }

  state.selectedMonth = month;
  el.dataStatus.textContent = "جاري تحميل رواتب الشهر...";

  try {
    const payrolls = await fetchPayrollsForMonth(month);
    state.payrolls = payrolls;
    renderSummary();
    renderTable();
    el.dataStatus.textContent = `تم التحميل لشهر ${month}.`;
  } catch (e) {
    const msg = e?.message || "فشل تحميل الرواتب.";
    showNotice(msg);
    el.dataStatus.textContent = "فشل التحميل.";
  }
}

async function handleGenerate() {
  hideNotice();
  const month = el.monthInput.value.trim();

  if (!month || !/^\d{4}-\d{2}$/.test(month)) {
    showNotice("الرجاء إدخال الشهر بصيغة YYYY-MM.");
    return;
  }

  el.dataStatus.textContent = "جاري توليد الرواتب...";
  try {
    const res = await generatePayrollsForMonth(month);
    showNotice(`تم توليد ${res.inserted} رواتب جديدة لهذا الشهر.`);
    await loadMonth(month);
  } catch (e) {
    const msg = e?.message || "فشل توليد الرواتب.";
    showNotice(msg);
    el.dataStatus.textContent = "فشل التوليد.";
  }
}

async function handlePayrollSave(e) {
  e.preventDefault();
  hideNotice();

  const employeeId = el.employeeSelect.value;
  const month = el.payrollMonth.value.trim();
  const amount = safeNumber(el.payrollAmount.value);
  const note = (el.payrollNote.value || "").trim() || null;

  if (!employeeId) {
    showNotice("اختر موظفًا أولًا.");
    return;
  }
  if (!month || !/^\d{4}-\d{2}$/.test(month)) {
    showNotice("الشهر غير صحيح. استخدم YYYY-MM.");
    return;
  }
  if (amount <= 0) {
    showNotice("الرجاء إدخال مبلغ أكبر من 0.");
    return;
  }

  el.dataStatus.textContent = "جاري حفظ الراتب...";
  try {
    if (state.editingPayrollId) {
  const updated = await updatePayroll(state.editingPayrollId, {
    employee_id: employeeId,
    month,
    expected_amount: amount,
    note
  });

  // 🔗 إذا كان الراتب مدفوع → عدّل الصندوق
  if (updated.status === "paid") {
    await supabaseClient
      .from("cash_expenses")
      .update({
        amount: Number(amount),
        source: updated?.employees?.full_name || "راتب موظف"
      })
      .eq("ref_id", updated.id)
      .eq("category", "رواتب");
  }

  showNotice("تم تعديل الراتب.");
}
 else {
      await insertPayroll({
        employee_id: employeeId,
        month,
        expected_amount: amount,
        status: "planned",
        note
      });
      showNotice("تمت إضافة الراتب.");
    }

    closeModal(el.modalPayroll);

    // إذا كان المستخدم يشتغل على نفس الشهر المختار
    el.monthInput.value = month;
    await loadMonth(month);
  } catch (e2) {
    const msg = e2?.message || "فشل حفظ الراتب.";
    showNotice(msg);
    el.dataStatus.textContent = "فشل الحفظ.";
  }
}

async function handleEmployeeSave(e) {
  e.preventDefault();
  hideNotice();

  const full_name = (el.empName.value || "").trim();
  const role = (el.empRole.value || "").trim() || null;
  const salary_type = el.empSalaryType.value;
  const base_salary = safeNumber(el.empBaseSalary.value);

  if (!full_name) {
    showNotice("أدخل اسم الموظف.");
    return;
  }
  if (base_salary <= 0) {
    showNotice("أدخل راتبًا أساسيًا أكبر من 0.");
    return;
  }

  el.dataStatus.textContent = "جاري حفظ الموظف...";
  try {
    await insertEmployee({
      full_name,
      role,
      salary_type,
      base_salary,
      is_active: true
    });

    showNotice("تمت إضافة الموظف.");
    closeModal(el.modalEmployee);

    // reset form
    el.empName.value = "";
    el.empRole.value = "";
    el.empSalaryType.value = "monthly";
    el.empBaseSalary.value = "";

    await reloadEmployees();
  } catch (e2) {
    const msg = e2?.message || "فشل إضافة الموظف.";
    showNotice(msg);
    el.dataStatus.textContent = "فشل الحفظ.";
  }
}

function findPayrollById(id) {
  return (state.payrolls || []).find(p => p.id === id);
}

async function handleRowAction(action, id) {
  hideNotice();

  const payroll = findPayrollById(id);
  if (!payroll) {
    showNotice("لم يتم العثور على السجل.");
    return;
  }

  // ================== EDIT ==================
  if (action === "edit") {
    fillPayrollFormForEdit(payroll);
    openModal(el.modalPayroll);
    return;
  }

  // ================== DELETE ==================
  if (action === "delete") {
    const ok = confirm("هل أنت متأكد من حذف هذا الراتب؟");
    if (!ok) return;

    el.dataStatus.textContent = "جاري الحذف...";

    try {
      // 🧹 1) حذف المصروف المرتبط (إن وجد)

const { error: cashErr } = await supabaseClient
  .from("cash_expenses")
  .delete()
  .eq("ref_id", payroll.id);

if (cashErr) throw cashErr;

// 🗑️ حذف الراتب
await deletePayroll(payroll.id);


      showNotice("تم حذف الراتب وتحديث الصندوق.");
      await loadMonth(state.selectedMonth || el.monthInput.value.trim());
    } catch (e) {
      showNotice(e?.message || "فشل الحذف.");
      el.dataStatus.textContent = "فشل الحذف.";
    }
    return;
  }

  // ================== PAY ==================
  if (action === "pay") {
    const ok = confirm(
      `تأكيد دفع راتب: ${payroll?.employees?.full_name || ""} بمبلغ ${fmtCurrency(payroll.expected_amount)}؟`
    );
    if (!ok) return;

    el.dataStatus.textContent = "جاري تسجيل الدفع...";

    try {
      await markPayrollPaid(payroll);
      showNotice("تم دفع الراتب وتسجيله في الصندوق.");
      await loadMonth(state.selectedMonth || el.monthInput.value.trim());
    } catch (e) {
      showNotice(e?.message || "فشل الدفع.");
      el.dataStatus.textContent = "فشل الدفع.";
    }
    return;
  }
}


/* ===========================
   9) Events
=========================== */

function wireEvents() {
  el.noticeClose.addEventListener("click", hideNotice);

  el.btnRefresh.addEventListener("click", async () => {
    await reloadEmployees();
    await loadMonth(el.monthInput.value.trim() || state.selectedMonth || getNextMonthYYYYMM());
  });

  el.btnNextMonth.addEventListener("click", () => {
    el.monthInput.value = getNextMonthYYYYMM();
  });

  el.btnLoadMonth.addEventListener("click", async () => {
    await loadMonth(el.monthInput.value.trim());
  });

  el.btnGenerateMonth.addEventListener("click", handleGenerate);

  // ➕ راتب شهري (monthly)
el.btnAddMonthlyPayroll.addEventListener("click", () => {
  resetPayrollFormToAddMode();
  renderEmployeesSelect("monthly"); // 👈 فقط موظفين شهري
  el.payrollModalTitle.textContent = "إضافة راتب شهري";
  openModal(el.modalPayroll);
});

// ⏱️ ساعات / تاسك (hourly)
el.btnAddHourlyTask.addEventListener("click", () => {
  resetPayrollFormToAddMode();
  renderEmployeesSelect("hourly"); // 👈 فقط موظفين ساعة
  el.payrollModalTitle.textContent = "إضافة ساعات / تاسك";
  openModal(el.modalPayroll);
});


  el.btnAddEmployee.addEventListener("click", () => {
    openModal(el.modalEmployee);
  });

  // Modals close
  el.payrollModalClose.addEventListener("click", () => closeModal(el.modalPayroll));
  el.payrollCancel.addEventListener("click", () => closeModal(el.modalPayroll));
  el.employeeModalClose.addEventListener("click", () => closeModal(el.modalEmployee));
  el.employeeCancel.addEventListener("click", () => closeModal(el.modalEmployee));

  // click outside
  document.querySelectorAll(".modal").forEach(m => {
    m.addEventListener("click", (e) => {
      const t = e.target;
      if (t && t.dataset && t.dataset.close === "true") closeModal(m);
    });
  });

  el.payrollForm.addEventListener("submit", handlePayrollSave);
  el.employeeForm.addEventListener("submit", handleEmployeeSave);

  // filters
  el.filterStatus.addEventListener("change", () => {
    renderSummary();
    renderTable();
  });
  el.searchInput.addEventListener("input", () => {
    renderTable();
  });

  // table actions (event delegation)
  el.payrollTbody.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    await handleRowAction(action, id);
  });
}

/* ===========================
   10) Start
=========================== */

(function init() {
  // تعبئة الشهر القادم تلقائيًا كبداية
  el.monthInput.value = getNextMonthYYYYMM();

  wireEvents();

  // تحميل الموظفين ثم رواتب الشهر
  (async () => {
    try {
      await reloadEmployees();
      await loadMonth(el.monthInput.value.trim());
    } catch (e) {
      showNotice(e?.message || "خطأ في التهيئة.");
    }
  })();
})();
