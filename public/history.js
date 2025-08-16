
(async function () {
  const tbody = document.querySelector('#histTable tbody');

  // ดึง 50 รายการล่าสุด
  db.collection('attendance')
    .orderBy('createdAt', 'desc')
    .limit(50)
    .onSnapshot((snap) => {
      tbody.innerHTML = '';
      snap.forEach(doc => {
        const a = doc.data();
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${a.dateLocal || '-'}</td>
          <td>${a.timeLocal || '-'}</td>
          <td>${a.empId || '-'}</td>
          <td>${a.name || '-'}</td>
          <td>${a.type || '-'}</td>
        `;
        tbody.appendChild(tr);
      });
    });
})();

