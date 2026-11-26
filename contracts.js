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
const tbody = document.getElementById("tbody");
const sumTotalEl = document.getElementById("sumTotal");
const sumPartnersEl = document.getElementById("sumPartners");
const sumNetEl = document.getElementById("sumNet");

/*********************************
 * Helpers
 /********************************* 
* Helpers 
*********************************/
function getPrice(payload) {
    if (!payload) return 0;
    if (typeof payload === "object") return Number(payload.price || 0);
    try {
        return Number(JSON.parse(payload).price || 0);
    } catch {
        return 0;
    }
}

// دالة لحساب صافي الربح
const getNetIncome = (total, partner) => total - partner;

// دالة لتحديث localStorage
const setLocalStorage = (key, value) => localStorage.setItem(key, value);

// دالة لتحديث الكروت في الواجهة
const updateCard = (el, value) => el.textContent = value.toLocaleString();

/********************************* 
* Load Data 
*********************************/
async function loadData() {
    // 1️⃣ جلب الأكواد
    const codes = await sb
        .from("content_codes")
        .select("library_name, payload")
        .eq("is_charged", true)
        .then(res => res.data || []);

    // 2️⃣ جلب العقود
    const contracts = await sb
        .from("contracts")
        .select("library_name, share_type, share_value")
        .then(res => res.data || []);

    // 3️⃣ تجميع الإيرادات لكل مكتبة
    const totals = codes.reduce((acc, c) => {
        const price = getPrice(c.payload);
        acc[c.library_name] = (acc[c.library_name] || 0) + price;
        return acc;
    }, {});

    // تنظيف الجدول
    tbody.innerHTML = "";
    let sumTotal = 0;
    let sumPartners = 0;
    let sumNet = 0;

    // 4️⃣ تكرار الصفوف لكل مكتبة وحساب الإيرادات
    Object.keys(totals).forEach(lib => {
        const total = totals[lib];
        sumTotal += total;

        // العثور على العقد الخاص بالمكتبة
        const contract = contracts.find(c => c.library_name === lib);
        const shareType = contract?.share_type || "percent";
        const shareValue = Number(contract?.share_value || 0);

        // حساب قيمة الشريك والصافي
        const partner = shareType === "percent" ? total * (shareValue / 100) : Math.min(shareValue, total);
        const net = getNetIncome(total, partner);

        sumPartners += partner;
        sumNet += net;

        // إنشاء صف جديد في الجدول
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${lib}</td>
            <td>${total.toLocaleString()}</td>
            <td>
                <select class="select">
                    <option value="percent" ${shareType === "percent" ? "selected" : ""}>٪ نسبة</option>
                    <option value="fixed" ${shareType === "fixed" ? "selected" : ""}>مبلغ ثابت</option>
                </select>
            </td>
            <td>
                <input class="input" type="number" min="0" value="${shareValue}">
            </td>
            <td class="amount amount--expense">${partner.toLocaleString()}</td>
            <td class="amount amount--income">${net.toLocaleString()}</td>
        `;
        
        // إضافة أحداث لتغيير العقد
        const select = tr.querySelector("select");
        const input = tr.querySelector("input");

        // دالة لحفظ التغييرات على العقد
        select.onchange = input.onchange = async () => {
            await sb.from("contracts").upsert({
                library_name: lib,
                share_type: select.value,
                share_value: Number(input.value || 0)
            });
            loadData();
        };

        // إضافة الصف إلى الجدول
        tbody.appendChild(tr);
    });

    // 5️⃣ تحديث الكروت مع الإجماليات
    updateCard(sumTotalEl, sumTotal);
    updateCard(sumPartnersEl, sumPartners);
    updateCard(sumNetEl, sumNet);

    // تخزين صافي الربح في localStorage
    setLocalStorage("NET_INCOME", sumNet);
}

/********************************* 
* Start 
*********************************/
document.addEventListener("DOMContentLoaded", loadData);



/*********************************
 * Start
 *********************************/
document.addEventListener("DOMContentLoaded", loadData);
