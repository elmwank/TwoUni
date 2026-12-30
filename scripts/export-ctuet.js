// Script trích xuất lịch học / lịch thi từ trang https://sinhvien.ctuet.edu.vn/lich-theo-tuan.html
// ra file JSON để nhập thẳng vào TwoUni (không ghi đè hồ sơ, điểm số hay học phí).
//
// Cách dùng:
// 1. Đăng nhập và mở trang lịch theo tuần trên máy tính.
// 2. Nhấn F12 → chọn tab Console.
// 3. Copy toàn bộ nội dung file này dán vào Console rồi nhấn Enter.
// 4. Trình duyệt sẽ tự tải về file twouni-ctuet-YYYY-MM-DD.json.

(function exportCtuetToTwoUniJSON() {
  const PERIOD_GROUP_TIMES = {
    '1-2': ['07:00', '08:40'],
    '1-3': ['07:00', '09:30'],
    '2-3': ['07:50', '09:30'],
    '3-4': ['08:55', '10:35'],
    '3-5': ['08:55', '11:25'],
    '4-5': ['09:45', '11:25'],
    '6-7': ['13:20', '15:00'],
    '6-8': ['13:20', '15:50'],
    '7-8': ['14:10', '15:50'],
    '8-9': ['15:15', '16:55'],
    '8-10': ['15:15', '17:45'],
    '9-10': ['16:05', '17:45'],
    '11-13': ['18:20', '20:50']
  };

  const SINGLE_PERIOD_TIMES = {
    1: ['07:00', '07:50'],
    2: ['07:50', '08:40'],
    3: ['08:55', '09:45'],
    4: ['09:45', '10:35'],
    5: ['10:35', '11:25'],
    6: ['13:20', '14:10'],
    7: ['14:10', '15:00'],
    8: ['15:15', '16:05'],
    9: ['16:05', '16:55'],
    10: ['16:55', '17:45'],
    11: ['18:20', '19:10'],
    12: ['19:10', '20:00'],
    13: ['20:00', '20:50']
  };

  function getTimeRange(startP, endP) {
    const s = Math.max(1, Math.min(13, Number(startP) || 1));
    const e = Math.max(s, Math.min(13, Number(endP) || s));
    if (PERIOD_GROUP_TIMES[`${s}-${e}`]) return PERIOD_GROUP_TIMES[`${s}-${e}`];
    return [SINGLE_PERIOD_TIMES[s][0], SINGLE_PERIOD_TIMES[e][1]];
  }

  function dmyToIso(text) {
    const m = String(text || '').match(/(\d{2})\/(\d{2})\/(\d{4})/);
    return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
  }

  function parseBlock(rawText, dateIso, hint) {
    const lines = String(rawText || '')
      .replace(/\r/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const full = lines.join('\n');
    const tietMatch = full.match(/Tiết\s*:\s*(\d+)\s*(?:-\s*(\d+))?/i);
    if (!tietMatch) return null;

    const startPeriod = Number(tietMatch[1]);
    const endPeriod = tietMatch[2] ? Number(tietMatch[2]) : startPeriod;
    const [startTime, endTime] = getTimeRange(startPeriod, endPeriod);

    const roomMatch = full.match(/Phòng\s*:\s*([\s\S]*?)(?=\s*(?:GV|Giảng\s*viên|Ghi\s*chú|Nhóm|Link|Tiết)\s*:|\n|$)/i);
    const gvMatch = full.match(/(?:GV|Giảng\s*viên)\s*:\s*([\s\S]*?)(?=\s*(?:Phòng|Tiết|Ghi\s*chú|Nhóm|Link)\s*:|\n|$)/i);

    const cleanRoom = roomMatch ? roomMatch[1].trim() : '';
    const cleanTeacher = gvMatch ? gvMatch[1].trim() : '';

    const firstLine = lines.find((l) => !/^(Tiết|Phòng|GV|Giảng viên|Ghi chú|Nhóm|Link)\s*:/i.test(l)) || lines[0];
    let subject = firstLine;
    let code = '';

    const codeMatch = firstLine.match(/^(.*?)\s*([A-ZÀ-Ỹa-z0-9]{2,}\d+[A-Z0-9]*\s*-\s*(\d{6,}))\s*$/);
    if (codeMatch) {
      subject = codeMatch[1].trim();
      code = codeMatch[3].trim();
    } else {
      const alt = full.match(/-\s*(\d{8,})/);
      if (alt) code = alt[1].trim();
      subject = subject.replace(/\s*[A-Z]{2,}\d+[A-Z0-9]*\s*-\s*\d{6,}.*$/, '').trim();
    }
    if (!subject) return null;

    const dObj = dateIso ? new Date(`${dateIso}T00:00:00`) : new Date();
    const combined = `${hint} ${full}`.toLowerCase();

    if (/lịch thi|thi\s+kết\s+thúc|color-lich-thi|bg-exam|f5a623/.test(combined)) {
      return {
        kind: 'exam',
        data: {
          id: `ex-ctuet-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          code,
          subject,
          date: dateIso,
          startTime,
          duration: '90 phút',
          format: 'Thi kết thúc',
          room: cleanRoom,
          seat: '',
          note: ''
        }
      };
    }

    let type = 'Lý thuyết';
    if (/trực tuyến|online|teams|zoom|google meet/.test(combined)) type = 'Trực tuyến';
    else if (/thực hành|\(th\)|lab/.test(combined)) type = 'Thực hành';

    return {
      kind: 'study',
      data: {
        id: `sch-ctuet-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        code,
        subject,
        type,
        repeatWeekly: false,
        dayOfWeek: dObj.getDay(),
        specificDate: dateIso,
        startPeriod,
        endPeriod,
        startTime,
        endTime,
        room: cleanRoom,
        teacher: cleanTeacher,
        note: ''
      }
    };
  }

  const tables = Array.from(document.querySelectorAll('table'));
  const schedules = [];
  const exams = [];
  let firstDate = '';

  for (const table of tables) {
    const rows = Array.from(table.querySelectorAll('tr'));
    let headerIdx = -1;
    let colDates = [];

    for (let r = 0; r < rows.length; r++) {
      const cells = Array.from(rows[r].querySelectorAll('th, td'));
      const dates = cells.map((c) => dmyToIso(c.textContent));
      if (dates.filter(Boolean).length >= 5) {
        colDates = dates;
        headerIdx = r;
        firstDate = dates.find(Boolean) || firstDate;
        break;
      }
    }
    if (headerIdx < 0) continue;

    for (let r = headerIdx + 1; r < rows.length; r++) {
      const cells = Array.from(rows[r].querySelectorAll('td, th'));
      for (let c = 1; c < cells.length; c++) {
        const cell = cells[c];
        const dateIso = colDates[c] || '';
        const blocks = Array.from(cell.querySelectorAll('.content, .item, [class*="lich"], [class*="color"]'));
        const targets = blocks.length
          ? blocks.filter((b) => /Tiết\s*:/i.test(b.innerText || '') && !blocks.some((o) => o !== b && o.contains(b)))
          : (/Tiết\s*:/i.test(cell.innerText || '') ? [cell] : []);

        targets.forEach((node) => {
          const parsed = parseBlock(node.innerText || node.textContent, dateIso, `${node.className} ${node.getAttribute('style') || ''}`);
          if (!parsed) return;
          if (parsed.kind === 'exam') exams.push(parsed.data);
          else schedules.push(parsed.data);
        });
      }
    }
    if (schedules.length || exams.length) break;
  }

  const total = schedules.length + exams.length;
  if (total === 0) {
    alert('Không tìm thấy lịch học/lịch thi trên trang này. Hãy mở đúng trang lịch theo tuần có hiển thị môn học rồi chạy lại.');
    return;
  }

  const payload = {
    type: 'twouni-ctuet-export',
    exportedAt: new Date().toISOString(),
    weekStart: firstDate,
    schedules,
    exams
  };

  const fileName = `twouni-ctuet-${firstDate || new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  console.log(`Đã trích xuất ${schedules.length} lịch học và ${exams.length} lịch thi vào file ${fileName}.`);
  alert(`Đã tải về file ${fileName}\n(${schedules.length} lịch học, ${exams.length} lịch thi)\nHãy vào TwoUni → Cá nhân → Nhập file sao lưu (JSON).`);
})();
