import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getDatabase, ref, get, update, onValue } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";

import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

// --- Firebase Configuration ---
const firebaseConfig = {
    apiKey: "AIzaSyCzuhfm2ZBifnYafFaUxMb_xCaW33KHBsg",
    authDomain: "smte18-19.firebaseapp.com",
    databaseURL: "https://smte18-19-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "smte18-19",
    storageBucket: "smte18-19.firebasestorage.app",
    messagingSenderId: "114273858896",
    appId: "1:114273858896:web:4b5db82daf24d1fd7da855"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app); // 2. สร้างตัวแปร auth

// 3. ฟังก์ชันเช็คการล็อกอิน
onAuthStateChanged(auth, (user) => {
    if (user && sessionStorage.getItem('isAdmin') === 'true') {
        // ล็อกอินแล้ว ให้แสดงหน้าเว็บ
        document.body.style.display = "block";
        loadAdminData(); // เรียกใช้งานฟังก์ชันเดิมของคุณ
    } else {
        // ไม่ได้ล็อกอิน ให้ดีดไปหน้า login
        window.location.href = 'login.html';
    }
});

// 4. เพิ่มฟังก์ชัน Logout
document.getElementById('btn-logout').addEventListener('click', () => {
    signOut(auth).then(() => {
        sessionStorage.clear();
        window.location.href = 'login.html';
    });
});

let seniorsDataGlobal = {};
let juniorsDataGlobal = {};

// ฟังก์ชันสำหรับดึงชื่อฉายาพี่รหัสหลายคนมาแสดง
function getSeniorDisplayNames(seniorIdField) {
    if (!seniorIdField) return "-";

    const ids = seniorIdField.toString().split(',').map(id => id.trim());
    const names = ids.map(id => {
        const s = seniorsDataGlobal[id];
        // ถ้ามีข้อมูลพี่รหัส และมีชื่อฉายา ให้โชว์ฉายา
        // ถ้าไม่มีชื่อฉายา ให้โชว์ข้อความเตือน (ห้ามโชว์ ID)
        if (s && s.alias && s.alias.trim() !== "") {
            return s.alias;
        } else {
            return "⚠️ พี่รหัสยังไม่ตั้งชื่อฉายา";
        }
    });

    return names.join(" & ");
}

function loadAdminData() {
    console.log("Admin System: Loading Data...");

    onValue(ref(db, 'students'), (studentSnapshot) => {
        seniorsDataGlobal = studentSnapshot.val() || {};
        const seniorCount = Object.keys(seniorsDataGlobal).length;
        if (document.getElementById('count-seniors')) {
            document.getElementById('count-seniors').innerText = `${seniorCount} รายการ`;
        }

        onValue(ref(db, 'juniors'), (juniorSnapshot) => {
            juniorsDataGlobal = juniorSnapshot.val() || {};
            const juniorCount = Object.keys(juniorsDataGlobal).length;
            if (document.getElementById('count-juniors')) {
                document.getElementById('count-juniors').innerText = `${juniorCount} รายการ`;
            }

            // สร้าง Set ของพี่รหัสที่ถูกจับคู่แล้ว (รองรับ ID ซ้อน)
            const pairedSeniorIds = new Set();
            for (let id in juniorsDataGlobal) {
                const sIdStr = juniorsDataGlobal[id].senior_id || "";
                sIdStr.toString().split(',').forEach(s => {
                    if (s.trim()) pairedSeniorIds.add(s.trim());
                });
            }

            // --- Dropdown พี่รหัส ---
            // --- 1. จัดการข้อมูลพี่รหัส (Seniors) - เรียงตามตัวอักษร (Alias) ---
            const seniorSelect = document.getElementById('senior-select');
            seniorSelect.innerHTML = '<option value="">-- เลือกชื่อพี่รหัส --</option>';

            // แปลงเป็น Array และเรียงตามตัวอักษรของ alias
            const sortedSeniors = Object.entries(seniorsDataGlobal).sort((a, b) => {
                const aliasA = a[1].alias || "";
                const aliasB = b[1].alias || "";
                return aliasA.localeCompare(aliasB, 'th'); // ใช้ localeCompare เพื่อเรียงภาษาไทยให้ถูกต้อง
            });

            sortedSeniors.forEach(([sId, sData]) => {
                const isPaired = pairedSeniorIds.has(sId);
                let displayAlias = sData.alias || `(ยังไม่เพิ่มชื่อ)`;
                let option = document.createElement('option');
                option.value = sId;
                option.textContent = `${isPaired ? "✅" : "⚪"} ${displayAlias}`;
                if (isPaired) option.style.color = "#10b981";
                seniorSelect.appendChild(option);
            });

            // --- 2. จัดการข้อมูลน้องรหัส (Juniors) - เรียงตามเลขที่ (no) ---
            const juniorSelect = document.getElementById('junior-select');
            const tableBody = document.getElementById('match-list-body');
            juniorSelect.innerHTML = '<option value="">-- เลือกชื่อน้องรหัส --</option>';
            tableBody.innerHTML = '';

            // แปลงเป็น Array และเรียงตามฟิลด์ no
            const sortedJuniors = Object.entries(juniorsDataGlobal).sort((a, b) => {
                return (parseInt(a[1].no) || 0) - (parseInt(b[1].no) || 0);
            });

            sortedJuniors.forEach(([jId, jData]) => {
                const juniorName = jData.name || "ไม่ระบุชื่อ";
                const juniorNo = jData.no || "-";
                const linkedSeniorId = jData.senior_id || "";

                // Dropdown น้อง (แสดงเลขที่นำหน้าเพื่อให้ดูง่าย)
                let option = document.createElement('option');
                option.value = jId;
                option.textContent = `${linkedSeniorId ? "✅" : "⚪"} เลขที่ ${juniorNo}: ${juniorName}`;
                if (linkedSeniorId) option.style.color = "#10b981";
                juniorSelect.appendChild(option);

                // ตารางแสดงผล
                let seniorDisplay = getSeniorDisplayNames(linkedSeniorId);
                let row = `
        <tr style="border-bottom: 1px solid #f5f5f5;">
            <td style="padding: 12px; font-weight: 500;">
                <span style="color: #6366f1;">เลขที่ ${juniorNo}</span> - ${juniorName}
            </td>
            <td style="padding: 12px;">
                <span class="status-pill ${linkedSeniorId ? 'status-complete' : 'status-incomplete'}" 
                      style="padding: 5px 10px; border-radius: 20px; font-size: 0.8rem;">
                    ${seniorDisplay}
                </span>
            </td>
            <td style="padding: 12px; text-align: center;">
                <button class="btn-del" onclick="removeMatch('${jId}')" style="cursor:pointer; color:#ef4444; border:none; background:none;">
                    <i class="fas fa-unlink"></i> ล้างคู่
                </button>
            </td>
        </tr>`;
                tableBody.insertAdjacentHTML('beforeend', row);
            });
        });
    });
}

loadAdminData();

// --- ฟังก์ชันบันทึกการจับคู่ (ปรับปรุงให้รองรับพี่รหัส 2 คน) ---
document.getElementById('btn-match').addEventListener('click', async () => {
    const juniorId = document.getElementById('junior-select').value;
    const seniorId = document.getElementById('senior-select').value;

    if (!juniorId || !seniorId) {
        Swal.fire({ icon: 'warning', title: 'ข้อมูลไม่ครบ', text: 'กรุณาเลือกทั้งน้องและพี่รหัส' });
        return;
    }

    try {
        const juniorRef = ref(db, `juniors/${juniorId}`);
        const snapshot = await get(juniorRef);
        const currentData = snapshot.val() || {};
        const oldSeniors = currentData.senior_id ? currentData.senior_id.toString() : "";

        let newSeniorValue = seniorId;

        // ถ้าน้องมีพี่รหัสอยู่แล้ว
        if (oldSeniors !== "") {
            // ถ้าเลือกพี่คนเดิมซ้ำ ไม่ต้องทำอะไร
            if (oldSeniors.split(',').map(s => s.trim()).includes(seniorId)) {
                Swal.fire('ข้อมูลซ้ำ', 'น้องคนนี้คู่กับพี่คนนี้อยู่แล้ว', 'info');
                return;
            }

            const result = await Swal.fire({
                title: 'น้องคนนี้มีพี่รหัสแล้ว',
                text: `ปัจจุบันคู่กับ [ ${getSeniorDisplayNames(oldSeniors)} ] คุณต้องการทำอย่างไร?`,
                icon: 'question',
                showCancelButton: true,
                showDenyButton: true,
                confirmButtonText: 'เพิ่มเป็นพี่รหัสคนที่ 2',
                denyButtonText: 'เปลี่ยนคนใหม่ (ทับของเดิม)',
                cancelButtonText: 'ยกเลิก',
                confirmButtonColor: '#10b981',
                denyButtonColor: '#3b82f6'
            });

            if (result.isConfirmed) {
                newSeniorValue = `${oldSeniors}, ${seniorId}`; // เพิ่มต่อท้าย
            } else if (result.isDenied) {
                newSeniorValue = seniorId; // ทับของเดิม
            } else {
                return; // ยกเลิก
            }
        }

        await update(juniorRef, { senior_id: newSeniorValue });
        Swal.fire({ icon: 'success', title: 'จับคู่สำเร็จ!', timer: 1500, showConfirmButton: false });
    } catch (error) {
        Swal.fire('Error', error.message, 'error');
    }
});

// --- ฟังก์ชันล้างการจับคู่ ---
window.removeMatch = async (jId) => {
    const result = await Swal.fire({
        title: 'ยืนยันการล้างคู่?',
        text: `น้องรหัส ID: ${jId} จะกลับไปเป็นสถานะว่าง`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'ใช่, ล้างข้อมูล'
    });

    if (result.isConfirmed) {
        try {
            await update(ref(db, `juniors/${jId}`), { senior_id: "" });
            Swal.fire('ล้างข้อมูลแล้ว', '', 'success');
        } catch (error) {
            Swal.fire('Error', error.message, 'error');
        }
    }
};

// ==========================================
// 1. ตัวแปร Global สำหรับสถานะของ Modal
// ==========================================
window.isJuniorModalOpen = false;
window.juniorsDataGlobal = {}; // เก็บข้อมูลน้องรหัสล่าสุด

// ==========================================
// 2. ฟังก์ชัน Render เนื้อหา (สร้าง HTML ตาราง 2 ฝั่ง)
// ==========================================
window.renderJuniorModalContent = function () {
    if (!window.juniorsDataGlobal || Object.keys(window.juniorsDataGlobal).length === 0) {
        return '<p style="text-align:center; padding:20px;">ยังไม่มีข้อมูลน้องรหัสในระบบ...</p>';
    }

    // เรียงลำดับตามเลขที่น้อง
    const sortedJuniors = Object.entries(window.juniorsDataGlobal).sort((a, b) => {
        return (parseInt(a[1].no) || 0) - (parseInt(b[1].no) || 0);
    });

    // Helper สร้างตารางย่อย
    const createTableHtml = (dataSubset) => {
        let rows = dataSubset.map(([id, j]) => {
            const seniorDisplay = typeof getSeniorDisplayNames === 'function'
                ? getSeniorDisplayNames(j.senior_id)
                : (j.senior_id || "ยังไม่มีคู่");

            // --- ส่วนที่แก้ไข: ดึงข้อมูล FB หรือ IG อย่างใดอย่างหนึ่ง ---
            let contactDisplay = "";
            if (j.instagram && j.instagram.trim() !== "") {
                contactDisplay = `<div style="color: #E1306C;"><i class="fab fa-instagram"></i> IG: ${j.instagram}</div>`;
            } else if (j.facebook && j.facebook.trim() !== "") {
                contactDisplay = `<div style="color: #1877F2;"><i class="fab fa-facebook"></i> FB: ${j.facebook}</div>`;
            } else {
                contactDisplay = `<span style="color: #94a3b8; font-size: 0.85rem;">-</span>`;
            }

            return `
            <tr style="border-bottom: 1px solid #eee; font-size: 1rem;">
                <td style="padding: 10px 5px; text-align: center; width: 50px; background: #f9fafb; font-weight: bold; border-right: 1px solid #eee;">${j.no || '-'}</td>
                <td style="padding: 10px 15px;">
                    <div style="font-weight: 600; color: #1f2937; font-size: 1.1rem;">${j.name}</div>
                    <div style="font-size: 0.75rem; color: #999;">ID: ${id}</div>
                </td>
                <td style="padding: 10px 15px; color: #4f46e5; font-weight: 600; font-size: 1.05rem;">${seniorDisplay}</td>
                <td style="padding: 10px 15px; border-left: 1px dashed #eee; font-size: 0.9rem;">
                    ${contactDisplay}
                </td>
            </tr>`;
        }).join('');

        return `
        <table style="width: 100%; border-collapse: collapse; table-layout: fixed;">
            <thead style="background: #6366f1; color: white; position: sticky; top: 0; z-index: 10;">
                <tr>
                    <th style="padding: 12px 5px; width: 50px; text-align: center;">เลขที่</th>
                    <th style="padding: 12px 15px; text-align: left; width: 30%;">ชื่อน้องรหัส</th>
                    <th style="padding: 12px 15px; text-align: left; width: 30%;">พี่รหัส</th>
                    <th style="padding: 12px 15px; text-align: left; width: 30%;">ช่องทางติดต่อ</th>
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>`;
    };

    // แบ่ง 15-15 หรือครึ่งๆ
    const half = Math.ceil(sortedJuniors.length / 2);
    const leftSide = sortedJuniors.slice(0, half);
    const rightSide = sortedJuniors.slice(half);

    return `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; padding: 10px;">
            <div style="border: 2px solid #e5e7eb; border-radius: 12px; overflow: hidden; background: white; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
                ${createTableHtml(leftSide)}
            </div>
            <div style="border: 2px solid #e5e7eb; border-radius: 12px; overflow: hidden; background: white; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
                ${createTableHtml(rightSide)}
            </div>
        </div>
        <div style="margin-top: 15px; text-align: center; font-size: 1rem; color: #666;">
            <b>SMTEKC Single Dad :</b> ข้อมูลแบบเรียลไทม์ | จำนวนทั้งหมด ${sortedJuniors.length} คน
        </div>`;
};

// ==========================================
// 3. ปรับแต่งใน Firebase Listener (onValue)
// ==========================================
// ค้นหาฟังก์ชัน loadAdminData ของคุณ แล้วตรวจเช็คส่วน onValue('juniors') ให้เป็นแบบนี้:
onValue(ref(db, 'juniors'), (snapshot) => {
    const data = snapshot.val() || {};
    window.juniorsDataGlobal = data; // อัปเดตข้อมูลเข้าตัวแปรกลาง

    // --- ส่วนที่ทำให้ Real-time ---
    if (window.isJuniorModalOpen) {
        const realtimeArea = document.getElementById('realtime-junior-container');
        if (realtimeArea) {
            // สั่งวาดใหม่ทันที ข้อมูลจะเปลี่ยนต่อหน้าต่อตา
            realtimeArea.innerHTML = window.renderJuniorModalContent();
        }
    }

    // อัปเดตตารางหน้าหลักของคุณตามปกติ (ถ้ามี)
    // updateMainTable(data); 
});

// ==========================================
// 4. ปุ่มกดเปิด Modal
// ==========================================
document.getElementById('btn-view-juniors').addEventListener('click', () => {
    Swal.fire({
        title: '📊 ตารางการจับคู่สายรหัส (Real-time | Single Dad)',
        html: `<div id="realtime-junior-container">${window.renderJuniorModalContent()}</div>`,
        width: '100%',
        padding: '20px',
        showConfirmButton: true,
        confirmButtonText: 'ปิดหน้าต่าง',
        confirmButtonColor: '#6366f1',
        customClass: {
            container: 'full-screen-swal',
            popup: 'swal2-full-width'
        },
        didOpen: () => {
            const popup = Swal.getPopup();
            popup.style.minHeight = '95vh';
            popup.style.display = 'flex';
            popup.style.flexDirection = 'column';

            // เปิดสถานะให้ Firebase รู้ว่าต้องอัปเดตลง Modal นี้
            window.isJuniorModalOpen = true;
        },
        willClose: () => {
            // ปิดสถานะเมื่อแอดมินปิด Modal
            window.isJuniorModalOpen = false;
        }
    });
});

// 2. เช็คการกรอกข้อมูลพี่รหัส (เรียงตามเลขที่พี่ - แสดงแค่ ✅/❌)
document.getElementById('btn-view-seniors').addEventListener('click', () => {
    let rows = "";

    // แปลง Object เป็น Array แล้ว Sort ตาม no ของพี่
    const sortedSeniors = Object.entries(seniorsDataGlobal).sort((a, b) => {
        return (parseInt(a[1].no) || 0) - (parseInt(b[1].no) || 0);
    });

    sortedSeniors.forEach(([id, s]) => {
        // เช็คว่ามีฉายาและไม่เป็นค่าว่าง
        const isComplete = (s.alias && s.alias.trim() !== "");
        const statusIcon = isComplete ? "✅" : "❌";

        rows += `
            <tr>
                <td>${s.no || '-'}</td>
                <td>${s.name || 'N/A'}</td>
                <td style="text-align: center; font-size: 1.2rem;">${statusIcon}</td>
                <td>
                    <span class="status-pill ${isComplete ? 'status-complete' : 'status-incomplete'}">
                        ${isComplete ? 'ครบถ้วน' : 'ยังไม่กรอก'}
                    </span>
                </td>
            </tr>`;
    });

    Swal.fire({
        title: 'เช็คสถานะการกรอกข้อมูลพี่รหัส',
        html: `<table class="table-custom">
                <thead>
                    <tr>
                        <th>เลขที่</th>
                        <th>ชื่อ</th>
                        <th style="text-align: center;">ฉายา</th>
                        <th>สถานะ</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
               </table>`,
        customClass: { popup: 'swal-wide' },
        confirmButtonText: 'ปิด'
    });
});

document.getElementById('match-search').addEventListener('keyup', function() {
    const searchValue = this.value.toLowerCase();
    const tableRows = document.querySelectorAll('#match-list-body tr');

    tableRows.forEach(row => {
        const text = row.textContent.toLowerCase();
        if (text.includes(searchValue)) {
            row.style.display = ""; // แสดงแถว
        } else {
            row.style.display = "none"; // ซ่อนแถว
        }
    });
});

