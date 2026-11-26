/* ===========================
   1) إعداد Supabase
/* ===========================
   1) إعداد Supabase
=========================== */

const SUPABASE_URL = "https://nfqlfgiujcsccktqcpuh.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5mcWxmZ2l1amNzY2NrdHFjcHVoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjAyOTQ0NDcsImV4cCI6MjA3NTg3MDQ0N30.IqrKyzEIqHCupk51wCRPcce_X4sQMo4tyBvyu0_pgzw";

if (!window.supabase || !window.supabase.createClient) {
  throw new Error("Supabase SDK not loaded. تأكد من تضمين CDN قبل app.js");
}

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);


/* ===========================
   2) عناصر الواجهة
=========================== */

const el = {
    contractsView: document.getElementById("contractsView"),
    
contractsTbody: document.getElementById("contractsTbody"),
btnAddContract: document.getElementById("btnAddContract"),
modalContract: document.getElementById("modalContract"),
contractForm: document.getElementById("contractForm"),
contractCategory: document.getElementById("contractCategory"),
contractType: document.getElementById("contractType"),
contractValue: document.getElementById("contractValue"),
contractModalClose: document.getElementById("contractModalClose"),
navContracts: document.getElementById("navContracts"),

  notice: document.getElementById("topNotice"),
  noticeText: document.getElementById("topNoticeText"),
  noticeClose: document.getElementById("topNoticeClose"),

  sumIncome: document.getElementById("sumIncome"),
  sumExpenses: document.getElementById("sumExpenses"),
  balance: document.getElementById("balance"),

  tbody: document.getElementById("txnTbody"),
  recordsCount: document.getElementById("recordsCount"),
  dataStatus: document.getElementById("dataStatus"),

  searchInput: document.getElementById("searchInput"),
  filterType: document.getElementById("filterType"),
  filterDate: document.getElementById("filterDate"),

  btnRefresh: document.getElementById("btnRefresh"),
  btnNewTxn: document.getElementById("btnNewTxn"),

  modal: document.getElementById("modalTxn"),
  modalClose: document.getElementById("modalClose"),
  modalCancel: document.getElementById("modalCancel"),

  tabExpense: document.getElementById("tabExpense"),
  tabInfo: document.getElementById("tabInfo"),
  expenseFormWrap: document.getElementById("expenseFormWrap"),
  infoWrap: document.getElementById("infoWrap"),

  expenseForm: document.getElementById("expenseForm"),
  expDate: document.getElementById("expDate"),
  expAmount: document.getElementById("expAmount"),
  expSource: document.getElementById("expSource"),
  expDesc: document.getElementById("expDesc"),
  btnClearLocal: document.getElementById("btnClearLocal"),
};
async function fetchCashExpenses() {

  // 1️⃣ جلب كل دفعات السلف الموجودة فعليًا
  const { data: payments, error: pErr } = await supabaseClient
    .from("advance_payments")
    .select("id");

  if (pErr) throw pErr;

  const validPaymentIds = new Set((payments || []).map(p => p.id));

  // 2️⃣ جلب مصروفات الصندوق
  const { data, error } = await supabaseClient
    .from("cash_expenses")
    .select("id, category, source, amount, expense_type, note, ref_id, created_at")
    .order("created_at", { ascending: false });

  if (error) throw error;
  if (!Array.isArray(data)) return [];

  // 3️⃣ فلترة: تجاهل دفعات السلف المحذوفة
  const filtered = data.filter(row => {
    if (row.expense_type !== "advance_payment") return true;
    if (!row.ref_id) return false;
    return validPaymentIds.has(row.ref_id);
  });

  // 4️⃣ تحويل للعرض
  return filtered.map(row => ({
    id: row.id,
    type: "expense",
    category: row.category || "مصروف",
    source: row.source || "-",
    description: `${row.expense_type || "—"} | ${row.note || ""}`,
    amount: safeNumber(row.amount),
    date: formatDate(normalizeDate(row.created_at)),
    created_at: row.created_at,
    meta: { ref_id: row.ref_id }
  }));
}

async function fetchCategories() {
  const { data, error } = await supabaseClient
    .from("content_codes")
    .select("library_name")
    .not("library_name", "is", null);

  if (error) throw error;

  return [...new Set(data.map(d => d.library_name))];
}



/* ===========================
   3) أدوات مساعدة
=========================== */

function applyContract(amount, contract) {
  if (!contract) return amount;

  if (contract.share_type === "percent") {
    return amount * (1 - contract.share_value / 100);
  }

  if (contract.share_type === "fixed") {
    return Math.max(0, amount - contract.share_value);
  }

  return amount;
}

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
  // تنسيق بسيط يدوي لتجنب اختلافات locale في بعض البيئات
  return x.toLocaleString("en-US") + " ل.س";
}

function safeNumber(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function todayISO() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function parsePayloadPrice(payload) {
  // payload قد يكون null أو object أو string JSON
  if (!payload) return 0;
  try {
    if (typeof payload === "string") {
      const o = JSON.parse(payload);
      return safeNumber(o?.price);
    }
    if (typeof payload === "object") {
      return safeNumber(payload?.price);
    }
    return 0;
  } catch {
    return 0;
  }
}

function normalizeDate(value) {
  // Supports timestamptz or ISO string
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function formatDate(d) {
  if (!d) return "-";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function withinLastDays(dateObj, days) {
  if (!dateObj) return false;
  const now = new Date();
  const ms = days * 24 * 60 * 60 * 1000;
  return (now - dateObj) <= ms;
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

/* ===========================
   4) نموذج البيانات
   - نجمع الإيرادات (Supabase) + المصروفات (Local)
   - ثم نعرضهم في جدول واحد
=========================== */
let cashBoxes = {
  advances: 0,
  unpaid: 0,
  paid: 0,
  total: 0
};

let state = {
  incomes: [],        // المقبوض
  unpaidIncomes: [],  // غير المقبوض
  expenses: [],
  merged: []
};

async function computeAdvancesBox() {
  const { data: advances } = await supabaseClient
    .from("advances")
    .select("amount");

  const { data: payments } = await supabaseClient
    .from("advance_payments")
    .select("amount");

  const totalAdvances = (advances || []).reduce((s, a) => s + safeNumber(a.amount), 0);
  const totalPayments = (payments || []).reduce((s, p) => s + safeNumber(p.amount), 0);

  return totalAdvances - totalPayments;
}


/* ===========================
   5) جلب الإيرادات من Supabase
   المطلوب:
   - جدول content_codes
   - شرط is_charged = true
   - السعر من payload.price
=========================== */
    async function fetchContracts() {
  const { data, error } = await supabaseClient
    .from("contracts")
    .select("library_name, share_type, share_value");

  if (error) throw error;
  return data || [];
}

async function fetchVirtualIncomes() {
  // 1) الأكواد المباعة
  const { data: codes, error: cErr } = await supabaseClient
    .from("content_codes")
    .select("id, description, payload, library_name, uses_remaining, created_at");


  if (cErr) throw cErr;

  // 2) الإيرادات المقبوضة فعليًا
  const { data: incomes, error: iErr } = await supabaseClient
    .from("cash_incomes")
    .select("id, code_id, amount, source, note, is_received, created_at");

  if (iErr) throw iErr;

  const receivedMap = new Map(
    (incomes || []).map(i => [i.code_id, i])
  );

  const result = [];

  for (const code of codes || []) {
    const price = parsePayloadPrice(code.payload);

// ❗ شرط الإيراد الحقيقي
// فقط الأكواد التي انتهت استخداماتها
if (price <= 0) continue;
if (code.uses_remaining !== 0) continue;

    const received = receivedMap.get(code.id);

    if (received) {
      // مقبوض
      result.push({
        id: received.id,
        code_id: code.id,
        type: "income",
        category: "إيراد مقبوض",
        source: received.source || code.library_name,
        description: received.note || code.description,
        amount: safeNumber(received.amount),
        created_at: received.created_at,
        is_received: true
      });
    } else {
      // غير مقبوض (افتراضي)
      result.push({
        id: code.id,
        code_id: code.id,
        type: "unpaid",
        category: "إيراد غير مقبوض",
        source: code.library_name,
        description: code.description || "",
        amount: safeNumber(price),
        created_at: code.created_at,
        is_received: false
      });
    }
  }

  return result;
}






/* ===========================
   6) دمج/تلخيص/عرض
=========================== */

function mergeTransactions(incomes, expenses) {
  const expTx = expenses.map(e => ({
    id: e.id,
    type: "expense",
    category: e.category || "مصاريف أخرى",
    source: e.source || "-",
    description: e.description || "",
    amount: safeNumber(e.amount),
    date: e.date || "-",
    created_at: e.created_at || null,
    meta: {}
  }));

  const merged = [...(incomes || []), ...expTx];

  // ترتيب حسب created_at أو date
  merged.sort((a, b) => {
    const da = new Date(a.created_at || a.date || 0).getTime();
    const db = new Date(b.created_at || b.date || 0).getTime();
    return db - da;
  });

  return merged;
}

function computeTotals(incomes, expenses) {
  const totalIncome = (incomes || []).reduce((s, x) => s + safeNumber(x.amount), 0);
  const totalExpense = (expenses || []).reduce((s, x) => s + safeNumber(x.amount), 0);
  return {
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense
  };
}

function passesFilters(txn) {
  const q = (el.searchInput.value || "").trim().toLowerCase();
  const t = el.filterType.value;
  const d = el.filterDate.value;

  if (t !== "all" && txn.type !== t) return false;

  if (d !== "all") {
    const days = Number(d);
    const dt = normalizeDate(txn.created_at) || normalizeDate(txn.date);
    if (!withinLastDays(dt, days)) return false;
  }

  if (q) {
    const hay = [
      txn.type,
      txn.category,
      txn.source,
      txn.description,
      txn.amount
    ].join(" ").toLowerCase();
    if (!hay.includes(q)) return false;
  }

  return true;
}
function getFilteredTransactions() {
  return state.merged.filter(passesFilters);
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function renderSummary() {
  // ✅ الحركات بعد الفلترة
  const filtered = getFilteredTransactions();

  // ====== تقسيم حسب النوع ======
  const paidIncomes = filtered.filter(t => t.type === "income");
  const unpaidIncomes = filtered.filter(t => t.type === "unpaid");
  const expenses = filtered.filter(t => t.type === "expense");

  // ====== الحسابات ======
  const paidTotal = paidIncomes.reduce(
    (s, x) => s + safeNumber(x.amount),
    0
  );

  const unpaidTotal = unpaidIncomes.reduce(
    (s, x) => s + safeNumber(x.amount),
    0
  );

  const expenseTotal = expenses.reduce(
    (s, x) => s + safeNumber(x.amount),
    0
  );

  // ⚠️ السلف لا تتأثر بالفلترة الزمنية
  const advanceTx = state.advanceTx || [];

const advancesTotal = advanceTx
  .filter(tx => passesFilters(tx))
  .reduce((sum, tx) => {
    if (tx.type === "advance") return sum + tx.amount;
    if (tx.type === "advance_payment") return sum - tx.amount;
    return sum;
  }, 0);


  // الصندوق العام = المقبوض + غير المقبوض + السلف
  const boxTotal =
    paidTotal +
    unpaidTotal +
    advancesTotal;

  // الرصيد الحالي
  const balance =
    boxTotal -
    expenseTotal;

  // ====== تحديث الكروت ======
  setText("sumExpenses", fmtCurrency(expenseTotal));
  setText("balance", fmtCurrency(balance));

  setText("boxPaid", fmtCurrency(paidTotal));
  setText("boxUnpaid", fmtCurrency(unpaidTotal));
  setText("boxAdvances", fmtCurrency(advancesTotal));
  setText("boxTotal", fmtCurrency(boxTotal));

  const balanceEl = document.getElementById("balance");
  if (balanceEl) {
    balanceEl.classList.remove("card__value--income", "card__value--expense");
    if (balance > 0) balanceEl.classList.add("card__value--income");
    if (balance < 0) balanceEl.classList.add("card__value--expense");
  }
}





function rowBadge(type) {
  if (type === "income") {
    return `<span class="badge badge--income">قبض</span>`;
  }
  return `<span class="badge badge--expense">دفع</span>`;
}

function renderTable() {
  const filtered = state.merged.filter(passesFilters);

  el.recordsCount.textContent = `${filtered.length} حركة`;
  el.tbody.innerHTML = "";

  if (filtered.length === 0) {
    el.tbody.innerHTML = `
      <tr>
        <td colspan="7" class="muted" style="padding:18px 14px;">
          لا توجد نتائج مطابقة.
        </td>
      </tr>
    `;
    return;
  }

  const rowsHtml = filtered.map(txn => {
    const isIncome = txn.type === "income";
    const isUnpaid = txn.type === "unpaid";

    const amountClass = isIncome
      ? "amount amount--income"
      : "amount amount--expense";

    const sign = isIncome ? "+" : "-";
    const amountText = `${sign}${safeNumber(txn.amount).toLocaleString("en-US")}`;

    const dateObj = normalizeDate(txn.created_at) || normalizeDate(txn.date);
    const dateStr = dateObj ? formatDate(dateObj) : (txn.date || "-");

    const actionBtn = isUnpaid
      ? `<button class="btn btn--primary btn--xs" onclick="chargeIncome('${txn.id}')">قبض</button>`
      : "";

    return `
      <tr>
        <td>${escapeHtml(dateStr)}</td>
        <td>${rowBadge(txn.type)}</td>
        <td>${escapeHtml(txn.category || "-")}</td>
        <td>${escapeHtml(txn.source || "-")}</td>
        <td>${escapeHtml(txn.description || "")}</td>
        <td>${actionBtn}</td>
        <td class="${amountClass}">${escapeHtml(amountText)} ل.س</td>
      </tr>
    `;
  }).join("");

  // ✅ هنا المكان الصحيح فقط
  el.tbody.innerHTML = rowsHtml;
  renderSummary();

}


/* ===========================
   7) المودال (إضافة مصروف)
=========================== */

function openModal() {
  el.modal.classList.remove("hidden");
}
function closeModal() {
  el.modal.classList.add("hidden");
}

function setTab(tabName) {
  const isExpense = tabName === "expense";
  el.tabExpense.classList.toggle("tab--active", isExpense);
  el.tabInfo.classList.toggle("tab--active", !isExpense);

  el.expenseFormWrap.classList.toggle("hidden", !isExpense);
  el.infoWrap.classList.toggle("hidden", isExpense);
}

/* ===========================
   8) تحميل البيانات
=========================== */

async function reloadAll() {
  hideNotice();
  el.dataStatus.textContent = "جاري تحميل البيانات...";

  // 1) المصروفات
  let cashExpenses = [];
  try {
    cashExpenses = await fetchCashExpenses();
  } catch (e) {
    showNotice("تعذر تحميل مصروفات الصندوق");
  }

  // 2) الإيرادات من الصندوق فقط
  let paidIncomes = [];
  let unpaidIncomes = [];
  // تحميل حركات السلف
try {
  state.advanceTx = await fetchAdvancesAsTransactions();
} catch {
  state.advanceTx = [];
}

  try {
    const incomes = await fetchVirtualIncomes();
    paidIncomes   = incomes.filter(i => i.is_received === true);
    unpaidIncomes = incomes.filter(i => i.is_received === false);
  } catch (e) {
    showNotice("خطأ في تحميل إيرادات الصندوق");
  }

  // 3) الحالة
  state.incomes = paidIncomes;
  state.unpaidIncomes = unpaidIncomes;
  state.expenses = cashExpenses;
  // ===============================
// 🧮 حساب الصناديق
// ===============================

cashBoxes.paid = state.incomes.reduce(
  (sum, x) => sum + safeNumber(x.amount),
  0
);

cashBoxes.unpaid = state.unpaidIncomes.reduce(
  (sum, x) => sum + safeNumber(x.amount),
  0
);

cashBoxes.advances = await computeAdvancesBox();

// الصندوق العام = المقبوض + غير المقبوض + السلف
cashBoxes.total =
  cashBoxes.paid +
  cashBoxes.unpaid +
  cashBoxes.advances;



  // 4) الدمج (✔️ المقبوض + غير المقبوض + المصروفات)
  state.merged = mergeTransactions(
    [...paidIncomes, ...unpaidIncomes],
    cashExpenses
  );

  // 5) العرض
  renderSummary();
  renderTable();

  el.dataStatus.textContent =
    `مقبوض: ${paidIncomes.length} | غير مقبوض: ${unpaidIncomes.length} | مصروفات: ${cashExpenses.length}`;
}




/* ===========================
   9) أحداث UI
=========================== */
async function loadContracts() {
  const { data, error } = await supabaseClient
    .from("contracts")
    .select("library_name, share_type, share_value")
    .order("library_name");

  if (error) {
    showNotice("فشل تحميل العقود");
    return;
  }

  el.contractsTbody.innerHTML = data.map(c => `
    <tr>
      <td>${c.library_name}</td>
      <td>${c.share_type === "percent" ? "نسبة مئوية" : "مبلغ ثابت"}</td>
      <td>${c.share_value}</td>
    </tr>
  `).join("");
}

function wireEvents() {
  const btnChargeAll = document.getElementById("btnChargeAll");
if (btnChargeAll) {
  btnChargeAll.addEventListener("click", chargeAllIncomes);
}

  if (el.btnAddContract) {
    el.btnAddContract.addEventListener("click", openContractModal);
  }

  if (el.contractModalClose) {
    el.contractModalClose.addEventListener("click", closeContractModal);
  }

  if (el.modalContract) {
    el.modalContract.addEventListener("click", (e) => {
      if (e.target.dataset?.close === "true") {
        closeContractModal();
      }
    });
  }

  if (el.navContracts) {
    el.navContracts.addEventListener("click", async (e) => {
      e.preventDefault();
      showContractsView();
      await loadContracts();
    });
  }

  if (el.noticeClose) {
    el.noticeClose.addEventListener("click", hideNotice);
  }

  if (el.btnRefresh) {
    el.btnRefresh.addEventListener("click", reloadAll);
  }

  if (el.btnNewTxn) {
    el.btnNewTxn.addEventListener("click", () => {
      setTab("expense");
      openModal();
    });
  }

  if (el.modalClose) {
    el.modalClose.addEventListener("click", closeModal);
  }

  if (el.modalCancel) {
    el.modalCancel.addEventListener("click", closeModal);
  }

  if (el.modal) {
    el.modal.addEventListener("click", (e) => {
      if (e.target.dataset?.close === "true") closeModal();
    });
  }

  if (el.tabExpense) {
    el.tabExpense.addEventListener("click", () => setTab("expense"));
  }

  if (el.tabInfo) {
    el.tabInfo.addEventListener("click", () => setTab("info"));
  }

  if (el.searchInput) {
    el.searchInput.addEventListener("input", renderTable);
  }

  if (el.filterType) {
    el.filterType.addEventListener("change", renderTable);
  }

  if (el.filterDate) {
    el.filterDate.addEventListener("change", renderTable);
  }

  if (el.expenseForm) {
    el.expenseForm.addEventListener("submit", async (e) => {
      e.preventDefault();

      const date = el.expDate.value || todayISO();
      const amount = safeNumber(el.expAmount.value);
      const expenseType = new FormData(el.expenseForm).get("expense_type");
      const category = expenseType || "مصاريف أخرى";
      const source = (el.expSource.value || "").trim() || "-";
      const description = (el.expDesc.value || "").trim();

      if (amount <= 0) {
        showNotice("الرجاء إدخال مبلغ صحيح للمصروف.");
        return;
      }

      const { error } = await supabaseClient
        .from("cash_expenses")
        .insert({
          category,
          source,
          amount,
          expense_type: expenseType,
          note: description,
          created_at: new Date(date).toISOString()
        });

      if (error) {
        showNotice("فشل حفظ المصروف في السحابة.");
        return;
      }

      await reloadAll();
      el.expAmount.value = "";
      el.expSource.value = "";
      el.expDesc.value = "";
      el.expDate.value = todayISO();
      closeModal();
    });

    el.expDate.value = todayISO();
  }
}


function validateSupabaseConfig() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || SUPABASE_URL.includes("PASTE_") || SUPABASE_ANON_KEY.includes("PASTE_")) {
    showNotice("لم يتم ضبط بيانات Supabase بعد. عدّل SUPABASE_URL و SUPABASE_ANON_KEY في app.js.");
  }
}
async function fetchAdvancesAsTransactions() {
  const { data: advances, error: aErr } = await supabaseClient
    .from("advances")
    .select("id, amount, created_at");

  if (aErr) throw aErr;

  const { data: payments, error: pErr } = await supabaseClient
    .from("advance_payments")
    .select("id, amount, created_at");

  if (pErr) throw pErr;

  const tx = [];

  // السلف (تعطي رصيد للصندوق)
  for (const a of advances || []) {
    tx.push({
      id: `adv-${a.id}`,
      type: "advance",
      amount: safeNumber(a.amount),
      created_at: a.created_at
    });
  }

  // دفعات السلف (تخصم من الصندوق)
  for (const p of payments || []) {
    tx.push({
      id: `pay-${p.id}`,
      type: "advance_payment",
      amount: safeNumber(p.amount),
      created_at: p.created_at
    });
  }

  return tx;
}

/* ===========================
   10) تشغيل
=========================== */
function showContractsView() {

  document.querySelectorAll(".panel").forEach(p => {
    p.classList.add("hidden");
  });

  if (el.contractsView) {
    el.contractsView.classList.remove("hidden");
  }

  const title = document.getElementById("pageTitle");
  const sub = document.getElementById("pageSubtitle");

  if (title) title.textContent = "العقود";
  if (sub) sub.textContent = "إدارة نسب ومبالغ العقود";

  document.querySelectorAll(".navItem").forEach(n => {
    n.classList.remove("navItem--active");
  });

  if (el.navContracts) {
    el.navContracts.classList.add("navItem--active");
  }
}

function openContractModal() {
  if (!el.modalContract) return;

  el.modalContract.classList.remove("hidden");
  el.modalContract.style.display = "flex";
}



function closeContractModal() {
  if (!el.modalContract) return;

  el.modalContract.classList.add("hidden");
  el.modalContract.style.display = "none";
}

async function chargeIncome(codeId) {
  if (!confirm("تأكيد قبض الإيراد؟")) return;

  const income = state.unpaidIncomes.find(i => i.code_id === codeId);
  if (!income) return;

  const { error } = await supabaseClient
    .from("cash_incomes")
    .insert({
      code_id: codeId,
      amount: income.amount,
      source: income.source,
      note: "قبض يدوي",
      is_received: true,
      received_at: new Date().toISOString()
    });

  if (error) {
    showNotice("فشل قبض الإيراد");
    console.error(error);
    return;
  }

  await reloadAll();
}



async function chargeAllIncomes() {
  if (state.unpaidIncomes.length === 0) {
    showNotice("لا يوجد إيرادات غير مقبوضة");
    return;
  }

  if (!confirm(`قبض ${state.unpaidIncomes.length} إيراد؟`)) return;

  const rows = state.unpaidIncomes.map(i => ({
    code_id: i.code_id,
    amount: i.amount,
    source: i.source,
    note: "قبض جماعي",
    is_received: true,
    received_at: new Date().toISOString()
  }));

  const { error } = await supabaseClient
    .from("cash_incomes")
    .insert(rows);

  if (error) {
    showNotice("فشل قبض الكل");
    return;
  }

  await reloadAll();
  showNotice("تم قبض جميع الإيرادات");
}



document.addEventListener("DOMContentLoaded", () => {
  wireEvents();
  validateSupabaseConfig();
  reloadAll();
});

