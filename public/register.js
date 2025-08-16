(async function () {
  const video = document.getElementById('regVideo');
  const statusEl = document.getElementById('regStatus');
  const form = document.getElementById('regForm');

  statusEl.textContent = 'กำลังโหลดโมเดล...';
  await loadFaceModels();
  statusEl.textContent = 'กำลังเปิดกล้อง...';
  await openCamera(video);
  statusEl.textContent = 'พร้อมลงทะเบียน';

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    statusEl.textContent = 'กำลังจับภาพ 3 ช็อต... อย่าขยับใบหน้ามาก';

    const empName = document.getElementById('empName').value.trim();
    const empId = document.getElementById('empId').value.trim();

    if (!empName || !empId) {
      alert('กรุณากรอกชื่อและรหัสพนักงาน');
      return;
    }

    // แก้ไขตรงนี้: เปลี่ยนชื่อตัวแปรจาก descriptors เป็น descriptorsList
    const descriptorsList = await collectDescriptors(video, 3, 400); 
    if (descriptorsList.length === 0) {
      statusEl.textContent = 'ไม่พบใบหน้า ลองใหม่อีกครั้ง';
      return;
    }

    // แก้ไขตรงนี้: เลือกบันทึกเฉพาะ descriptor ตัวแรก
    const firstDescriptor = descriptorsList[0]; 

    // บันทึก Firestore: employees/{empId}
    await db.collection('employees').doc(empId).set({
      empId,
      name: empName,
      // แก้ไขตรงนี้: บันทึก firstDescriptor แทน descriptorsList
      descriptors: firstDescriptor,  
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });

    statusEl.textContent = `ลงทะเบียนสำเร็จ: ${empName} (${empId})`;
    alert('บันทึกสำเร็จ!');
    form.reset();
  });
})();