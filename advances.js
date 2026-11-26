/*********************************
 * Supabase
 *********************************/
const sb = window.supabase.createClient(
  "https://nfqlfgiujcsccktqcpuh.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5mcWxmZ2l1amNzY2NrdHFjcHVoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjAyOTQ0NDcsImV4cCI6MjA3NTg3MDQ0N30.IqrKyzEIqHCupk51wCRPcce_X4sQMo4tyBvyu0_pgzw"
);

/*********************************
 * Elements
 *********************************/
const el = {
  btnAddAdvance: document.getElementById("btnAddAdvance"),
  advanceModal: document.getElementById("advanceModal"),
  closeAdvanceModal: document.getElementById("closeAdvanceModal"),
  advanceForm: document.getElementById("advanceForm"),

  advPerson: document.getElementById("advPerson"),
  advDate: document.getElementById("advDate"),
  advAmount: document.getElementById("advAmount"),
  advNote: document.getElementById("advNote"),

  tbody: document.getElementById("advancesTbody"),
  sumAdvances: document.getElementById("sumAdvances"),
  sumPaid: document.getElementById("sumPaid"),
  sumRemaining: document.getElementById("sumRemaining"),

  detailsPanel: document.getElementById("detailsPanel"),
  detailsTitle: document.getElementById("detailsTitle"),
  detailsInfo: document.getElementById("detailsInfo"),
  paymentsTbody: document.getElementById("paymentsTbody"),

  btnAddPayment: document.getElementById("btnAddPayment"),
  paymentModal: document.getElementById("paymentModal"),
  closePaymentModal: document.getElementById("closePaymentModal"),
  paymentForm: document.getElementById("paymentForm"),
  payDate: document.getElementById("payDate"),
  payAmount: document.getElementById("payAmount"),
  payNote: document.getElementById("payNote"),

  closeDetails: document.getElementById("closeDetails")
};

let currentAdvance = null;

/*********************************
 * Load all data
 *********************************/
async function loadAll() {
  const { data: advances = [] } = await sb.from("advances").select("*");
  const { data: payments = [] } = await sb.from("advance_payments").select("*");

  let totalAdv = 0;
  let totalPaid = 0;

  el.tbody.innerHTML = "";

  advances.forEach(a => {
    const related = payments.filter(p => p.advance_id === a.id);
    const paid = related.reduce((s, p) => s + Number(p.amount), 0);
    const remaining = Number(a.amount) - paid;

    totalAdv += Number(a.amount);
    totalPaid += paid;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${a.person_name}</td>
      <td>${a.amount.toLocaleString()}</td>
      <td>${paid.toLocaleString()}</td>
      <td>${remaining.toLocaleString()}</td>
      <td><button class="btn btn--ghost">تفاصيل</button></td>
    `;

    tr.querySelector("button").onclick = () =>
      openDetails(a, related);

    el.tbody.appendChild(tr);
  });

  el.sumAdvances.textContent = totalAdv.toLocaleString();
  el.sumPaid.textContent = totalPaid.toLocaleString();
  el.sumRemaining.textContent = (totalAdv - totalPaid).toLocaleString();
}

/*********************************
 * Details
 *********************************/
function openDetails(advance, payments) {
  currentAdvance = advance;
  el.detailsPanel.classList.remove("hidden");

  const paid = payments.reduce((s, p) => s + Number(p.amount), 0);
  const remaining = advance.amount - paid;

  el.detailsTitle.textContent = `سلفة ${advance.person_name}`;
  el.detailsInfo.textContent =
    `السلفة: ${advance.amount} | المدفوع: ${paid} | المتبقي: ${remaining}`;

  el.paymentsTbody.innerHTML = related.map(p => `
  <tr>
    <td>${p.payment_date}</td>
    <td>${p.amount}</td>
    <td>${p.note || "-"}</td>
    <td>
      <button class="btn btn--ghost" onclick="deletePayment('${p.id}')">
        🗑️
      </button>
    </td>
  </tr>
`).join("");

}

/*********************************
 * Add Advance
 *********************************/
el.btnAddAdvance.onclick = () => {
  el.advDate.valueAsDate = new Date();
  el.advanceModal.classList.remove("hidden");
};

el.closeAdvanceModal.onclick = () =>
  el.advanceModal.classList.add("hidden");

el.advanceForm.onsubmit = async e => {
  e.preventDefault();

  const { error } = await sb.from("advances").insert({
    person_name: el.advPerson.value,
    advance_date: el.advDate.value,
    amount: Number(el.advAmount.value),
    note: el.advNote.value
  });

  if (error) {
    alert("فشل حفظ السلفة");
    console.error(error);
    return;
  }

  el.advanceModal.classList.add("hidden");
  el.advanceForm.reset();
  loadAll();
};

/*********************************
 * Add Payment
 *********************************/
el.btnAddPayment.onclick = () => {
  el.payDate.valueAsDate = new Date();
  el.paymentModal.classList.remove("hidden");
};

el.closePaymentModal.onclick = () =>
  el.paymentModal.classList.add("hidden");

el.paymentForm.onsubmit = async e => {
  e.preventDefault();

  const amount = Number(el.payAmount.value);

  // 1) advance payment
 // 1️⃣ أضف الدفعة
const { data: payment, error: payErr } = await sb
  .from("advance_payments")
  .insert({
    advance_id: currentAdvance.id,
    payment_date: el.payDate.value,
    amount,
    note: el.payNote.value
  })
  .select()
  .single();

if (payErr) {
  alert("خطأ بحفظ الدفعة");
  return;
}

// 2️⃣ أضفها كمصروف مربوط بالدفعة
await sb.from("cash_expenses").insert({
  category: "سلفة",
  source: currentAdvance.person_name,
  amount: amount,
  expense_type: "advance_payment",
  note: "دفعة سلفة",
  ref_id: payment.id, // 🔥 الربط المهم
  created_at: new Date(el.payDate.value).toISOString()
});


  el.paymentModal.classList.add("hidden");
  el.paymentForm.reset();
  loadAll();
};
async function deletePayment(paymentId) {
  const ok = confirm("متأكد من حذف الدفعة؟");
  if (!ok) return;

  const { error } = await supabaseClient
    .from("advance_payments")
    .delete()
    .eq("id", paymentId);

  if (error) {
    alert("فشل حذف الدفعة");
    console.error(error);
    return;
  }

  loadAll();     // تحديث السلف
  reloadAll();   // تحديث الصندوق
}



/*********************************
 * Close details
 *********************************/
el.closeDetails.onclick = () =>
  el.detailsPanel.classList.add("hidden");

/*********************************
 * Start
 *********************************/
loadAll();
