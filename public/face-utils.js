
async function loadFaceModels() {
  await Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri('/models'),
    faceapi.nets.faceLandmark68Net.loadFromUri('/models'),
    faceapi.nets.faceRecognitionNet.loadFromUri('/models'),
  ]);
}

async function openCamera(videoEl) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  videoEl.srcObject = stream;
  return new Promise((res) => videoEl.onloadedmetadata = () => {
    videoEl.play();
    res();
  });
}

// ตรวจจับหน้าเดียว + คืน descriptor (เวกเตอร์)
async function getSingleDescriptorFromVideo(videoEl) {
  const det = await faceapi
    .detectSingleFace(videoEl, new faceapi.TinyFaceDetectorOptions())
    .withFaceLandmarks()
    .withFaceDescriptor();

  if (!det) return null;
  return det.descriptor; // Float32Array
}

// เก็บหลายช็อตเพื่อความนิ่ง (เช่น 3 ภาพ)
async function collectDescriptors(videoEl, shots = 3, gapMs = 400) {
  const list = [];
  for (let i = 0; i < shots; i++) {
    const d = await getSingleDescriptorFromVideo(videoEl);
    if (d) list.push(Array.from(d)); // แปลงเป็น Array เก็บลง Firestore ได้
    await new Promise(r => setTimeout(r, gapMs));
  }
  return list;
}

// จัดรูปแบบวันเวลา (Asia/Bangkok)
function nowInBangkok() {
  const tz = 'Asia/Bangkok';
  const d = new Date();
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); // YYYY-MM-DD
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(d); // HH:mm:ss
  return { date, time };
}
