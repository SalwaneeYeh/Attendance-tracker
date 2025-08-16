// A self-invoking async function to run the entire script
(async function () {
  /* ============================
     DOM ELEMENTS
  ============================ */
  const video = document.getElementById("scanVideo");
  const statusEl = document.getElementById("scanStatus");
  const matchBox = document.getElementById("matchBox");
  const confirmBtn = document.getElementById("confirmBtn");
  const rescanBtn = document.getElementById("rescanBtn");
  const nameEl = document.getElementById("mName");
  const idEl = document.getElementById("mId");
  const timeEl = document.getElementById("mTime");

  // ใช้ไอดีตามหน้า index.html ปัจจุบัน
  const startScanInBtn = document.getElementById("checkInBtn");
  const startScanOutBtn = document.getElementById("checkOutBtn");

  /* ============================
     GLOBAL VARIABLES
  ============================ */
  let labeledFaceDescriptors = null;
  let faceMatcher = null;
  let currentMatch = null;
  let scanIntervalId = null;
  let stream;
  let scanMode = null; // "IN" หรือ "OUT"

  async function startCamera() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: true });
      video.srcObject = stream; // ใช้ตัวแปร video ที่อ้าง scanVideo
      await video.play();
    } catch (err) {
      console.error("Error accessing camera: ", err);
    }
  }

  /* ============================
     TIME FUNCTION (Bangkok)
  ============================ */
  function nowInBangkok() {
    const now = new Date();
    const optionsDate = { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Bangkok" };
    const optionsTime = { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Bangkok" };
    return {
      date: now.toLocaleDateString("th-TH", optionsDate),
      time: now.toLocaleTimeString("th-TH", optionsTime),
    };
  }

  /* ============================
     GEOLOCATION CHECK (200m)
  ============================ */
  const ALLOWED_LAT = 6.437012;   // 📍 ใส่พิกัดจริง
  const ALLOWED_LNG = 101.784838; // 📍 ใส่พิกัดจริง
  const ALLOWED_RADIUS = 200;     // เมตร

  function getDistanceFromLatLonInMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000; // เมตร
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  function checkLocation(callback) {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const userLat = position.coords.latitude;
          const userLng = position.coords.longitude;
          const distance = getDistanceFromLatLonInMeters(userLat, userLng, ALLOWED_LAT, ALLOWED_LNG);
          console.log("ระยะทางจากจุดอนุญาต:", distance, "เมตร");
          if (distance <= ALLOWED_RADIUS) {
            callback(true);
          } else {
            alert("❌ คุณอยู่นอกพื้นที่ ไม่สามารถเช็กชื่อได้");
            callback(false);
          }
        },
        (error) => {
          alert("ไม่สามารถเข้าถึงตำแหน่งได้: " + error.message);
          callback(false);
        }
      );
    } else {
      alert("เบราว์เซอร์นี้ไม่รองรับการระบุตำแหน่ง");
      callback(false);
    }
  }

  /* ============================
     UI HELPER FUNCTIONS
  ============================ */
  function hideVideo() {
    video.style.display = "none";
    statusEl.textContent = "กำลังเตรียมระบบ...";
    statusEl.classList.remove("hidden");
  }

  function showVideo() {
    video.style.display = "block";
    statusEl.textContent = 'กดปุ่ม "เริ่มสแกนใบหน้า"';
    statusEl.classList.remove("hidden");
  }

  function stopScanning() {
    if (scanIntervalId) {
      clearInterval(scanIntervalId);
      scanIntervalId = null;
    }
  }

  function resetUI() {
    stopScanning();

    // hide video & canvas
    video.style.display = "none";
    const existingCanvas = document.querySelector("canvas");
    if (existingCanvas) existingCanvas.remove();

    // hide match info
    matchBox.classList.add("hidden");
    rescanBtn.classList.add("hidden");

    // แสดงปุ่ม IN/OUT กลับมา
    startScanInBtn.style.display = "inline-block";
    startScanOutBtn.style.display = "inline-block";

    // reset status
    statusEl.textContent = 'พร้อมแล้ว! กรุณากดปุ่ม "เข้างาน" หรือ "ออกงาน"';

    // reset current match
    currentMatch = null;

    // stop camera
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      stream = null;
    }
  }

  /* ============================
     FIRESTORE FUNCTIONS
  ============================ */
  async function loadEmployeeData() {
    const employeeSnapshot = await db.collection("employees").get();
    return employeeSnapshot.docs.map((doc) => doc.data());
  }

  function createFaceMatcher(employees) {
    const labels = employees.map((emp) => {
      const descriptor = new Float32Array(emp.descriptors);
      return new faceapi.LabeledFaceDescriptors(`${emp.name} (${emp.empId})`, [descriptor]);
    });
    return new faceapi.FaceMatcher(labels, 0.6);
  }

  /* ============================
     MAIN INIT FUNCTION
  ============================ */
  async function init() {
    hideVideo();
    try {
      await loadFaceModels();
      statusEl.textContent = "กำลังโหลดข้อมูลพนักงาน...";
      const employees = await loadEmployeeData();
      if (employees.length > 0) {
        faceMatcher = createFaceMatcher(employees);
        statusEl.textContent = 'ระบบพร้อมแล้ว! กรุณาเลือก "เข้างาน" หรือ "ออกงาน"';
        // ให้ปุ่มแสดง (เผื่อมีสไตล์ที่เคยซ่อนไว้)
        startScanInBtn.style.display = "inline-block";
        startScanOutBtn.style.display = "inline-block";
      }
    } catch (error) {
      console.error("Error during initialization:", error);
      statusEl.textContent = `เกิดข้อผิดพลาด: ${error.message}`;
    }
  }

  /* ============================
     SCANNING FUNCTION
  ============================ */
  async function startScanning() {
    stopScanning();

    // ซ่อนปุ่มระหว่างสแกน
    startScanInBtn.style.display = "none";
    startScanOutBtn.style.display = "none";

    showVideo();
    await openCamera(video); // จาก face-utils.js
    statusEl.textContent = scanMode === "OUT" ? "กำลังสแกนเพื่อออกงาน..." : "กำลังสแกนเพื่อเข้างาน...";

    const existingCanvas = document.querySelector("canvas");
    if (existingCanvas) {
      existingCanvas.remove();
    }

    video.addEventListener("play", () => {
      const canvas = faceapi.createCanvasFromMedia(video);
      document.body.append(canvas);
      const displaySize = { width: video.width, height: video.height };
      faceapi.matchDimensions(canvas, displaySize);

      scanIntervalId = setInterval(async () => {
        const detections = await faceapi
          .detectAllFaces(video, new faceapi.TinyFaceDetectorOptions())
          .withFaceLandmarks()
          .withFaceDescriptors();

        if (detections.length > 0) {
          const bestMatch = faceMatcher && faceMatcher.findBestMatch(detections[0].descriptor);
          if (bestMatch && bestMatch.label !== "unknown") {
            stopScanning();
            const [name, empIdWithParen] = bestMatch.label.split(" (");
            const empId = empIdWithParen.replace(")", "");
            const { date, time } = nowInBangkok();

            currentMatch = { name, empId, time: `${date} ${time}` };
            nameEl.textContent = name;
            idEl.textContent = empId;
            timeEl.textContent = `${date} ${time}`;

            matchBox.classList.remove("hidden");
            rescanBtn.classList.add("hidden");
            statusEl.textContent = "พบข้อมูลพนักงาน กรุณากดยืนยัน";
          } else {
            currentMatch = null;
            matchBox.classList.add("hidden");
            statusEl.textContent = "ไม่พบข้อมูลพนักงานในระบบ";
            rescanBtn.classList.remove("hidden");
          }
        }
      }, 100);
    }, { once: true }); // ป้องกันเพิ่ม event ซ้ำ
  }

  /* ============================
     EVENT LISTENERS
  ============================ */
  startScanInBtn.addEventListener("click", () => {
    scanMode = "IN";
    startScanning();
  });

  startScanOutBtn.addEventListener("click", () => {
    scanMode = "OUT";
    startScanning();
  });

  rescanBtn.addEventListener("click", () => {
    // กดสแกนใหม่ ให้กลับมาแสดงปุ่มเลือกโหมด
    resetUI();
  });

  confirmBtn.addEventListener("click", async () => {
    checkLocation(async (isInArea) => {
      if (!isInArea) return;
      if (currentMatch) {
        try {
          const now = new Date();
          const hours = now.getHours();
          let period = "";

          if (hours >= 6 && hours < 10) period = "เช้า";
          else if (hours >= 10 && hours < 13) period = "กลางวัน";
          else if (hours >= 13 && hours < 17) period = "บ่าย";
          else if (hours >= 17 && hours <= 20) period = "เย็น";
          else period = "นอกเวลา";

          console.log("กำลังจะบันทึกข้อมูล:", {
            empId: currentMatch.empId,
            name: currentMatch.name,
            timestamp: now,
            period: period,
            scanType: scanMode,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          });

          await db.collection("attendance").add({
            empId: currentMatch.empId,
            name: currentMatch.name,
            timestamp: now,
            period: period,       // ✅ ช่วงเวลา
            scanType: scanMode,   // ✅ IN / OUT
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          });

          alert(`เช็กชื่อสำเร็จ! โหมด: ${scanMode === "OUT" ? "ออกงาน" : "เข้างาน"} | ช่วงเวลา: ${period}`);
          nameEl.textContent = "";
          idEl.textContent = "";
          timeEl.textContent = "";
          resetUI();
        } catch (error) {
          console.error("Error saving attendance:", error);
          alert("เกิดข้อผิดพลาดในการบันทึกเช็กชื่อ");
        }
      }
    });
  });

  /* ============================
     START APP
  ============================ */
  window.onload = init;
})();
