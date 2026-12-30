(function () {
  'use strict';

  const STORAGE_KEY = window.ONEUNI_STORAGE_KEY || 'oneuni_personal_data_v1';
  const APP_VERSION = '2.10';
  const GITHUB_REPO = 'elmwank/TwoUni';

  // ==================== TIỆN ÍCH ====================
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function genId(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function toISODate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseISODate(iso) {
    if (!iso) return null;
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d);
  }

  function formatVNDate(iso) {
    const d = parseISODate(iso);
    if (!d) return iso || '';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${dd}/${mm}/${d.getFullYear()}`;
  }

  function formatShortDate(d) {
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function formatMoney(num) {
    return Number(num || 0).toLocaleString('vi-VN') + ' đ';
  }

  // Trả về Thứ theo quy ước JS (0=CN, 1=T2..6=T7)
  function dayNameFull(dow) {
    return ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'][dow] || '';
  }

  function dayNameShort(dow) {
    return ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][dow] || '';
  }

  function getMonday(date) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return d;
  }

  function getInitials(name) {
    const parts = String(name || 'SV').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'SV';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function timeToMinutes(t) {
    if (!t || !t.includes(':')) return 0;
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  }

  function daysFromToday(iso) {
    const target = parseISODate(iso);
    if (!target) return 9999;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((target - today) / 86400000);
  }

  // Quy đổi điểm hệ 10 sang điểm chữ & hệ 4.0 phổ biến tại VN
  function scoreToLetterAnd4(score10) {
    const s = Number(score10);
    if (s >= 8.5) return { letter: 'A', gpa4: 4.0 };
    if (s >= 8.0) return { letter: 'B+', gpa4: 3.5 };
    if (s >= 7.0) return { letter: 'B', gpa4: 3.0 };
    if (s >= 6.5) return { letter: 'C+', gpa4: 2.5 };
    if (s >= 5.5) return { letter: 'C', gpa4: 2.0 };
    if (s >= 5.0) return { letter: 'D+', gpa4: 1.5 };
    if (s >= 4.0) return { letter: 'D', gpa4: 1.0 };
    return { letter: 'F', gpa4: 0.0 };
  }

  function getRank(gpa4) {
    if (gpa4 >= 3.6) return 'Xuất sắc';
    if (gpa4 >= 3.2) return 'Giỏi';
    if (gpa4 >= 2.5) return 'Khá';
    if (gpa4 >= 2.0) return 'Trung bình';
    return 'Yếu / Kém';
  }

  function showToast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.add('hidden'), 2400);
  }

  // ==================== TRẠNG THÁI & LƯU TRỮ ====================
  let data = loadData();
  let state = {
    view: 'home',
    schMode: 'day', // 'day' | 'week'
    selectedDate: new Date(),
    weekStart: getMonday(new Date()),
    schSemester: data.currentSemester,
    schType: 'all',
    examSemester: data.currentSemester,
    examStatus: 'all',
    gradeSemester: 'all',
    tuitionSemester: 'all',
    tuitionStatus: 'all',
    notifFilter: 'all',
    attFilter: 'all'
  };

  function normalizeData(raw) {
    const def = window.getDefaultData();
    if (!raw || typeof raw !== 'object') return def;
    const merged = {
      profile: { ...def.profile, ...(raw.profile || {}) },
      semesters: Array.isArray(raw.semesters) && raw.semesters.length ? raw.semesters : def.semesters,
      currentSemester: raw.currentSemester || (Array.isArray(raw.semesters) && raw.semesters[raw.semesters.length - 1]) || def.currentSemester,
      schedules: Array.isArray(raw.schedules) ? raw.schedules : [],
      exams: Array.isArray(raw.exams) ? raw.exams : [],
      grades: Array.isArray(raw.grades) ? raw.grades : [],
      conductScores: raw.conductScores && typeof raw.conductScores === 'object' ? raw.conductScores : {},
      tuition: Array.isArray(raw.tuition) ? raw.tuition : [],
      notifications: Array.isArray(raw.notifications) ? raw.notifications : [],
      attendance: Array.isArray(raw.attendance) ? raw.attendance : def.attendance,
      themeColor: typeof raw.themeColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.themeColor) ? raw.themeColor : '#133A7C'
    };
    if (!merged.semesters.includes(merged.currentSemester)) {
      merged.currentSemester = merged.semesters[0];
    }
    return merged;
  }

  function loadData() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return normalizeData(JSON.parse(saved));
    } catch (e) {
      console.warn('Lỗi đọc dữ liệu:', e);
    }
    const def = window.getDefaultData();
    saveData(def);
    return def;
  }

  function saveData(target = data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(target));
    } catch (e) {
      showToast('Không thể lưu dữ liệu vào bộ nhớ trình duyệt.');
    }
  }

  function dayNameShortComma(dow) {
    return ['CN', 'Th 2', 'Th 3', 'Th 4', 'Th 5', 'Th 6', 'Th 7'][dow] || '';
  }

  function formatDropdownDate(d) {
    return `${dayNameShortComma(d.getDay())}, ${formatShortDate(d)}/${d.getFullYear()}`;
  }

  function getSessionStatus(dateObj, startTime, endTime) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    if (target < today) return { label: 'Đã hoàn thành', cls: '', icon: 'check' };
    if (target > today) return { label: 'Sắp diễn ra', cls: 'upcoming', icon: 'clock' };
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const sMin = timeToMinutes(startTime);
    const eMin = timeToMinutes(endTime || startTime);
    if (eMin && nowMin > eMin) return { label: 'Đã hoàn thành', cls: '', icon: 'check' };
    if (nowMin >= sMin && nowMin <= eMin) return { label: 'Đang diễn ra', cls: 'ongoing', icon: 'dot' };
    return { label: 'Sắp diễn ra', cls: 'upcoming', icon: 'clock' };
  }

  function getStatusIconSvg(icon) {
    if (icon === 'check') {
      return '<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16zm3.7-9.3a1 1 0 0 0-1.4-1.4L9 10.6 7.7 9.3a1 1 0 0 0-1.4 1.4l2 2a1 1 0 0 0 1.4 0l4-4z" clip-rule="evenodd"/></svg>';
    }
    if (icon === 'dot') {
      return '<svg viewBox="0 0 20 20" fill="currentColor"><circle cx="10" cy="10" r="5"/></svg>';
    }
    return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10" cy="10" r="7.5"/><path d="M10 6v4l2.5 1.5" stroke-linecap="round"/></svg>';
  }

  function getExamsForDate(dateObj, semesterFilter) {
    const iso = toISODate(dateObj);
    return data.exams
      .filter((e) => {
        if (semesterFilter && semesterFilter !== 'all' && e.semester !== semesterFilter) return false;
        return e.date === iso;
      })
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  }

  // ==================== BẢNG GIỜ CHUẨN THEO TIẾT (HÌNH 1) ====================
  const PERIOD_GROUP_TIMES = {
    '1-2': { startTime: '07:00', endTime: '08:40', session: 'Sáng' },
    '1-3': { startTime: '07:00', endTime: '09:30', session: 'Sáng' },
    '2-3': { startTime: '07:50', endTime: '09:30', session: 'Sáng' },
    '3-4': { startTime: '08:55', endTime: '10:35', session: 'Sáng' },
    '3-5': { startTime: '08:55', endTime: '11:25', session: 'Sáng' },
    '4-5': { startTime: '09:45', endTime: '11:25', session: 'Sáng' },
    '6-7': { startTime: '13:20', endTime: '15:00', session: 'Chiều' },
    '6-8': { startTime: '13:20', endTime: '15:50', session: 'Chiều' },
    '7-8': { startTime: '14:10', endTime: '15:50', session: 'Chiều' },
    '8-9': { startTime: '15:15', endTime: '16:55', session: 'Chiều' },
    '8-10': { startTime: '15:15', endTime: '17:45', session: 'Chiều' },
    '9-10': { startTime: '16:05', endTime: '17:45', session: 'Chiều' },
    '11-13': { startTime: '18:20', endTime: '20:50', session: 'Tối' }
  };

  const SINGLE_PERIOD_TIMES = {
    1: ['07:00', '07:50', 'Sáng'],
    2: ['07:50', '08:40', 'Sáng'],
    3: ['08:55', '09:45', 'Sáng'],
    4: ['09:45', '10:35', 'Sáng'],
    5: ['10:35', '11:25', 'Sáng'],
    6: ['13:20', '14:10', 'Chiều'],
    7: ['14:10', '15:00', 'Chiều'],
    8: ['15:15', '16:05', 'Chiều'],
    9: ['16:05', '16:55', 'Chiều'],
    10: ['16:55', '17:45', 'Chiều'],
    11: ['18:20', '19:10', 'Tối'],
    12: ['19:10', '20:00', 'Tối'],
    13: ['20:00', '20:50', 'Tối']
  };

  function getTimeRangeForPeriods(startP, endP) {
    const s = Math.max(1, Math.min(13, Number(startP) || 1));
    const e = Math.max(s, Math.min(13, Number(endP) || s));
    const exact = PERIOD_GROUP_TIMES[`${s}-${e}`];
    if (exact) return exact;
    const sp = SINGLE_PERIOD_TIMES[s] || SINGLE_PERIOD_TIMES[1];
    const ep = SINGLE_PERIOD_TIMES[e] || sp;
    return { startTime: sp[0], endTime: ep[1], session: sp[2] };
  }

  // Thẻ Lịch học / Lịch thi giống hệt giao diện Hình 2
  function renderOneUniCard(item, kind, dateObj) {
    const isExam = kind === 'exam';

    let cardMod = '';
    if (isExam) cardMod = 'is-exam';
    else if (item.type === 'Trực tuyến') cardMod = 'is-online';
    else if (item.type === 'Thực hành') cardMod = 'is-practice';

    const autoRange = !isExam && item.startPeriod && item.endPeriod
      ? getTimeRangeForPeriods(item.startPeriod, item.endPeriod)
      : null;

    const chip1Text = isExam
      ? `${item.startTime}${item.duration ? ` (${item.duration})` : ''}`
      : (item.startPeriod && item.endPeriod
          ? `Tiết ${item.startPeriod} - ${item.endPeriod}`
          : `${item.startTime} - ${item.endTime}`);

    const timePopupText = isExam
      ? `${item.subject} • Thi lúc ${item.startTime}${item.duration ? ` (${item.duration})` : ''} ngày ${formatVNDate(item.date)}`
      : (autoRange
          ? `Tiết ${item.startPeriod} - ${item.endPeriod}: ${autoRange.startTime} - ${autoRange.endTime} (Buổi ${autoRange.session})`
          : `Giờ học: ${item.startTime} - ${item.endTime}`);

    const rawRoom = String(item.room || 'Chưa xếp phòng').trim();
    const roomText = /^phòng\s/i.test(rawRoom) || /^lab/i.test(rawRoom) || /^hội/i.test(rawRoom) || /^ms\s/i.test(rawRoom)
      ? rawRoom
      : `Phòng ${rawRoom}`;

    const row1Label = isExam ? 'Hình thức' : 'Giảng viên';
    const row1Val = isExam ? (item.format || 'Thi kết thúc') : (item.teacher || 'Chưa cập nhật');
    const row2Label = isExam ? (item.seat ? 'SBD / Mã HP' : 'Mã lớp HP') : 'Mã lớp HP';
    const row2Val = isExam && item.seat ? `${item.seat} • ${item.code || '---'}` : (item.code || 'Chưa cập nhật');

    const dataAttr = isExam ? `data-edit-exam="${esc(item.id)}"` : `data-edit-sch="${esc(item.id)}"`;

    return `
      <article class="ou-card ${cardMod}" ${dataAttr}>
        <div class="ou-card-top">
          <div class="ou-badges">
            <span class="ou-badge ${isExam ? 'ou-badge-exam' : 'ou-badge-study'}">
              <span class="ou-badge-dot"></span>
              ${isExam ? 'Lịch thi' : 'Lịch học'}
            </span>
          </div>
          <div class="ou-card-actions-top">
            <button class="ou-note-btn" type="button" ${dataAttr} title="Ghi chú / Chỉnh sửa" aria-label="Ghi chú hoặc chỉnh sửa">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <path d="M14 2v6h6"/>
                <path d="M12 18v-6M9 15h6"/>
              </svg>
            </button>
            <button class="ou-note-btn" type="button" data-show-time="${esc(timePopupText)}" title="Xem giờ học cụ thể" aria-label="Xem giờ học cụ thể">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/>
                <path d="M8 3v4M16 3v4M3.5 10h17"/>
                <circle cx="8.5" cy="14" r="0.9" fill="currentColor" stroke="none"/>
                <circle cx="12" cy="14" r="0.9" fill="currentColor" stroke="none"/>
                <circle cx="15.5" cy="14" r="0.9" fill="currentColor" stroke="none"/>
              </svg>
            </button>
          </div>
        </div>

        <h3 class="ou-title">${esc(item.subject)}</h3>

        <div class="ou-chips">
          <span class="ou-chip">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round">
              <rect x="4" y="4" width="16" height="6" rx="1.5"/>
              <rect x="4" y="14" width="16" height="6" rx="1.5"/>
            </svg>
            ${esc(chip1Text)}
          </span>
          <span class="ou-chip">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round">
              <path d="M21 10c0 7-9 12-9 12S3 17 3 10a9 9 0 0 1 18 0z"/>
              <circle cx="12" cy="10" r="3"/>
            </svg>
            ${esc(roomText)}
          </span>
        </div>

        <div class="ou-divider"></div>

        <div class="ou-info-row">
          <span class="ou-info-label">${esc(row1Label)}</span>
          <span class="ou-info-value">${esc(row1Val)}</span>
        </div>
        <div class="ou-info-row">
          <span class="ou-info-label">${esc(row2Label)}</span>
          <span class="ou-info-value">${esc(row2Val)}</span>
        </div>
      </article>
    `;
  }

  // ==================== ĐIỀU HƯỚNG ====================
  function switchView(name) {
    state.view = name;
    $$('.view').forEach((v) => v.classList.remove('active'));
    const target = $(`#view-${name}`);
    if (target) target.classList.add('active');

    $$('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === name);
    });

    const bottomNav = $('.bottom-nav');
    if (bottomNav) bottomNav.classList.toggle('red-theme', name === 'schedule');

    window.scrollTo({ top: 0, behavior: 'instant' });
    renderAll();
  }

  // ==================== MODAL ====================
  function openModal(title, html, onMount) {
    $('#modal-title').textContent = title;
    $('#modal-body').innerHTML = html;
    $('#modal-overlay').classList.remove('hidden');
    if (typeof onMount === 'function') onMount($('#modal-body'));
  }

  function closeModal() {
    $('#modal-overlay').classList.add('hidden');
    $('#modal-body').innerHTML = '';
  }

  // ==================== RENDER HELPERS ====================
  function fillSemesterSelect(selectEl, selectedValue, includeAll = false) {
    if (!selectEl) return;
    const opts = [];
    if (includeAll) opts.push(`<option value="all">Tất cả học kỳ</option>`);
    data.semesters.forEach((s) => {
      opts.push(`<option value="${esc(s)}">${esc(s)}</option>`);
    });
    selectEl.innerHTML = opts.join('');
    if (selectedValue === 'all' && includeAll) {
      selectEl.value = 'all';
    } else if (data.semesters.includes(selectedValue)) {
      selectEl.value = selectedValue;
    } else {
      selectEl.value = includeAll ? 'all' : data.currentSemester;
    }
  }

  function renderAvatar(el) {
    if (!el) return;
    if (data.profile.avatarUrl) {
      el.innerHTML = `<img src="${esc(data.profile.avatarUrl)}" alt="Avatar" onerror="this.remove();this.parentNode.textContent='${esc(getInitials(data.profile.name))}'" />`;
    } else {
      el.textContent = getInitials(data.profile.name);
    }
  }

  function getSchedulesForDate(dateObj, semesterFilter) {
    const iso = toISODate(dateObj);
    const dow = dateObj.getDay();
    return data.schedules
      .filter((s) => {
        if (semesterFilter && semesterFilter !== 'all' && s.semester !== semesterFilter) return false;
        if (s.repeatWeekly) return Number(s.dayOfWeek) === dow;
        return s.specificDate === iso;
      })
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  }

  function getScheduleTypeClass(type) {
    if (type === 'Thực hành') return 'type-th';
    if (type === 'Trực tuyến') return 'type-ol';
    if (type === 'Khác') return 'type-khac';
    return '';
  }

  function getScheduleBadgeClass(type) {
    if (type === 'Thực hành') return 'badge-green';
    if (type === 'Trực tuyến') return 'badge-purple';
    if (type === 'Khác') return 'badge-orange';
    return 'badge-blue';
  }

  function renderScheduleCard(s, showActions = true) {
    const repeatText = s.repeatWeekly
      ? `${dayNameFull(Number(s.dayOfWeek))} (hằng tuần)`
      : `${formatVNDate(s.specificDate)}`;
    const periodText = s.startPeriod && s.endPeriod ? `Tiết ${s.startPeriod}-${s.endPeriod}` : '';
    return `
      <article class="item-card ${getScheduleTypeClass(s.type)}">
        <div class="item-top">
          <div>
            <div class="item-title">${esc(s.subject)}</div>
            <div class="item-sub">${esc(s.code || 'Chưa có mã môn')} • ${esc(repeatText)}</div>
          </div>
          <span class="badge ${getScheduleBadgeClass(s.type)}">${esc(s.type || 'Lý thuyết')}</span>
        </div>
        <div class="item-meta-grid">
          <span>🕒 ${esc(s.startTime)} - ${esc(s.endTime)}${periodText ? ` (${esc(periodText)})` : ''}</span>
          <span>📍 ${esc(s.room || 'Chưa xếp phòng')}</span>
          ${s.teacher ? `<span>👤 ${esc(s.teacher)}</span>` : ''}
        </div>
        ${s.note ? `<div class="item-note">📝 ${esc(s.note)}</div>` : ''}
        ${showActions ? `
          <div class="item-actions">
            <button class="btn-act edit" data-edit-sch="${esc(s.id)}">Sửa</button>
            <button class="btn-act danger" data-del-sch="${esc(s.id)}">Xóa</button>
          </div>
        ` : ''}
      </article>
    `;
  }

  function renderExamCard(e, showActions = true) {
    const diff = daysFromToday(e.date);
    let badgeText = `Còn ${diff} ngày`;
    let badgeClass = 'badge-orange';
    let cardExtra = '';
    if (diff === 0) {
      badgeText = 'Hôm nay thi!';
      badgeClass = 'badge-red';
      cardExtra = 'urgent';
    } else if (diff < 0) {
      badgeText = 'Đã thi';
      badgeClass = 'badge-gray';
      cardExtra = 'past';
    } else if (diff <= 3) {
      badgeClass = 'badge-red';
      cardExtra = 'urgent';
    }
    return `
      <article class="item-card exam-card ${cardExtra}">
        <div class="item-top">
          <div>
            <div class="item-title">${esc(e.subject)}</div>
            <div class="item-sub">${esc(e.code || 'Mã môn')} • ${esc(e.format || 'Thi kết thúc')}</div>
          </div>
          <span class="badge ${badgeClass}">${badgeText}</span>
        </div>
        <div class="item-meta-grid">
          <span>📅 ${esc(formatVNDate(e.date))}</span>
          <span>🕒 ${esc(e.startTime)}${e.duration ? ` (${esc(e.duration)})` : ''}</span>
          <span>📍 ${esc(e.room || 'Chưa có phòng')}</span>
          ${e.seat ? `<span>🎫 ${esc(e.seat)}</span>` : ''}
        </div>
        ${e.note ? `<div class="item-note">📝 ${esc(e.note)}</div>` : ''}
        ${showActions ? `
          <div class="item-actions">
            <button class="btn-act edit" data-edit-exam="${esc(e.id)}">Sửa</button>
            <button class="btn-act danger" data-del-exam="${esc(e.id)}">Xóa</button>
          </div>
        ` : ''}
      </article>
    `;
  }

  // ==================== TÍNH GPA ====================
  function calcGPA(list) {
    let totalCredits = 0;
    let sum10 = 0;
    let sum4 = 0;
    list.forEach((g) => {
      const cr = Number(g.credits || 0);
      const s10 = Number(g.finalScore || 0);
      if (cr <= 0) return;
      const { gpa4 } = scoreToLetterAnd4(s10);
      totalCredits += cr;
      sum10 += s10 * cr;
      sum4 += gpa4 * cr;
    });
    return {
      credits: totalCredits,
      gpa10: totalCredits ? sum10 / totalCredits : 0,
      gpa4: totalCredits ? sum4 / totalCredits : 0
    };
  }

  // ==================== RENDER CÁC VIEW ====================
  function renderHome() {
    renderAvatar($('#home-avatar'));
    $('#home-student-name').textContent = data.profile.name;
    $('#home-student-sub').textContent = `MSSV: ${data.profile.studentId || '---'} • ${data.profile.className || data.profile.major}`;
    $('#home-semester-name').textContent = data.currentSemester;

    const unreadCount = data.notifications.filter((n) => !n.read).length;
    const bellBadge = $('#home-notif-count');
    bellBadge.textContent = unreadCount > 9 ? '9+' : String(unreadCount);
    bellBadge.classList.toggle('hidden', unreadCount === 0);

    const todayClasses = getSchedulesForDate(new Date(), data.currentSemester);
    const upcomingExams = data.exams
      .filter((e) => daysFromToday(e.date) >= 0)
      .sort((a, b) => a.date.localeCompare(b.date));
    const gpaStats = calcGPA(data.grades);

    $('#stat-today-classes').textContent = todayClasses.length;
    $('#stat-upcoming-exams').textContent = upcomingExams.length;
    $('#stat-gpa').textContent = gpaStats.gpa4.toFixed(2);

    // Hôm nay
    const todayBox = $('#home-today-list');
    if (todayClasses.length === 0) {
      todayBox.innerHTML = `
        <div class="empty-state">
          <div class="empty-emoji">☀️</div>
          <p>Hôm nay bạn không có lịch học nào.</p>
          <button class="btn-soft-sm" id="home-empty-add-sch">+ Xếp lịch mới</button>
        </div>`;
      const btn = $('#home-empty-add-sch');
      if (btn) btn.addEventListener('click', () => openScheduleModal());
    } else {
      todayBox.innerHTML = todayClasses.map((s) => renderScheduleCard(s, false)).join('');
    }

    // Sắp thi
    const examBox = $('#home-exam-list');
    if (upcomingExams.length === 0) {
      examBox.innerHTML = `<div class="empty-state"><div class="empty-emoji">🎉</div><p>Chưa có lịch thi sắp tới.</p></div>`;
    } else {
      examBox.innerHTML = upcomingExams.slice(0, 2).map((e) => renderExamCard(e, false)).join('');
    }

    // Thông báo mới
    const notifBox = $('#home-notif-list');
    const latestNotifs = [...data.notifications].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 2);
    if (latestNotifs.length === 0) {
      notifBox.innerHTML = `<div class="empty-state"><p>Không có thông báo nào.</p></div>`;
    } else {
      notifBox.innerHTML = latestNotifs
        .map(
          (n) => `
          <article class="item-card ${n.read ? 'notif-read' : 'notif-unread'}">
            <div class="item-top">
              <div class="item-title">${esc(n.title)}</div>
              <span class="badge ${n.read ? 'badge-gray' : 'badge-blue'}">${esc(n.category || 'Chung')}</span>
            </div>
            <div class="item-sub">${esc(n.content)}</div>
            <div class="item-meta-grid"><span>📅 ${esc(formatVNDate(n.date))}</span></div>
          </article>
        `
        )
        .join('');
    }
  }

  // ==================== MÀU SẮC CHỦ ĐẠO (THEME) ====================
  const THEME_PRESETS = [
    { name: 'Xanh navy', hex: '#133A7C' },
    { name: 'Đỏ', hex: '#E6001F' },
    { name: 'Xanh dương', hex: '#0A58CA' },
    { name: 'Xanh ngọc', hex: '#0D9488' },
    { name: 'Xanh lá', hex: '#16A34A' },
    { name: 'Tím', hex: '#7C3AED' },
    { name: 'Cam', hex: '#EA580C' },
    { name: 'Hồng', hex: '#DB2777' }
  ];

  function hexToRgb(hex) {
    const clean = String(hex || '#E6001F').replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16) || 230;
    const g = parseInt(clean.slice(2, 4), 16) || 0;
    const b = parseInt(clean.slice(4, 6), 16) || 31;
    return { r, g, b };
  }

  function applyTheme(hex) {
    const color = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#E6001F';
    const { r, g, b } = hexToRgb(color);
    const root = document.documentElement.style;
    root.setProperty('--theme', color);
    root.setProperty('--theme-soft', `rgba(${r}, ${g}, ${b}, 0.12)`);
    root.setProperty('--theme-line', `rgba(${r}, ${g}, ${b}, 0.45)`);
    root.setProperty('--theme-shadow', `rgba(${r}, ${g}, ${b}, 0.28)`);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', color);

    // Đổi luôn màu thanh trạng thái Android khi chạy trong APK Capacitor
    try {
      const sb = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.StatusBar;
      if (sb) {
        sb.setBackgroundColor({ color }).catch(() => {});
        sb.setStyle({ style: 'DARK' }).catch(() => {});
      }
    } catch (_) {}
  }

  function openThemeModal() {
    const current = (data.themeColor || '#E6001F').toUpperCase();
    const swatches = THEME_PRESETS.map(
      (t) => `
      <button type="button" class="swatch-btn ${current === t.hex.toUpperCase() ? 'active' : ''}" data-pick-theme="${t.hex}">
        <span class="swatch-circle" style="background:${t.hex}"></span>
        <span>${t.name}</span>
      </button>
    `
    ).join('');

    const html = `
      <div class="theme-swatches">${swatches}</div>
      <div class="form-group">
        <label>Hoặc tự chọn màu bất kỳ</label>
        <input type="color" id="custom-theme-input" class="form-control" style="height:46px;padding:4px;cursor:pointer;" value="${esc(current)}" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn-primary" id="theme-done-btn" style="background:var(--theme);">Xong</button>
      </div>
    `;

    openModal('Đổi màu sắc giao diện', html, (body) => {
      function setColor(hex) {
        data.themeColor = hex;
        saveData();
        applyTheme(hex);
        body.querySelectorAll('.swatch-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.pickTheme.toUpperCase() === hex.toUpperCase());
        });
        body.querySelector('#custom-theme-input').value = hex;
      }
      body.querySelectorAll('[data-pick-theme]').forEach((b) =>
        b.addEventListener('click', () => setColor(b.dataset.pickTheme))
      );
      body.querySelector('#custom-theme-input').addEventListener('input', (e) => setColor(e.target.value));
      body.querySelector('#theme-done-btn').addEventListener('click', closeModal);
    });
  }

  function getISOWeekNumber(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  }

  function updateWeekScrollUI() {
    const stripWrap = $('#ou-week-strip-wrap');
    const monthWrap = $('#ou-month-wrap');
    const pill = $('#ou-floating-pill');
    const topBtn = $('#btn-scroll-top');
    const y = window.scrollY || 0;

    if (state.view !== 'schedule') {
      if (pill) pill.classList.add('hidden');
      if (topBtn) topBtn.classList.add('hidden');
      return;
    }

    if (topBtn) topBtn.classList.toggle('hidden', y < 160);

    if (state.schMode === 'day') {
      if (pill) pill.classList.add('hidden');
      if (stripWrap) stripWrap.classList.remove('collapsed');
      if (monthWrap) monthWrap.classList.remove('collapsed');
      return;
    }

    const activeWrap = state.schMode === 'month' ? monthWrap : stripWrap;
    if (activeWrap) {
      if (y > 42) activeWrap.classList.add('collapsed');
      else if (y < 14) activeWrap.classList.remove('collapsed');
    }

    if (!pill) return;
    const dividers = Array.from(document.querySelectorAll('#schedule-list .ou-day-divider'));
    if (dividers.length === 0 || y < 56) {
      pill.classList.add('hidden');
      return;
    }

    const stickyEl = document.querySelector('.oneuni-sticky-top');
    const stickyBottom = stickyEl ? stickyEl.getBoundingClientRect().bottom : 116;

    let activeDiv = null;
    for (const div of dividers) {
      const top = div.getBoundingClientRect().top;
      if (top <= stickyBottom + 12) activeDiv = div;
    }

    if (activeDiv) {
      $('#ou-floating-pill-text').textContent = activeDiv.dataset.pillLabel || '';
      pill.style.top = `${Math.round(stickyBottom + 10)}px`;
      pill.classList.remove('hidden');
    } else {
      pill.classList.add('hidden');
    }
  }

  function openMonthPickerModal() {
    const y = state.selectedDate.getFullYear();
    const m = state.selectedDate.getMonth();
    const monthVal = `${y}-${String(m + 1).padStart(2, '0')}`;
    const html = `
      <div class="preview-box" style="text-align:center;background:var(--theme-soft);color:var(--theme);">
        <strong>tháng ${m + 1}, ${y}</strong>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:12px;">
        <button type="button" class="btn-secondary" style="flex:1;" id="mo-prev-btn">‹ Tháng trước</button>
        <button type="button" class="btn-secondary" style="flex:1;" id="mo-next-btn">Tháng sau ›</button>
      </div>
      <button type="button" class="btn-primary" style="width:100%;margin-bottom:12px;background:var(--theme);" id="mo-today-btn">Về tháng hiện tại</button>
      <div class="form-group">
        <label>Hoặc chọn nhanh tháng:</label>
        <input type="month" class="form-control" id="mo-jump-input" value="${monthVal}" />
      </div>
    `;
    openModal('Chọn tháng', html, (body) => {
      body.querySelector('#mo-prev-btn').addEventListener('click', () => {
        state.selectedDate = new Date(y, m - 1, 1);
        state.weekStart = getMonday(state.selectedDate);
        closeModal();
        renderSchedule();
      });
      body.querySelector('#mo-next-btn').addEventListener('click', () => {
        state.selectedDate = new Date(y, m + 1, 1);
        state.weekStart = getMonday(state.selectedDate);
        closeModal();
        renderSchedule();
      });
      body.querySelector('#mo-today-btn').addEventListener('click', () => {
        state.selectedDate = new Date();
        state.weekStart = getMonday(new Date());
        closeModal();
        renderSchedule();
      });
      body.querySelector('#mo-jump-input').addEventListener('change', (e) => {
        const [yy, mm] = String(e.target.value || '').split('-').map(Number);
        if (!yy || !mm) return;
        state.selectedDate = new Date(yy, mm - 1, 1);
        state.weekStart = getMonday(state.selectedDate);
        closeModal();
        renderSchedule();
      });
    });
  }

  function openWeekPickerModal() {
    const weekEnd = new Date(state.weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    const wk = getISOWeekNumber(state.weekStart);
    const html = `
      <div class="preview-box" style="text-align:center;background:var(--theme-soft);color:var(--theme);">
        <strong>Tuần ${wk}</strong> (${formatShortDate(state.weekStart)} - ${formatShortDate(weekEnd)}/${weekEnd.getFullYear()})
      </div>
      <div style="display:flex;gap:8px;margin-bottom:12px;">
        <button type="button" class="btn-secondary" style="flex:1;" id="wk-prev-btn">‹ Tuần trước</button>
        <button type="button" class="btn-secondary" style="flex:1;" id="wk-next-btn">Tuần sau ›</button>
      </div>
      <button type="button" class="btn-primary" style="width:100%;margin-bottom:12px;background:var(--theme);" id="wk-today-btn">Về tuần hiện tại</button>
      <div class="form-group">
        <label>Hoặc nhảy tới tuần chứa ngày:</label>
        <input type="date" class="form-control" id="wk-jump-date" value="${toISODate(state.selectedDate)}" />
      </div>
    `;
    openModal('Chọn tuần', html, (body) => {
      body.querySelector('#wk-prev-btn').addEventListener('click', () => {
        state.weekStart.setDate(state.weekStart.getDate() - 7);
        state.selectedDate.setDate(state.selectedDate.getDate() - 7);
        closeModal();
        renderSchedule();
      });
      body.querySelector('#wk-next-btn').addEventListener('click', () => {
        state.weekStart.setDate(state.weekStart.getDate() + 7);
        state.selectedDate.setDate(state.selectedDate.getDate() + 7);
        closeModal();
        renderSchedule();
      });
      body.querySelector('#wk-today-btn').addEventListener('click', () => {
        state.selectedDate = new Date();
        state.weekStart = getMonday(new Date());
        closeModal();
        renderSchedule();
      });
      body.querySelector('#wk-jump-date').addEventListener('change', (e) => {
        const d = parseISODate(e.target.value);
        if (!d) return;
        state.selectedDate = d;
        state.weekStart = getMonday(d);
        closeModal();
        renderSchedule();
      });
    });
  }

  function renderSchedule() {
    const hiddenPicker = $('#hidden-date-picker');
    if (hiddenPicker) hiddenPicker.value = toISODate(state.selectedDate);

    $$('[data-sch-mode]').forEach((b) => b.classList.toggle('active', b.dataset.schMode === state.schMode));

    const weekSub = $('#current-week-sub');
    const stripWrap = $('#ou-week-strip-wrap');
    const monthWrap = $('#ou-month-wrap');
    const dayStrip = $('#day-strip');

    stripWrap.classList.toggle('hidden', state.schMode !== 'week');
    weekSub.classList.toggle('hidden', state.schMode !== 'week');
    monthWrap.classList.toggle('hidden', state.schMode !== 'month');

    if (state.schMode === 'week') {
      const weekEnd = new Date(state.weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      $('#current-date-label').textContent = `Tuần ${getISOWeekNumber(state.weekStart)}`;
      weekSub.textContent = `${formatShortDate(state.weekStart)} - ${formatShortDate(weekEnd)}/${weekEnd.getFullYear()}`;
    } else if (state.schMode === 'month') {
      $('#current-date-label').textContent = `tháng ${state.selectedDate.getMonth() + 1}, ${state.selectedDate.getFullYear()}`;
    } else {
      $('#current-date-label').textContent = formatDropdownDate(state.selectedDate);
    }

    const listEl = $('#schedule-list');

    if (state.schMode === 'day') {
      const classes = getSchedulesForDate(state.selectedDate, state.schSemester).filter(
        (s) => state.schType === 'all' || s.type === state.schType
      );
      const exams = getExamsForDate(state.selectedDate, state.schSemester);
      const combined = [
        ...classes.map((item) => ({ kind: 'study', item, sort: timeToMinutes(item.startTime) })),
        ...exams.map((item) => ({ kind: 'exam', item, sort: timeToMinutes(item.startTime) }))
      ].sort((a, b) => a.sort - b.sort);

      if (combined.length === 0) {
        listEl.innerHTML = `
          <div class="empty-state">
            <div class="empty-emoji">📅</div>
            <p>Không có lịch học hoặc lịch thi vào ${formatDropdownDate(state.selectedDate)}.</p>
            <button class="btn-soft-sm" id="btn-empty-add-sch">+ Xếp lịch cho ngày này</button>
          </div>`;
        const b = $('#btn-empty-add-sch');
        if (b) b.addEventListener('click', () => openScheduleModal(null, state.selectedDate));
      } else {
        listEl.innerHTML = combined
          .map(({ kind, item }) => renderOneUniCard(item, kind, state.selectedDate))
          .join('');
      }
      updateWeekScrollUI();
      return;
    }

    if (state.schMode === 'week') {
      const todayIso = toISODate(new Date());
      const selIso = toISODate(state.selectedDate);
      const stripHtml = [];
      let html = '';
      let total = 0;

      for (let i = 0; i < 7; i++) {
        const d = new Date(state.weekStart);
        d.setDate(d.getDate() + i);
        const iso = toISODate(d);
        const classes = getSchedulesForDate(d, state.schSemester).filter(
          (s) => state.schType === 'all' || s.type === state.schType
        );
        const exams = getExamsForDate(d, state.schSemester);
        const combined = [
          ...classes.map((item) => ({ kind: 'study', item, sort: timeToMinutes(item.startTime) })),
          ...exams.map((item) => ({ kind: 'exam', item, sort: timeToMinutes(item.startTime) }))
        ].sort((a, b) => a.sort - b.sort);

        const isWeekend = d.getDay() === 0 || d.getDay() === 6;
        const cls = [
          'ou-day-tile',
          isWeekend ? 'is-weekend' : '',
          iso === todayIso ? 'today' : '',
          iso === selIso ? 'active' : '',
          combined.length > 0 ? 'has-event' : ''
        ]
          .filter(Boolean)
          .join(' ');

        stripHtml.push(`
          <button class="${cls}" data-pick-week-date="${iso}">
            <span class="dt-name">${dayNameShortComma(d.getDay())}</span>
            <span class="dt-num">${String(d.getDate()).padStart(2, '0')}</span>
            <span class="dt-bar"></span>
          </button>
        `);

        if (combined.length > 0) {
          total += combined.length;
          const shortLbl = `${dayNameShortComma(d.getDay())}, ${formatShortDate(d)}`;
          const countLbl = `${combined.length} ca học`;
          html += `
            <div class="ou-day-divider" data-day-anchor="${iso}" data-pill-label="${esc(shortLbl)} • ${esc(countLbl)}">
              <span class="ou-day-pill">${esc(shortLbl)}</span>
              <span class="ou-day-count">${esc(countLbl)}</span>
            </div>`;
          html += combined.map(({ kind, item }) => renderOneUniCard(item, kind, d)).join('');
        }
      }

      dayStrip.innerHTML = stripHtml.join('');
      if (total === 0) {
        listEl.innerHTML = `
          <div class="empty-state">
            <div class="empty-emoji">🗓️</div>
            <p>Tuần này chưa có lịch học hoặc lịch thi.</p>
            <button class="btn-soft-sm" id="btn-empty-week-add">+ Xếp lịch ngay</button>
          </div>`;
        const b = $('#btn-empty-week-add');
        if (b) b.addEventListener('click', () => openScheduleModal());
      } else {
        listEl.innerHTML = html;
      }
      updateWeekScrollUI();
      return;
    }

    // Chế độ THÁNG (giống Hình 1 & 2)
    const year = state.selectedDate.getFullYear();
    const month = state.selectedDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Thứ 2 = 0
    const todayIso = toISODate(new Date());
    const selIso = toISODate(state.selectedDate);

    const cells = [];
    for (let b = 0; b < startOffset; b++) {
      cells.push('<span class="ou-mcell-empty"></span>');
    }

    let monthHtml = '';
    let monthTotal = 0;

    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const d = new Date(year, month, dayNum);
      const iso = toISODate(d);
      const dayClasses = getSchedulesForDate(d, state.schSemester).filter(
        (s) => state.schType === 'all' || s.type === state.schType
      );
      const dayExams = getExamsForDate(d, state.schSemester);
      const combined = [
        ...dayClasses.map((item) => ({ kind: 'study', item, sort: timeToMinutes(item.startTime) })),
        ...dayExams.map((item) => ({ kind: 'exam', item, sort: timeToMinutes(item.startTime) }))
      ].sort((a, b) => a.sort - b.sort);

      const isWeekend = d.getDay() === 0 || d.getDay() === 6;
      const cls = [
        'ou-mcell',
        isWeekend ? 'is-wknd' : '',
        iso === selIso ? 'selected' : ''
      ]
        .filter(Boolean)
        .join(' ');

      cells.push(`
        <button class="${cls}" data-pick-month-date="${iso}">
          <span>${dayNum}</span>
          ${combined.length > 0 ? '<i class="mc-dot"></i>' : ''}
        </button>
      `);

      if (combined.length > 0) {
        monthTotal += combined.length;
        const shortLbl = `${dayNameShortComma(d.getDay())}, ${formatShortDate(d)}`;
        const countLbl = `${combined.length} ca học`;
        const todayDot = iso === todayIso ? '<span class="today-inline-dot"></span>' : '';
        monthHtml += `
          <div class="ou-day-divider" data-day-anchor="${iso}" data-pill-label="${esc(shortLbl)} • ${esc(countLbl)}">
            <span class="ou-day-pill">${esc(shortLbl)}${todayDot}</span>
            <span class="ou-day-count">${esc(countLbl)}</span>
          </div>`;
        monthHtml += combined.map(({ kind, item }) => renderOneUniCard(item, kind, d)).join('');
      }
    }

    $('#month-grid').innerHTML = cells.join('');

    if (monthTotal === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-emoji">📅</div>
          <p>Tháng ${month + 1}/${year} chưa có lịch học hoặc lịch thi.</p>
          <button class="btn-soft-sm" id="btn-empty-month-add">+ Xếp lịch cho tháng này</button>
        </div>`;
      const b = $('#btn-empty-month-add');
      if (b) b.addEventListener('click', () => openScheduleModal(null, state.selectedDate));
    } else {
      listEl.innerHTML = monthHtml;
    }
    updateWeekScrollUI();
  }

  function openScheduleMenuModal() {
    const semOpts = [`<option value="all" ${state.schSemester === 'all' ? 'selected' : ''}>Tất cả học kỳ</option>`]
      .concat(
        data.semesters.map(
          (s) => `<option value="${esc(s)}" ${state.schSemester === s ? 'selected' : ''}>${esc(s)}</option>`
        )
      )
      .join('');
    const html = `
      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:16px;">
        <button class="btn-primary" id="menu-add-sch" style="background:var(--theme);">+ Xếp lịch học mới</button>
        <button class="btn-secondary" id="menu-import-ctuet">⇩ Nhập lịch từ CTUET</button>
        <button class="btn-secondary" id="menu-add-exam">+ Thêm lịch thi mới</button>
        <button class="btn-secondary" id="menu-theme-color">Đổi màu sắc giao diện</button>
        <button class="btn-secondary" id="menu-go-today">Về ngày hôm nay</button>
        <button class="btn-act danger" id="menu-clear-schedules" style="padding:10px 14px;border-radius:12px;font-size:13.5px;">Xóa toàn bộ lịch học &amp; lịch thi</button>
      </div>
      <div class="form-group">
        <label>Lọc theo học kỳ</label>
        <select class="form-control" id="menu-sem-filter">${semOpts}</select>
      </div>
      <div class="form-group">
        <label>Lọc theo loại buổi học</label>
        <select class="form-control" id="menu-type-filter">
          ${['all', 'Lý thuyết', 'Thực hành', 'Trực tuyến', 'Khác']
            .map(
              (t) => `<option value="${t}" ${state.schType === t ? 'selected' : ''}>${t === 'all' ? 'Tất cả loại' : t}</option>`
            )
            .join('')}
        </select>
      </div>
    `;
    openModal('Tùy chọn lịch học / lịch thi', html, (body) => {
      body.querySelector('#menu-add-sch').addEventListener('click', () => {
        closeModal();
        openScheduleModal(null, state.selectedDate);
      });
      body.querySelector('#menu-import-ctuet').addEventListener('click', () => {
        closeModal();
        openCtuetImportModal();
      });
      body.querySelector('#menu-add-exam').addEventListener('click', () => {
        closeModal();
        openExamModal();
      });
      body.querySelector('#menu-theme-color').addEventListener('click', () => {
        closeModal();
        openThemeModal();
      });
      body.querySelector('#menu-go-today').addEventListener('click', () => {
        state.selectedDate = new Date();
        state.weekStart = getMonday(new Date());
        closeModal();
        renderSchedule();
      });
      body.querySelector('#menu-clear-schedules').addEventListener('click', () => {
        if (!confirm('Bạn chắc chắn muốn xóa toàn bộ lịch học và lịch thi? (Hồ sơ, điểm số, học phí vẫn được giữ nguyên.)')) return;
        data.schedules = [];
        data.exams = [];
        saveData();
        closeModal();
        renderAll();
        showToast('Đã xóa toàn bộ lịch học và lịch thi.');
      });
      body.querySelector('#menu-sem-filter').addEventListener('change', (e) => {
        state.schSemester = e.target.value;
        renderSchedule();
      });
      body.querySelector('#menu-type-filter').addEventListener('change', (e) => {
        state.schType = e.target.value;
        renderSchedule();
      });
    });
  }

  function renderExams() {
    fillSemesterSelect($('#exam-semester-filter'), state.examSemester, true);
    $('#exam-status-filter').value = state.examStatus;

    let list = data.exams.filter((e) => {
      if (state.examSemester !== 'all' && e.semester !== state.examSemester) return false;
      const diff = daysFromToday(e.date);
      if (state.examStatus === 'upcoming' && diff < 0) return false;
      if (state.examStatus === 'past' && diff >= 0) return false;
      return true;
    });
    list.sort((a, b) => a.date.localeCompare(b.date));

    const el = $('#exam-list');
    if (list.length === 0) {
      el.innerHTML = `
        <div class="empty-state">
          <div class="empty-emoji">📝</div>
          <p>Chưa có lịch thi nào phù hợp bộ lọc.</p>
          <button class="btn-soft-sm" id="btn-empty-add-exam">+ Thêm lịch thi</button>
        </div>`;
      const b = $('#btn-empty-add-exam');
      if (b) b.addEventListener('click', () => openExamModal());
    } else {
      el.innerHTML = list.map((e) => renderExamCard(e, true)).join('');
    }
  }

  function renderGrades() {
    fillSemesterSelect($('#grade-semester-filter'), state.gradeSemester, true);
    const list = data.grades.filter(
      (g) => state.gradeSemester === 'all' || g.semester === state.gradeSemester
    );
    const stats = calcGPA(list);

    $('#grades-gpa4').textContent = stats.gpa4.toFixed(2);
    $('#grades-gpa10').textContent = stats.gpa10.toFixed(2);
    $('#grades-credits').textContent = stats.credits;
    $('#grades-rank').textContent = stats.credits ? `Xếp loại: ${getRank(stats.gpa4)}` : 'Chưa có dữ liệu điểm';

    const conductSem = state.gradeSemester === 'all' ? data.currentSemester : state.gradeSemester;
    $('#conduct-sem-label').textContent = conductSem;
    const cVal = data.conductScores[conductSem];
    $('#conduct-score-val').textContent = cVal !== undefined ? `${cVal} điểm` : 'Chưa nhập';

    const el = $('#grade-list');
    if (list.length === 0) {
      el.innerHTML = `
        <div class="empty-state">
          <div class="empty-emoji">📊</div>
          <p>Chưa có điểm môn học nào trong mục này.</p>
          <button class="btn-soft-sm" id="btn-empty-add-grade">+ Thêm điểm môn</button>
        </div>`;
      const b = $('#btn-empty-add-grade');
      if (b) b.addEventListener('click', () => openGradeModal());
      return;
    }

    el.innerHTML = list
      .map((g) => {
        const { letter, gpa4 } = scoreToLetterAnd4(g.finalScore);
        const failCls = letter === 'F' ? 'fail' : '';
        return `
          <article class="item-card grade-card">
            <div class="item-top">
              <div>
                <div class="item-title">${esc(g.subject)}</div>
                <div class="item-sub">${esc(g.code || 'Mã môn')} • ${esc(g.credits)} TC • ${esc(g.semester)}</div>
              </div>
              <div class="grade-score-box">
                <span class="grade-letter ${failCls}">${letter}</span>
                <div class="grade-num">${Number(g.finalScore).toFixed(1)} (${gpa4.toFixed(1)})</div>
              </div>
            </div>
            <div class="item-meta-grid">
              <span>Quá trình (${esc(g.processWeight ?? 40)}%): <strong>${g.processScore ?? '-'}</strong></span>
              <span>Thi (${100 - Number(g.processWeight ?? 40)}%): <strong>${g.examScore ?? '-'}</strong></span>
            </div>
            <div class="item-actions">
              <button class="btn-act edit" data-edit-grade="${esc(g.id)}">Sửa</button>
              <button class="btn-act danger" data-del-grade="${esc(g.id)}">Xóa</button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderTuition() {
    fillSemesterSelect($('#tuition-semester-filter'), state.tuitionSemester, true);
    $('#tuition-status-filter').value = state.tuitionStatus;

    const semList = data.tuition.filter(
      (t) => state.tuitionSemester === 'all' || t.semester === state.tuitionSemester
    );
    const total = semList.reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const paid = semList.filter((t) => t.paid).reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const owed = Math.max(0, total - paid);
    const pct = total ? Math.round((paid / total) * 100) : 0;

    $('#tuition-total').textContent = formatMoney(total);
    $('#tuition-paid').textContent = formatMoney(paid);
    $('#tuition-owed').textContent = formatMoney(owed);
    $('#tuition-progress').style.width = `${pct}%`;
    $('#tuition-percent').textContent = `${pct}%`;

    const list = semList.filter((t) => {
      if (state.tuitionStatus === 'paid' && !t.paid) return false;
      if (state.tuitionStatus === 'unpaid' && t.paid) return false;
      return true;
    });

    const el = $('#tuition-list');
    if (list.length === 0) {
      el.innerHTML = `
        <div class="empty-state">
          <div class="empty-emoji">💳</div>
          <p>Chưa có khoản thu nào.</p>
          <button class="btn-soft-sm" id="btn-empty-add-tu">+ Thêm khoản phí</button>
        </div>`;
      const b = $('#btn-empty-add-tu');
      if (b) b.addEventListener('click', () => openTuitionModal());
      return;
    }

    el.innerHTML = list
      .map(
        (t) => `
        <article class="item-card ${t.paid ? 'tuition-paid' : 'tuition-unpaid'}">
          <div class="item-top">
            <div>
              <div class="item-title">${esc(t.title)}</div>
              <div class="item-sub">${esc(t.semester)}${t.dueDate ? ` • Hạn: ${formatVNDate(t.dueDate)}` : ''}</div>
            </div>
            <span class="badge ${t.paid ? 'badge-green' : 'badge-red'}">${t.paid ? 'Đã đóng' : 'Chưa đóng'}</span>
          </div>
          <div class="item-meta-grid">
            <span>Số tiền: <strong>${formatMoney(t.amount)}</strong></span>
          </div>
          ${t.note ? `<div class="item-note">📝 ${esc(t.note)}</div>` : ''}
          <div class="item-actions">
            <button class="btn-act ${t.paid ? '' : 'success'}" data-toggle-tuition="${esc(t.id)}">${t.paid ? 'Đánh dấu chưa đóng' : 'Đánh dấu đã đóng'}</button>
            <button class="btn-act edit" data-edit-tuition="${esc(t.id)}">Sửa</button>
            <button class="btn-act danger" data-del-tuition="${esc(t.id)}">Xóa</button>
          </div>
        </article>
      `
      )
      .join('');
  }

  function renderNotifications() {
    $$('[data-notif-filter]').forEach((c) => c.classList.toggle('active', c.dataset.notifFilter === state.notifFilter));
    const list = [...data.notifications]
      .filter((n) => (state.notifFilter === 'unread' ? !n.read : true))
      .sort((a, b) => b.date.localeCompare(a.date));

    const el = $('#notif-list');
    if (list.length === 0) {
      el.innerHTML = `<div class="empty-state"><div class="empty-emoji">🔔</div><p>Không có thông báo nào.</p></div>`;
      return;
    }

    el.innerHTML = list
      .map(
        (n) => `
        <article class="item-card ${n.read ? 'notif-read' : 'notif-unread'}">
          <div class="item-top">
            <div class="item-title">${esc(n.title)}</div>
            <span class="badge ${n.read ? 'badge-gray' : 'badge-blue'}">${esc(n.category || 'Chung')}</span>
          </div>
          <div class="item-sub">${esc(n.content)}</div>
          <div class="item-meta-grid"><span>📅 ${formatVNDate(n.date)}</span></div>
          <div class="item-actions">
            <button class="btn-act" data-toggle-notif="${esc(n.id)}">${n.read ? 'Chưa đọc' : 'Đã đọc'}</button>
            <button class="btn-act edit" data-edit-notif="${esc(n.id)}">Sửa</button>
            <button class="btn-act danger" data-del-notif="${esc(n.id)}">Xóa</button>
          </div>
        </article>
      `
      )
      .join('');
  }

  function renderProfile() {
    renderAvatar($('#profile-avatar'));
    $('#profile-name').textContent = data.profile.name;
    $('#profile-uni').textContent = data.profile.university;
    $('#profile-sid').textContent = `MSSV: ${data.profile.studentId || '---'}`;

    const rows = [
      ['Khoa / Viện', data.profile.faculty],
      ['Ngành học', data.profile.major],
      ['Lớp', data.profile.className],
      ['Khóa học', data.profile.cohort],
      ['Email', data.profile.email],
      ['Số điện thoại', data.profile.phone],
      ['Học kỳ mặc định', data.currentSemester]
    ];
    $('#profile-info-list').innerHTML = rows
      .map(([k, v]) => `<div class="info-row"><span class="k">${esc(k)}</span><span class="v">${esc(v || '---')}</span></div>`)
      .join('');
  }

  function renderAttendance() {
    const listAll = Array.isArray(data.attendance) ? data.attendance : [];
    const present = listAll.filter((x) => x.status === 'present').length;
    const late = listAll.filter((x) => x.status === 'late').length;
    const absent = listAll.filter((x) => x.status === 'absent').length;
    const total = listAll.length;
    const rate = total ? Math.round(((present + late * 0.5) / total) * 100) : 100;

    $('#att-present-count').textContent = present;
    $('#att-late-count').textContent = late;
    $('#att-absent-count').textContent = absent;
    $('#att-rate').textContent = `${rate}%`;

    $('#att-status-filter').value = state.attFilter;
    const filtered = [...listAll]
      .filter((x) => state.attFilter === 'all' || x.status === state.attFilter)
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const el = $('#attendance-list');
    if (filtered.length === 0) {
      el.innerHTML = `
        <div class="empty-state">
          <div class="empty-emoji">📝</div>
          <p>Chưa có bản ghi điểm danh nào.</p>
          <button class="btn-soft-sm" id="btn-empty-add-att">+ Thêm buổi điểm danh</button>
        </div>`;
      const b = $('#btn-empty-add-att');
      if (b) b.addEventListener('click', () => openAttendanceModal());
      return;
    }

    const metaMap = {
      present: { label: 'Có mặt', cls: 'ou-badge-study', card: 'att-present' },
      late: { label: 'Đi trễ', cls: 'ou-badge-status upcoming', card: 'att-late' },
      absent: { label: 'Vắng', cls: 'ou-badge-exam', card: 'att-absent' }
    };

    el.innerHTML = filtered
      .map((a) => {
        const m = metaMap[a.status] || metaMap.present;
        return `
          <article class="ou-card ${m.card}" data-edit-att="${esc(a.id)}">
            <div class="ou-card-top">
              <div class="ou-badges">
                <span class="ou-badge ${m.cls}">
                  <span class="ou-badge-dot"></span>
                  ${m.label}
                </span>
                <span class="ou-badge ou-badge-status">${esc(formatVNDate(a.date))}</span>
              </div>
              <button class="ou-note-btn" type="button" data-edit-att="${esc(a.id)}" aria-label="Sửa">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <path d="M14 2v6h6"/>
                  <path d="M12 18v-6M9 15h6"/>
                </svg>
              </button>
            </div>
            <h3 class="ou-title">${esc(a.subject)}</h3>
            <div class="ou-info-row">
              <span class="ou-info-label">Buổi học</span>
              <span class="ou-info-value">${esc(a.period || 'Chưa ghi')}</span>
            </div>
            <div class="ou-info-row">
              <span class="ou-info-label">Mã lớp HP</span>
              <span class="ou-info-value">${esc(a.code || '---')}</span>
            </div>
            ${a.note ? `<div class="ou-info-row"><span class="ou-info-label">Ghi chú</span><span class="ou-info-value" style="font-weight:500;">${esc(a.note)}</span></div>` : ''}
          </article>
        `;
      })
      .join('');
  }

  function openAttendanceModal(editId = null) {
    if (!Array.isArray(data.attendance)) data.attendance = [];
    const item = editId ? data.attendance.find((x) => x.id === editId) : null;
    const html = `
      <form id="att-form">
        <div class="form-group">
          <label>Tên môn học *</label>
          <input class="form-control" name="subject" required value="${esc(item?.subject || '')}" placeholder="Ví dụ: Lập trình Di động" />
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Mã lớp HP</label>
            <input class="form-control" name="code" value="${esc(item?.code || '')}" />
          </div>
          <div class="form-group">
            <label>Ngày *</label>
            <input type="date" class="form-control" name="date" required value="${esc(item?.date || toISODate(new Date()))}" />
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Tiết học</label>
            <input class="form-control" name="period" value="${esc(item?.period || 'Tiết 1 - 3')}" />
          </div>
          <div class="form-group">
            <label>Trạng thái</label>
            <select class="form-control" name="status">
              <option value="present" ${(item?.status || 'present') === 'present' ? 'selected' : ''}>Có mặt</option>
              <option value="late" ${item?.status === 'late' ? 'selected' : ''}>Đi trễ</option>
              <option value="absent" ${item?.status === 'absent' ? 'selected' : ''}>Vắng</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Ghi chú</label>
          <textarea class="form-control" name="note" placeholder="Lý do vắng / đi trễ...">${esc(item?.note || '')}</textarea>
        </div>
        <div class="modal-actions">
          ${item ? '<button type="button" class="btn-act danger" id="modal-delete-att" style="padding:11px 14px;border-radius:12px;">Xóa</button>' : ''}
          <button type="button" class="btn-secondary" id="modal-cancel">Hủy</button>
          <button type="submit" class="btn-primary" style="background:#e6001f;">${item ? 'Lưu' : 'Thêm'}</button>
        </div>
      </form>
    `;
    openModal(item ? 'Sửa điểm danh' : 'Thêm buổi điểm danh', html, (body) => {
      body.querySelector('#modal-cancel').addEventListener('click', closeModal);
      const del = body.querySelector('#modal-delete-att');
      if (del) {
        del.addEventListener('click', () => {
          if (confirm('Xóa bản ghi điểm danh này?')) {
            data.attendance = data.attendance.filter((x) => x.id !== editId);
            saveData();
            closeModal();
            renderAll();
            showToast('Đã xóa bản ghi điểm danh.');
          }
        });
      }
      body.querySelector('#att-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const rec = {
          id: editId || genId('att'),
          subject: fd.get('subject').trim(),
          code: fd.get('code').trim(),
          date: fd.get('date'),
          period: fd.get('period').trim(),
          status: fd.get('status'),
          note: fd.get('note').trim()
        };
        if (editId) {
          const i = data.attendance.findIndex((x) => x.id === editId);
          if (i >= 0) data.attendance[i] = rec;
        } else {
          data.attendance.unshift(rec);
        }
        saveData();
        closeModal();
        renderAll();
        showToast(editId ? 'Đã cập nhật điểm danh.' : 'Đã thêm buổi điểm danh.');
      });
    });
  }

  function renderAll() {
    if (state.view === 'home') renderHome();
    if (state.view === 'schedule') renderSchedule();
    if (state.view === 'attendance') renderAttendance();
    if (state.view === 'exams') renderExams();
    if (state.view === 'grades') renderGrades();
    if (state.view === 'tuition') renderTuition();
    if (state.view === 'notifications') renderNotifications();
    if (state.view === 'profile') renderProfile();
  }

  // ==================== CÁC MODAL THÊM / SỬA ====================
  function detectScheduleConflict(candidate, excludeId) {
    const cStart = timeToMinutes(candidate.startTime);
    const cEnd = timeToMinutes(candidate.endTime);
    return data.schedules.find((s) => {
      if (s.id === excludeId) return false;
      if (s.semester !== candidate.semester) return false;
      const sameDay = candidate.repeatWeekly && s.repeatWeekly
        ? Number(s.dayOfWeek) === Number(candidate.dayOfWeek)
        : !candidate.repeatWeekly && !s.repeatWeekly
        ? s.specificDate === candidate.specificDate
        : false;
      if (!sameDay) return false;
      const sStart = timeToMinutes(s.startTime);
      const sEnd = timeToMinutes(s.endTime);
      return cStart < sEnd && sStart < cEnd;
    });
  }

  function openScheduleModal(editId = null, presetDate = null) {
    const item = editId ? data.schedules.find((x) => x.id === editId) : null;
    const defaultDate = presetDate ? toISODate(presetDate) : toISODate(new Date());
    const defaultDow = presetDate ? presetDate.getDay() : 1;

    const semOpts = data.semesters
      .map((s) => `<option value="${esc(s)}" ${(item ? item.semester : data.currentSemester) === s ? 'selected' : ''}>${esc(s)}</option>`)
      .join('');

    const html = `
      <form id="sch-form">
        <div id="sch-conflict-box" class="warning-box hidden"></div>
        <div class="form-group">
          <label>Tên môn học *</label>
          <input class="form-control" name="subject" required value="${esc(item?.subject || '')}" placeholder="Ví dụ: Lập trình Web" />
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Mã lớp HP</label>
            <input class="form-control" name="code" value="${esc(item?.code || '')}" placeholder="010100277401" />
          </div>
          <div class="form-group">
            <label>Loại buổi học</label>
            <select class="form-control" name="type">
              ${['Lý thuyết', 'Thực hành', 'Trực tuyến', 'Khác']
                .map((t) => `<option value="${t}" ${(item?.type || 'Lý thuyết') === t ? 'selected' : ''}>${t}</option>`)
                .join('')}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Học kỳ</label>
          <select class="form-control" name="semester">${semOpts}</select>
        </div>
        <label class="check-row">
          <input type="checkbox" name="repeatWeekly" id="sch-repeat" ${(item ? item.repeatWeekly : true) ? 'checked' : ''} />
          <span>Lặp lại hằng tuần</span>
        </label>
        <div class="form-group" id="sch-dow-group">
          <label>Thứ trong tuần</label>
          <select class="form-control" name="dayOfWeek">
            ${[1, 2, 3, 4, 5, 6, 0]
              .map((d) => `<option value="${d}" ${Number(item ? item.dayOfWeek : defaultDow) === d ? 'selected' : ''}>${dayNameFull(d)}</option>`)
              .join('')}
          </select>
        </div>
        <div class="form-group" id="sch-date-group">
          <label>Ngày cụ thể</label>
          <input type="date" class="form-control" name="specificDate" value="${esc(item?.specificDate || defaultDate)}" />
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Từ tiết *</label>
            <select class="form-control" name="startPeriod" id="sch-start-period">
              ${Array.from({ length: 13 }, (_, idx) => idx + 1)
                .map((p) => `<option value="${p}" ${Number(item?.startPeriod || 1) === p ? 'selected' : ''}>Tiết ${p}</option>`)
                .join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Đến tiết *</label>
            <select class="form-control" name="endPeriod" id="sch-end-period">
              ${Array.from({ length: 13 }, (_, idx) => idx + 1)
                .map((p) => `<option value="${p}" ${Number(item?.endPeriod || 3) === p ? 'selected' : ''}>Tiết ${p}</option>`)
                .join('')}
            </select>
          </div>
        </div>
        <div class="preview-box" id="sch-auto-time-preview" style="background:var(--theme-soft);color:var(--theme);">
          🕒 Tự động: 07:00 - 09:30 (Buổi Sáng)
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Phòng học</label>
            <input class="form-control" name="room" value="${esc(item?.room || '')}" placeholder="B2-304" />
          </div>
          <div class="form-group">
            <label>Giảng viên</label>
            <input class="form-control" name="teacher" value="${esc(item?.teacher || '')}" placeholder="TS. Nguyễn A" />
          </div>
        </div>
        <div class="form-group">
          <label>Ghi chú</label>
          <textarea class="form-control" name="note" placeholder="Bài tập, lưu ý...">${esc(item?.note || '')}</textarea>
        </div>
        <div class="modal-actions">
          ${item ? '<button type="button" class="btn-act danger" id="modal-delete-sch" style="padding:11px 14px;border-radius:12px;">Xóa</button>' : ''}
          <button type="button" class="btn-secondary" id="modal-cancel">Hủy</button>
          <button type="submit" class="btn-primary">${item ? 'Lưu thay đổi' : 'Thêm vào lịch'}</button>
        </div>
      </form>
    `;

    openModal(item ? 'Sửa lịch học' : 'Xếp lịch học mới', html, (body) => {
      const form = body.querySelector('#sch-form');
      const repeatChk = body.querySelector('#sch-repeat');
      const dowGrp = body.querySelector('#sch-dow-group');
      const dateGrp = body.querySelector('#sch-date-group');
      const conflictBox = body.querySelector('#sch-conflict-box');
      const startPSel = body.querySelector('#sch-start-period');
      const endPSel = body.querySelector('#sch-end-period');
      const autoTimePreview = body.querySelector('#sch-auto-time-preview');

      function syncRepeatUI() {
        dowGrp.classList.toggle('hidden', !repeatChk.checked);
        dateGrp.classList.toggle('hidden', repeatChk.checked);
      }

      function syncAutoTime() {
        const s = Number(startPSel.value);
        let e = Number(endPSel.value);
        if (e < s) {
          e = s;
          endPSel.value = String(e);
        }
        const range = getTimeRangeForPeriods(s, e);
        autoTimePreview.innerHTML = `🕒 Tự động: <strong>${range.startTime} - ${range.endTime}</strong> (Buổi ${range.session})`;
        return range;
      }

      function checkConflictLive() {
        const range = syncAutoTime();
        const fd = new FormData(form);
        const cand = {
          semester: fd.get('semester'),
          repeatWeekly: repeatChk.checked,
          dayOfWeek: Number(fd.get('dayOfWeek')),
          specificDate: fd.get('specificDate'),
          startTime: range.startTime,
          endTime: range.endTime
        };
        const hit = detectScheduleConflict(cand, editId);
        if (hit) {
          conflictBox.textContent = `⚠️ Cảnh báo trùng giờ với môn "${hit.subject}" (${hit.startTime} - ${hit.endTime}). Bạn vẫn có thể lưu nếu muốn.`;
          conflictBox.classList.remove('hidden');
        } else {
          conflictBox.classList.add('hidden');
        }
      }

      syncRepeatUI();
      checkConflictLive();
      repeatChk.addEventListener('change', () => {
        syncRepeatUI();
        checkConflictLive();
      });
      form.addEventListener('change', checkConflictLive);
      body.querySelector('#modal-cancel').addEventListener('click', closeModal);
      const delBtn = body.querySelector('#modal-delete-sch');
      if (delBtn) {
        delBtn.addEventListener('click', () => {
          if (confirm('Xóa buổi học này khỏi thời khóa biểu?')) {
            data.schedules = data.schedules.filter((x) => x.id !== editId);
            saveData();
            closeModal();
            renderAll();
            showToast('Đã xóa buổi học.');
          }
        });
      }

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const startPeriod = Number(fd.get('startPeriod'));
        const endPeriod = Math.max(startPeriod, Number(fd.get('endPeriod')));
        const range = getTimeRangeForPeriods(startPeriod, endPeriod);
        const record = {
          id: editId || genId('sch'),
          semester: fd.get('semester'),
          code: fd.get('code').trim(),
          subject: fd.get('subject').trim(),
          type: fd.get('type'),
          repeatWeekly: repeatChk.checked,
          dayOfWeek: Number(fd.get('dayOfWeek')),
          specificDate: fd.get('specificDate'),
          startPeriod,
          endPeriod,
          startTime: range.startTime,
          endTime: range.endTime,
          room: fd.get('room').trim(),
          teacher: fd.get('teacher').trim(),
          note: fd.get('note').trim()
        };
        if (editId) {
          const idx = data.schedules.findIndex((x) => x.id === editId);
          if (idx >= 0) data.schedules[idx] = record;
        } else {
          data.schedules.push(record);
        }
        saveData();
        closeModal();
        renderAll();
        showToast(editId ? 'Đã cập nhật buổi học.' : 'Đã thêm buổi học mới.');
      });
    });
  }

  function openExamModal(editId = null) {
    const item = editId ? data.exams.find((x) => x.id === editId) : null;
    const semOpts = data.semesters
      .map((s) => `<option value="${esc(s)}" ${(item ? item.semester : data.currentSemester) === s ? 'selected' : ''}>${esc(s)}</option>`)
      .join('');
    const html = `
      <form id="exam-form">
        <div class="form-group">
          <label>Tên môn thi *</label>
          <input class="form-control" name="subject" required value="${esc(item?.subject || '')}" placeholder="Ví dụ: Cơ sở dữ liệu" />
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Mã môn</label>
            <input class="form-control" name="code" value="${esc(item?.code || '')}" />
          </div>
          <div class="form-group">
            <label>Học kỳ</label>
            <select class="form-control" name="semester">${semOpts}</select>
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Ngày thi *</label>
            <input type="date" class="form-control" name="date" required value="${esc(item?.date || toISODate(new Date()))}" />
          </div>
          <div class="form-group">
            <label>Giờ thi *</label>
            <input type="time" class="form-control" name="startTime" required value="${esc(item?.startTime || '07:30')}" />
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Thời lượng</label>
            <input class="form-control" name="duration" value="${esc(item?.duration || '90 phút')}" />
          </div>
          <div class="form-group">
            <label>Hình thức</label>
            <input class="form-control" name="format" value="${esc(item?.format || 'Tự luận')}" placeholder="Trắc nghiệm / Tự luận" />
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Phòng thi</label>
            <input class="form-control" name="room" value="${esc(item?.room || '')}" placeholder="C2-405" />
          </div>
          <div class="form-group">
            <label>SBD / Số ghế</label>
            <input class="form-control" name="seat" value="${esc(item?.seat || '')}" placeholder="SBD 12" />
          </div>
        </div>
        <div class="form-group">
          <label>Ghi chú</label>
          <textarea class="form-control" name="note">${esc(item?.note || '')}</textarea>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" id="modal-cancel">Hủy</button>
          <button type="submit" class="btn-primary">${item ? 'Lưu thay đổi' : 'Thêm lịch thi'}</button>
        </div>
      </form>
    `;
    openModal(item ? 'Sửa lịch thi' : 'Thêm lịch thi mới', html, (body) => {
      body.querySelector('#modal-cancel').addEventListener('click', closeModal);
      const delBtn = body.querySelector('#modal-delete-sch');
      if (delBtn) {
        delBtn.addEventListener('click', () => {
          if (confirm('Xóa buổi học này khỏi thời khóa biểu?')) {
            data.schedules = data.schedules.filter((x) => x.id !== editId);
            saveData();
            closeModal();
            renderAll();
            showToast('Đã xóa buổi học.');
          }
        });
      }
      body.querySelector('#exam-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const rec = {
          id: editId || genId('ex'),
          semester: fd.get('semester'),
          code: fd.get('code').trim(),
          subject: fd.get('subject').trim(),
          date: fd.get('date'),
          startTime: fd.get('startTime'),
          duration: fd.get('duration').trim(),
          format: fd.get('format').trim(),
          room: fd.get('room').trim(),
          seat: fd.get('seat').trim(),
          note: fd.get('note').trim()
        };
        if (editId) {
          const i = data.exams.findIndex((x) => x.id === editId);
          if (i >= 0) data.exams[i] = rec;
        } else {
          data.exams.push(rec);
        }
        saveData();
        closeModal();
        renderAll();
        showToast(editId ? 'Đã cập nhật lịch thi.' : 'Đã thêm lịch thi.');
      });
    });
  }

  function openGradeModal(editId = null) {
    const item = editId ? data.grades.find((x) => x.id === editId) : null;
    const semOpts = data.semesters
      .map((s) => `<option value="${esc(s)}" ${(item ? item.semester : data.currentSemester) === s ? 'selected' : ''}>${esc(s)}</option>`)
      .join('');
    const html = `
      <form id="grade-form">
        <div class="form-group">
          <label>Tên môn học *</label>
          <input class="form-control" name="subject" required value="${esc(item?.subject || '')}" />
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Mã môn</label>
            <input class="form-control" name="code" value="${esc(item?.code || '')}" />
          </div>
          <div class="form-group">
            <label>Số tín chỉ *</label>
            <input type="number" min="1" max="15" class="form-control" name="credits" required value="${esc(item?.credits ?? 3)}" />
          </div>
        </div>
        <div class="form-group">
          <label>Học kỳ</label>
          <select class="form-control" name="semester">${semOpts}</select>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Điểm quá trình</label>
            <input type="number" step="0.1" min="0" max="10" class="form-control" name="processScore" value="${esc(item?.processScore ?? '')}" />
          </div>
          <div class="form-group">
            <label>Tỷ trọng QT (%)</label>
            <input type="number" min="0" max="100" class="form-control" name="processWeight" value="${esc(item?.processWeight ?? 40)}" />
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Điểm thi cuối kỳ</label>
            <input type="number" step="0.1" min="0" max="10" class="form-control" name="examScore" value="${esc(item?.examScore ?? '')}" />
          </div>
          <div class="form-group">
            <label>Điểm tổng kết (10) *</label>
            <input type="number" step="0.1" min="0" max="10" class="form-control" name="finalScore" required value="${esc(item?.finalScore ?? '')}" />
          </div>
        </div>
        <div class="preview-box" id="grade-preview">Nhập điểm để xem quy đổi chữ &amp; hệ 4.0</div>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" id="modal-cancel">Hủy</button>
          <button type="submit" class="btn-primary">${item ? 'Lưu thay đổi' : 'Thêm điểm'}</button>
        </div>
      </form>
    `;
    openModal(item ? 'Sửa điểm môn học' : 'Thêm điểm môn học', html, (body) => {
      const form = body.querySelector('#grade-form');
      const preview = body.querySelector('#grade-preview');
      const pInput = form.querySelector('[name="processScore"]');
      const wInput = form.querySelector('[name="processWeight"]');
      const eInput = form.querySelector('[name="examScore"]');
      const fInput = form.querySelector('[name="finalScore"]');

      function updatePreview() {
        const val = parseFloat(fInput.value);
        if (isNaN(val)) {
          preview.textContent = 'Nhập điểm để xem quy đổi chữ & hệ 4.0';
          return;
        }
        const { letter, gpa4 } = scoreToLetterAnd4(val);
        preview.innerHTML = `Quy đổi: Điểm tổng <strong>${val.toFixed(1)}</strong> → Điểm chữ <strong>${letter}</strong> • Hệ 4.0: <strong>${gpa4.toFixed(1)}</strong>`;
      }

      function autoCalcFinal() {
        const p = parseFloat(pInput.value);
        const e = parseFloat(eInput.value);
        const w = parseFloat(wInput.value) || 40;
        if (!isNaN(p) && !isNaN(e)) {
          const calc = Math.round(((p * w + e * (100 - w)) / 100) * 10) / 10;
          fInput.value = calc;
          updatePreview();
        }
      }

      [pInput, wInput, eInput].forEach((el) => el.addEventListener('input', autoCalcFinal));
      fInput.addEventListener('input', updatePreview);
      updatePreview();
      body.querySelector('#modal-cancel').addEventListener('click', closeModal);
      const delBtn = body.querySelector('#modal-delete-sch');
      if (delBtn) {
        delBtn.addEventListener('click', () => {
          if (confirm('Xóa buổi học này khỏi thời khóa biểu?')) {
            data.schedules = data.schedules.filter((x) => x.id !== editId);
            saveData();
            closeModal();
            renderAll();
            showToast('Đã xóa buổi học.');
          }
        });
      }

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const rec = {
          id: editId || genId('gr'),
          semester: fd.get('semester'),
          code: fd.get('code').trim(),
          subject: fd.get('subject').trim(),
          credits: Number(fd.get('credits')),
          processScore: fd.get('processScore') !== '' ? Number(fd.get('processScore')) : null,
          examScore: fd.get('examScore') !== '' ? Number(fd.get('examScore')) : null,
          processWeight: Number(fd.get('processWeight') || 40),
          finalScore: Number(fd.get('finalScore'))
        };
        if (editId) {
          const i = data.grades.findIndex((x) => x.id === editId);
          if (i >= 0) data.grades[i] = rec;
        } else {
          data.grades.push(rec);
        }
        saveData();
        closeModal();
        renderAll();
        showToast(editId ? 'Đã cập nhật điểm.' : 'Đã thêm điểm môn học.');
      });
    });
  }

  function openTuitionModal(editId = null) {
    const item = editId ? data.tuition.find((x) => x.id === editId) : null;
    const semOpts = data.semesters
      .map((s) => `<option value="${esc(s)}" ${(item ? item.semester : data.currentSemester) === s ? 'selected' : ''}>${esc(s)}</option>`)
      .join('');
    const html = `
      <form id="tu-form">
        <div class="form-group">
          <label>Nội dung khoản thu *</label>
          <input class="form-control" name="title" required value="${esc(item?.title || '')}" placeholder="Ví dụ: Học phí học kỳ 1" />
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Số tiền (VNĐ) *</label>
            <input type="number" min="0" step="1000" class="form-control" name="amount" required value="${esc(item?.amount ?? '')}" />
          </div>
          <div class="form-group">
            <label>Hạn đóng</label>
            <input type="date" class="form-control" name="dueDate" value="${esc(item?.dueDate || '')}" />
          </div>
        </div>
        <div class="form-group">
          <label>Học kỳ</label>
          <select class="form-control" name="semester">${semOpts}</select>
        </div>
        <label class="check-row">
          <input type="checkbox" name="paid" ${item?.paid ? 'checked' : ''} />
          <span>Đã thanh toán</span>
        </label>
        <div class="form-group">
          <label>Ghi chú</label>
          <textarea class="form-control" name="note">${esc(item?.note || '')}</textarea>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" id="modal-cancel">Hủy</button>
          <button type="submit" class="btn-primary">${item ? 'Lưu thay đổi' : 'Thêm khoản phí'}</button>
        </div>
      </form>
    `;
    openModal(item ? 'Sửa khoản học phí' : 'Thêm khoản học phí', html, (body) => {
      body.querySelector('#modal-cancel').addEventListener('click', closeModal);
      const delBtn = body.querySelector('#modal-delete-sch');
      if (delBtn) {
        delBtn.addEventListener('click', () => {
          if (confirm('Xóa buổi học này khỏi thời khóa biểu?')) {
            data.schedules = data.schedules.filter((x) => x.id !== editId);
            saveData();
            closeModal();
            renderAll();
            showToast('Đã xóa buổi học.');
          }
        });
      }
      body.querySelector('#tu-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const rec = {
          id: editId || genId('tu'),
          title: fd.get('title').trim(),
          amount: Number(fd.get('amount')),
          dueDate: fd.get('dueDate'),
          semester: fd.get('semester'),
          paid: Boolean(e.target.querySelector('[name="paid"]').checked),
          note: fd.get('note').trim()
        };
        if (editId) {
          const i = data.tuition.findIndex((x) => x.id === editId);
          if (i >= 0) data.tuition[i] = rec;
        } else {
          data.tuition.push(rec);
        }
        saveData();
        closeModal();
        renderAll();
        showToast(editId ? 'Đã cập nhật khoản phí.' : 'Đã thêm khoản phí.');
      });
    });
  }

  function openNotifModal(editId = null) {
    const item = editId ? data.notifications.find((x) => x.id === editId) : null;
    const html = `
      <form id="notif-form">
        <div class="form-group">
          <label>Tiêu đề thông báo *</label>
          <input class="form-control" name="title" required value="${esc(item?.title || '')}" placeholder="Ví dụ: Hạn nộp báo cáo đồ án" />
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Phân loại</label>
            <select class="form-control" name="category">
              ${['Học vụ', 'Lịch thi', 'Học phí', 'Nhắc nhở', 'Chung']
                .map((c) => `<option value="${c}" ${(item?.category || 'Nhắc nhở') === c ? 'selected' : ''}>${c}</option>`)
                .join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Ngày</label>
            <input type="date" class="form-control" name="date" required value="${esc(item?.date || toISODate(new Date()))}" />
          </div>
        </div>
        <div class="form-group">
          <label>Nội dung</label>
          <textarea class="form-control" name="content" required>${esc(item?.content || '')}</textarea>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" id="modal-cancel">Hủy</button>
          <button type="submit" class="btn-primary">${item ? 'Lưu thay đổi' : 'Tạo thông báo'}</button>
        </div>
      </form>
    `;
    openModal(item ? 'Sửa thông báo' : 'Tạo thông báo / nhắc nhở', html, (body) => {
      body.querySelector('#modal-cancel').addEventListener('click', closeModal);
      const delBtn = body.querySelector('#modal-delete-sch');
      if (delBtn) {
        delBtn.addEventListener('click', () => {
          if (confirm('Xóa buổi học này khỏi thời khóa biểu?')) {
            data.schedules = data.schedules.filter((x) => x.id !== editId);
            saveData();
            closeModal();
            renderAll();
            showToast('Đã xóa buổi học.');
          }
        });
      }
      body.querySelector('#notif-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const rec = {
          id: editId || genId('nt'),
          title: fd.get('title').trim(),
          category: fd.get('category'),
          date: fd.get('date'),
          content: fd.get('content').trim(),
          read: item ? item.read : false
        };
        if (editId) {
          const i = data.notifications.findIndex((x) => x.id === editId);
          if (i >= 0) data.notifications[i] = rec;
        } else {
          data.notifications.unshift(rec);
        }
        saveData();
        closeModal();
        renderAll();
        showToast(editId ? 'Đã cập nhật thông báo.' : 'Đã tạo thông báo.');
      });
    });
  }

  function openProfileModal() {
    const p = data.profile;
    const html = `
      <form id="profile-form">
        <div class="form-group">
          <label>Họ và tên *</label>
          <input class="form-control" name="name" required value="${esc(p.name)}" />
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>MSSV</label>
            <input class="form-control" name="studentId" value="${esc(p.studentId)}" />
          </div>
          <div class="form-group">
            <label>Lớp</label>
            <input class="form-control" name="className" value="${esc(p.className)}" />
          </div>
        </div>
        <div class="form-group">
          <label>Trường</label>
          <input class="form-control" name="university" value="${esc(p.university)}" />
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Khoa / Viện</label>
            <input class="form-control" name="faculty" value="${esc(p.faculty)}" />
          </div>
          <div class="form-group">
            <label>Ngành</label>
            <input class="form-control" name="major" value="${esc(p.major)}" />
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Khóa học</label>
            <input class="form-control" name="cohort" value="${esc(p.cohort)}" />
          </div>
          <div class="form-group">
            <label>Số điện thoại</label>
            <input class="form-control" name="phone" value="${esc(p.phone)}" />
          </div>
        </div>
        <div class="form-group">
          <label>Email</label>
          <input type="email" class="form-control" name="email" value="${esc(p.email)}" />
        </div>
        <div class="form-group">
          <label>Link ảnh đại diện (tùy chọn)</label>
          <input type="url" class="form-control" name="avatarUrl" value="${esc(p.avatarUrl || '')}" placeholder="https://..." />
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" id="modal-cancel">Hủy</button>
          <button type="submit" class="btn-primary">Lưu hồ sơ</button>
        </div>
      </form>
    `;
    openModal('Chỉnh sửa hồ sơ cá nhân', html, (body) => {
      body.querySelector('#modal-cancel').addEventListener('click', closeModal);
      const delBtn = body.querySelector('#modal-delete-sch');
      if (delBtn) {
        delBtn.addEventListener('click', () => {
          if (confirm('Xóa buổi học này khỏi thời khóa biểu?')) {
            data.schedules = data.schedules.filter((x) => x.id !== editId);
            saveData();
            closeModal();
            renderAll();
            showToast('Đã xóa buổi học.');
          }
        });
      }
      body.querySelector('#profile-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        data.profile = {
          name: fd.get('name').trim(),
          studentId: fd.get('studentId').trim(),
          className: fd.get('className').trim(),
          university: fd.get('university').trim(),
          faculty: fd.get('faculty').trim(),
          major: fd.get('major').trim(),
          cohort: fd.get('cohort').trim(),
          phone: fd.get('phone').trim(),
          email: fd.get('email').trim(),
          avatarUrl: fd.get('avatarUrl').trim()
        };
        saveData();
        closeModal();
        renderAll();
        showToast('Đã lưu hồ sơ cá nhân.');
      });
    });
  }

  function openSemesterModal() {
    function renderBody(body) {
      const listHtml = data.semesters
        .map(
          (s) => `
          <div class="semester-item-row ${s === data.currentSemester ? 'current' : ''}">
            <strong>${esc(s)}</strong>
            <div style="display:flex;gap:6px;">
              ${s === data.currentSemester
                ? `<span class="badge badge-blue">Mặc định</span>`
                : `<button class="btn-act edit" data-set-sem="${esc(s)}">Chọn</button>`}
              ${data.semesters.length > 1
                ? `<button class="btn-act danger" data-del-sem="${esc(s)}">Xóa</button>`
                : ''}
            </div>
          </div>
        `
        )
        .join('');

      body.innerHTML = `
        <form id="sem-add-form" style="display:flex;gap:8px;margin-bottom:14px;">
          <input class="form-control" name="newSem" required placeholder="VD: HK2 (2026-2027)" />
          <button type="submit" class="btn-primary" style="flex:0 0 auto;padding:9px 14px;">Thêm</button>
        </form>
        <div>${listHtml}</div>
      `;

      body.querySelector('#sem-add-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const val = new FormData(e.target).get('newSem').trim();
        if (!val) return;
        if (data.semesters.includes(val)) {
          showToast('Học kỳ này đã tồn tại.');
          return;
        }
        data.semesters.push(val);
        data.currentSemester = val;
        state.schSemester = val;
        state.examSemester = val;
        saveData();
        renderAll();
        renderBody(body);
        showToast(`Đã thêm học kỳ "${val}".`);
      });

      body.querySelectorAll('[data-set-sem]').forEach((btn) =>
        btn.addEventListener('click', () => {
          data.currentSemester = btn.dataset.setSem;
          state.schSemester = data.currentSemester;
          state.examSemester = data.currentSemester;
          saveData();
          renderAll();
          renderBody(body);
          showToast(`Đã chọn "${data.currentSemester}" làm học kỳ hiện tại.`);
        })
      );

      body.querySelectorAll('[data-del-sem]').forEach((btn) =>
        btn.addEventListener('click', () => {
          const target = btn.dataset.delSem;
          if (!confirm(`Xóa học kỳ "${target}" khỏi danh sách?`)) return;
          data.semesters = data.semesters.filter((x) => x !== target);
          if (data.currentSemester === target) data.currentSemester = data.semesters[0];
          saveData();
          renderAll();
          renderBody(body);
        })
      );
    }

    openModal('Quản lý học kỳ', '', renderBody);
  }

  // ==================== NHẬP LỊCH NHANH TỪ TRANG CTUET ====================
  function dmyToIso(dmy) {
    const m = String(dmy || '').match(/(\d{2})\/(\d{2})\/(\d{4})/);
    if (!m) return '';
    return `${m[3]}-${m[2]}-${m[1]}`;
  }

  function parseCtuetBlockText(text, fallbackDate, extraHint = '') {
    const lines = String(text || '')
      .replace(/\r/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return null;

    const fullText = lines.join('\n');
    const tietMatch = fullText.match(/Tiết\s*:\s*(\d+)\s*(?:-\s*(\d+))?/i);
    if (!tietMatch) return null;

    const startPeriod = Number(tietMatch[1]);
    const endPeriod = tietMatch[2] ? Number(tietMatch[2]) : startPeriod;
    const range = getTimeRangeForPeriods(startPeriod, endPeriod);

    const roomMatch = fullText.match(/Phòng\s*:\s*([\s\S]*?)(?=\s*(?:GV|Giảng\s*viên|Ghi\s*chú|Nhóm|Link|Tiết)\s*:|\n|$)/i);
    const gvMatch = fullText.match(/(?:GV|Giảng\s*viên)\s*:\s*([\s\S]*?)(?=\s*(?:Phòng|Tiết|Ghi\s*chú|Nhóm|Link)\s*:|\n|$)/i);

    // Dòng đầu tiên thường là "Tên môn" + mã lớp HP (VD: Kỹ thuật pin mặt trờiKTNL2311 - 010100277401)
    let firstLine = lines.find((l) => !/^(Tiết|Phòng|GV|Giảng viên|Ghi chú|Nhóm|Link)\s*:/i.test(l)) || lines[0];
    let subject = firstLine;
    let code = '';

    const codeMatch = firstLine.match(/^(.*?)\s*([A-ZÀ-Ỹa-z0-9]{2,}\d+[A-Z0-9]*\s*-\s*(\d{6,}))\s*$/);
    if (codeMatch) {
      subject = codeMatch[1].trim();
      code = codeMatch[3].trim();
    } else {
      const altCode = fullText.match(/-\s*(\d{8,})/);
      if (altCode) code = altCode[1].trim();
      subject = subject.replace(/\s*[A-Z]{2,}\d+[A-Z0-9]*\s*-\s*\d{6,}.*$/, '').trim();
    }
    if (!subject) return null;

    const combinedHint = `${extraHint} ${fullText}`.toLowerCase();
    let kind = 'study';
    let type = 'Lý thuyết';
    if (/lịch thi|thi\s+kết\s+thúc|color-lich-thi|bg-exam|f5a623/i.test(combinedHint)) {
      kind = 'exam';
    } else if (/trực tuyến|online|teams|zoom|google meet/i.test(combinedHint)) {
      type = 'Trực tuyến';
    } else if (/thực hành|\(th\)|lab/i.test(combinedHint)) {
      type = 'Thực hành';
    }

    return {
      selected: true,
      kind,
      type,
      subject,
      code,
      specificDate: fallbackDate || toISODate(state.selectedDate),
      startPeriod,
      endPeriod,
      startTime: range.startTime,
      endTime: range.endTime,
      room: roomMatch ? roomMatch[1].trim() : '',
      teacher: gvMatch ? gvMatch[1].trim() : '',
      note: ''
    };
  }

  function parseCtuetHtml(html) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const tables = Array.from(doc.querySelectorAll('table'));
    const results = [];

    for (const table of tables) {
      const rows = Array.from(table.querySelectorAll('tr'));
      if (rows.length < 2) continue;

      // Tìm dòng tiêu đề chứa các ngày dd/mm/yyyy
      let colDates = [];
      let headerIdx = -1;
      for (let r = 0; r < rows.length; r++) {
        const cells = Array.from(rows[r].querySelectorAll('th, td'));
        const datesInRow = cells.map((c) => dmyToIso(c.textContent));
        if (datesInRow.filter(Boolean).length >= 5) {
          colDates = datesInRow;
          headerIdx = r;
          break;
        }
      }
      if (headerIdx < 0) continue;

      for (let r = headerIdx + 1; r < rows.length; r++) {
        const cells = Array.from(rows[r].querySelectorAll('td, th'));
        if (cells.length < 2) continue;
        // Cột 0 là Ca học (Sáng/Chiều/Tối), các cột sau ứng với từng ngày
        for (let c = 1; c < cells.length; c++) {
          const cell = cells[c];
          const dateIso = colDates[c] || '';
          const blocks = Array.from(cell.querySelectorAll('.content, .item, [class*="lich"], [class*="color"]'));
          if (blocks.length > 0) {
            blocks.forEach((b) => {
              const raw = (b.innerText || b.textContent || '').trim();
              if (!/Tiết\s*:/i.test(raw)) return;
              // Tránh trùng nếu node cha & con cùng match
              if (blocks.some((other) => other !== b && other.contains(b))) return;
              const parsed = parseCtuetBlockText(raw, dateIso, `${b.className} ${b.getAttribute('style') || ''}`);
              if (parsed) results.push(parsed);
            });
          } else {
            const raw = (cell.innerText || cell.textContent || '').trim();
            if (/Tiết\s*:/i.test(raw)) {
              const parsed = parseCtuetBlockText(raw, dateIso, `${cell.className} ${cell.getAttribute('style') || ''}`);
              if (parsed) results.push(parsed);
            }
          }
        }
      }
      if (results.length > 0) return { items: results, dates: colDates.filter(Boolean), mode: 'html' };
    }
    return null;
  }

  function parseCtuetPlainText(text) {
    const cleaned = String(text || '').replace(/\r/g, '\n');
    const allDates = [];
    const dateRegex = /(\d{2}\/\d{2}\/\d{4})/g;
    let dm;
    while ((dm = dateRegex.exec(cleaned)) !== null) {
      const iso = dmyToIso(dm[1]);
      if (iso && !allDates.includes(iso)) allDates.push(iso);
    }

    const lines = cleaned.split('\n').map((l) => l.trim()).filter(Boolean);
    const items = [];
    const skipLine = /^(Tất cả|Ca học|Sáng|Chiều|Tối|Thứ\s*\d|Chủ nhật|Lịch học|Lịch thi|Lịch tạm|Lưu ý|ĐĂNG KÝ|THÔNG TIN|HỌC TẬP|HỌC PHÍ|Trang chủ|Tin tức)/i;

    for (let i = 0; i < lines.length; i++) {
      if (!/^Tiết\s*:/i.test(lines[i])) continue;
      // Tìm dòng tiêu đề môn học ngay trước dòng "Tiết:"
      let titleLine = '';
      for (let back = i - 1; back >= Math.max(0, i - 3); back--) {
        if (!skipLine.test(lines[back]) && !/^(Phòng|GV|Giảng viên)\s*:/i.test(lines[back])) {
          titleLine = lines[back];
          break;
        }
      }
      const chunk = [titleLine, lines[i]];
      for (let fwd = i + 1; fwd < Math.min(lines.length, i + 4); fwd++) {
        if (/^(Phòng|GV|Giảng viên)\s*:/i.test(lines[fwd])) {
          chunk.push(lines[fwd]);
        } else {
          break;
        }
      }
      const parsed = parseCtuetBlockText(chunk.join('\n'), allDates[0] || toISODate(state.selectedDate));
      if (parsed) items.push(parsed);
    }

    return { items, dates: allDates, mode: 'text' };
  }

  function openCtuetImportModal() {
    let parsedItems = [];
    let availableDates = [];
    let parseMode = 'text';

    const html = `
      <p style="font-size:12.5px;color:#4b5563;margin-bottom:8px;">
        Mở <b>sinhvien.ctuet.edu.vn/lich-theo-tuan.html</b> → bôi đen &amp; <b>Copy bảng lịch</b> (Ctrl+C) → dán (Ctrl+V) vào khung bên dưới:
      </p>
      <div
        id="ctuet-paste-box"
        class="ctuet-paste-box"
        contenteditable="true"
        data-placeholder="Chạm vào đây rồi dán (Ctrl+V) bảng lịch từ trang CTUET..."
      ></div>
      <div id="ctuet-parse-status" class="muted-sm" style="margin-bottom:10px;"></div>
      <div id="ctuet-preview-list" style="max-height:260px;overflow-y:auto;"></div>
      <div class="modal-actions">
        <button type="button" class="btn-secondary" id="modal-cancel">Đóng</button>
        <button type="button" class="btn-primary" id="ctuet-save-btn" style="background:var(--theme);" disabled>Lưu vào TwoUni</button>
      </div>
    `;

    openModal('Nhập lịch từ trang CTUET', html, (body) => {
      const box = body.querySelector('#ctuet-paste-box');
      const statusEl = body.querySelector('#ctuet-parse-status');
      const previewEl = body.querySelector('#ctuet-preview-list');
      const saveBtn = body.querySelector('#ctuet-save-btn');

      body.querySelector('#modal-cancel').addEventListener('click', closeModal);

      function renderPreview() {
        if (parsedItems.length === 0) {
          previewEl.innerHTML = '';
          saveBtn.disabled = true;
          saveBtn.textContent = 'Lưu vào TwoUni';
          return;
        }
        const selectedCount = parsedItems.filter((x) => x.selected).length;
        saveBtn.disabled = selectedCount === 0;
        saveBtn.textContent = `Lưu ${selectedCount} buổi vào TwoUni`;

        const dateWarning = parseMode === 'text'
          ? '⚠️ Bạn đang dán văn bản thuần (mất cột Thứ). Hãy chọn lại đúng ngày cho từng môn bên dưới!'
          : `✅ Đã đọc chính xác bảng HTML CTUET (${parsedItems.length} buổi, tự khớp đúng Thứ & Ngày).`;
        statusEl.textContent = dateWarning;

        previewEl.innerHTML = parsedItems
          .map((item, idx) => {
            const dow = item.specificDate ? dayNameShortComma(parseISODate(item.specificDate).getDay()) : '';
            const dayOpts = availableDates.length
              ? availableDates
                  .map((iso) => {
                    const dd = parseISODate(iso);
                    const lbl = `${dayNameShortComma(dd.getDay())} ${formatShortDate(dd)}`;
                    return `<option value="${iso}" ${iso === item.specificDate ? 'selected' : ''}>${lbl}</option>`;
                  })
                  .join('')
              : '';
            return `
              <div class="ctuet-preview-item ${item.kind === 'exam' ? 'is-exam' : ''}">
                <div class="ctuet-preview-head">
                  <label>
                    <input type="checkbox" data-ctuet-chk="${idx}" ${item.selected ? 'checked' : ''} />
                    <span>${esc(item.subject)}</span>
                  </label>
                  <span class="badge ${item.kind === 'exam' ? 'badge-red' : 'badge-green'}">${item.kind === 'exam' ? 'Thi' : item.type}</span>
                </div>
                <div class="ctuet-preview-meta">
                  Tiết ${item.startPeriod} - ${item.endPeriod} (${item.startTime} - ${item.endTime}) • Phòng ${esc(item.room || '---')}<br/>
                  ${item.teacher ? `GV: ${esc(item.teacher)} • ` : ''}Mã HP: ${esc(item.code || '---')}
                </div>
                <div class="ctuet-preview-date-row">
                  <span style="color:#6b7280;">Ngày:</span>
                  ${availableDates.length && parseMode === 'text'
                    ? `<select data-ctuet-date="${idx}">${dayOpts}</select>`
                    : `<input type="date" data-ctuet-date="${idx}" value="${esc(item.specificDate)}" />`}
                  <span style="color:#6b7280;font-size:11.5px;">${esc(dow)}</span>
                </div>
              </div>
            `;
          })
          .join('');

        previewEl.querySelectorAll('[data-ctuet-chk]').forEach((chk) => {
          chk.addEventListener('change', () => {
            parsedItems[Number(chk.dataset.ctuetChk)].selected = chk.checked;
            const cnt = parsedItems.filter((x) => x.selected).length;
            saveBtn.disabled = cnt === 0;
            saveBtn.textContent = `Lưu ${cnt} buổi vào TwoUni`;
          });
        });

        previewEl.querySelectorAll('[data-ctuet-date]').forEach((inp) => {
          inp.addEventListener('change', () => {
            parsedItems[Number(inp.dataset.ctuetDate)].specificDate = inp.value;
            renderPreview();
          });
        });
      }

      function handleContent(rawHtml, rawText) {
        let res = null;
        if (rawHtml && /<table/i.test(rawHtml)) {
          res = parseCtuetHtml(rawHtml);
        }
        if (!res || res.items.length === 0) {
          res = parseCtuetPlainText(rawText);
        }
        parsedItems = res.items || [];
        availableDates = res.dates || [];
        parseMode = res.mode || 'text';
        if (parsedItems.length === 0) {
          statusEl.textContent = 'Chưa nhận diện được lịch học. Hãy đảm bảo đoạn dán có dòng "Tiết: ... - ...".';
        }
        renderPreview();
      }

      box.addEventListener('paste', (e) => {
        const htmlData = e.clipboardData ? e.clipboardData.getData('text/html') : '';
        const textData = e.clipboardData ? e.clipboardData.getData('text/plain') : '';
        setTimeout(() => {
          handleContent(htmlData || box.innerHTML, textData || box.innerText);
        }, 0);
      });

      box.addEventListener('input', () => {
        if (!box.innerText.trim()) {
          parsedItems = [];
          statusEl.textContent = '';
          renderPreview();
        }
      });

      saveBtn.addEventListener('click', () => {
        let added = 0;
        let skipped = 0;
        parsedItems
          .filter((x) => x.selected)
          .forEach((item) => {
            const dObj = parseISODate(item.specificDate) || new Date();
            if (item.kind === 'exam') {
              const dup = data.exams.some(
                (ex) => ex.date === item.specificDate && ex.subject === item.subject && ex.startTime === item.startTime
              );
              if (dup) {
                skipped++;
                return;
              }
              data.exams.push({
                id: genId('ex'),
                semester: data.currentSemester,
                code: item.code,
                subject: item.subject,
                date: item.specificDate,
                startTime: item.startTime,
                duration: '90 phút',
                format: 'Thi kết thúc',
                room: item.room,
                seat: '',
                note: item.note
              });
              added++;
            } else {
              const dup = data.schedules.some(
                (s) =>
                  !s.repeatWeekly &&
                  s.specificDate === item.specificDate &&
                  s.subject === item.subject &&
                  Number(s.startPeriod) === Number(item.startPeriod)
              );
              if (dup) {
                skipped++;
                return;
              }
              data.schedules.push({
                id: genId('sch'),
                semester: data.currentSemester,
                code: item.code,
                subject: item.subject,
                type: item.type,
                repeatWeekly: false,
                dayOfWeek: dObj.getDay(),
                specificDate: item.specificDate,
                startPeriod: item.startPeriod,
                endPeriod: item.endPeriod,
                startTime: item.startTime,
                endTime: item.endTime,
                room: item.room,
                teacher: item.teacher,
                note: item.note
              });
              added++;
            }
          });

        if (added > 0 && parsedItems[0] && parsedItems[0].specificDate) {
          const firstD = parseISODate(parsedItems[0].specificDate);
          if (firstD) {
            state.selectedDate = firstD;
            state.weekStart = getMonday(firstD);
          }
        }
        saveData();
        closeModal();
        switchView('schedule');
        showToast(
          skipped > 0
            ? `Đã nhập ${added} buổi (bỏ qua ${skipped} buổi trùng).`
            : `Đã nhập thành công ${added} buổi từ CTUET!`
        );
      });
    });
  }

  // ==================== KIỂM TRA CẬP NHẬT TỪ GITHUB RELEASES ====================
  function compareVersions(a, b) {
    const pa = String(a || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
    const pb = String(b || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
      const na = pa[i] || 0;
      const nb = pb[i] || 0;
      if (na > nb) return 1;
      if (na < nb) return -1;
    }
    return 0;
  }

  async function checkForUpdates(manual = false) {
    try {
      const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store'
      });
      if (!res.ok) {
        if (manual) {
          showToast(res.status === 404 ? 'Chưa có bản Release nào trên GitHub.' : 'Không thể kiểm tra cập nhật lúc này.');
        }
        return;
      }
      const rel = await res.json();
      const latestTag = String(rel.tag_name || '').trim();
      const latestVer = latestTag.replace(/^v/i, '');

      if (!latestVer || compareVersions(latestVer, APP_VERSION) <= 0) {
        if (manual) showToast(`Bạn đang dùng phiên bản mới nhất (v${APP_VERSION})!`);
        return;
      }

      const apkAsset = Array.isArray(rel.assets)
        ? rel.assets.find((a) => String(a.name || '').toLowerCase().endsWith('.apk'))
        : null;
      const downloadUrl = apkAsset ? apkAsset.browser_download_url : rel.html_url;
      const notes = String(rel.body || 'Có bản cập nhật mới với cải tiến và sửa lỗi.').trim();

      const html = `
        <div class="preview-box" style="background:var(--theme-soft);color:var(--theme);text-align:center;">
          Đã có phiên bản mới: <strong>v${esc(latestVer)}</strong><br/>
          <span style="font-size:12px;color:#4b5563;">(Phiên bản hiện tại: v${APP_VERSION})</span>
        </div>
        <div class="item-note" style="margin-bottom:14px;white-space:pre-line;font-size:13px;">${esc(notes)}</div>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" id="upd-later">Để sau</button>
          <a class="btn-primary" id="upd-download" href="${esc(downloadUrl)}" target="_blank" rel="noopener" style="background:var(--theme);text-align:center;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;">Tải TwoUni.apk</a>
        </div>
      `;

      openModal('Có bản cập nhật mới!', html, (body) => {
        body.querySelector('#upd-later').addEventListener('click', closeModal);
      });
    } catch (e) {
      if (manual) showToast('Không có kết nối mạng để kiểm tra cập nhật.');
    }
  }

  // ==================== SAO LƯU & KHÔI PHỤC ====================
  function exportJSON() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `oneuni-backup-${toISODate(new Date())}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Đã xuất file sao lưu JSON.');
  }

  function importJSON(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));

        // Nếu là file trích xuất riêng từ trang CTUET thì gộp lịch (không ghi đè hồ sơ/điểm/học phí)
        if (parsed && parsed.type === 'twouni-ctuet-export') {
          let added = 0;
          let skipped = 0;

          (parsed.schedules || []).forEach((s) => {
            // Tự tách nếu file JSON cũ bị dính "GV: ..." vào trong trường room
            let room = String(s.room || '').trim();
            let teacher = String(s.teacher || '').trim();
            const stuckGv = room.match(/^(.*?)\s*(?:GV|Giảng\s*viên)\s*:\s*(.+)$/i);
            if (stuckGv) {
              room = stuckGv[1].trim();
              if (!teacher) teacher = stuckGv[2].trim();
            }

            const dup = data.schedules.some(
              (x) =>
                !x.repeatWeekly &&
                x.specificDate === s.specificDate &&
                x.subject === s.subject &&
                Number(x.startPeriod) === Number(s.startPeriod)
            );
            if (dup) {
              skipped++;
              return;
            }
            data.schedules.push({
              ...s,
              room,
              teacher,
              id: s.id || genId('sch'),
              semester: s.semester || data.currentSemester
            });
            added++;
          });

          (parsed.exams || []).forEach((ex) => {
            const dup = data.exams.some(
              (x) => x.date === ex.date && x.subject === ex.subject && x.startTime === ex.startTime
            );
            if (dup) {
              skipped++;
              return;
            }
            data.exams.push({
              ...ex,
              id: ex.id || genId('ex'),
              semester: ex.semester || data.currentSemester
            });
            added++;
          });

          if (parsed.weekStart) {
            const wd = parseISODate(parsed.weekStart);
            if (wd) {
              state.selectedDate = wd;
              state.weekStart = getMonday(wd);
            }
          }

          saveData();
          switchView('schedule');
          showToast(
            skipped > 0
              ? `Đã gộp ${added} lịch CTUET (bỏ qua ${skipped} lịch trùng).`
              : `Đã nhập thành công ${added} lịch từ file JSON CTUET!`
          );
          return;
        }

        // Mặc định: khôi phục bản sao lưu đầy đủ của TwoUni
        data = normalizeData(parsed);
        applyTheme(data.themeColor || '#133A7C');
        state.schSemester = data.currentSemester;
        state.examSemester = data.currentSemester;
        saveData();
        renderAll();
        showToast('Khôi phục dữ liệu thành công!');
      } catch (e) {
        showToast('File JSON không hợp lệ.');
      }
    };
    reader.readAsText(file);
  }

  // ==================== GẮN SỰ KIỆN ====================
  function bindEvents() {
    // Bottom nav & data-goto
    $$('.nav-item').forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.tab)));

    document.body.addEventListener('click', (e) => {
      const gotoBtn = e.target.closest('[data-goto]');
      if (gotoBtn) {
        switchView(gotoBtn.dataset.goto);
        return;
      }

      const pickMonthDate = e.target.closest('[data-pick-month-date]');
      if (pickMonthDate) {
        const iso = pickMonthDate.dataset.pickMonthDate;
        state.selectedDate = parseISODate(iso);
        renderSchedule();
        const anchor = document.querySelector(`[data-day-anchor="${iso}"]`);
        if (anchor) {
          const stickyEl = document.querySelector('.oneuni-sticky-top');
          const offset = stickyEl ? stickyEl.offsetHeight : 120;
          const y = anchor.getBoundingClientRect().top + window.scrollY - offset - 8;
          window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
        }
        return;
      }

      const pickWeekDate = e.target.closest('[data-pick-week-date]');
      if (pickWeekDate) {
        const iso = pickWeekDate.dataset.pickWeekDate;
        state.selectedDate = parseISODate(iso);
        renderSchedule();
        const anchor = document.querySelector(`[data-day-anchor="${iso}"]`);
        if (anchor) {
          const stickyEl = document.querySelector('.oneuni-sticky-top');
          const offset = stickyEl ? stickyEl.offsetHeight : 120;
          const y = anchor.getBoundingClientRect().top + window.scrollY - offset - 8;
          window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
        }
        return;
      }

      const pickDate = e.target.closest('[data-pick-date]');
      if (pickDate) {
        state.selectedDate = parseISODate(pickDate.dataset.pickDate);
        renderSchedule();
        return;
      }

      const showTimeBtn = e.target.closest('[data-show-time]');
      if (showTimeBtn) {
        e.stopPropagation();
        showToast(showTimeBtn.dataset.showTime);
        return;
      }

      // CRUD Attendance
      const editAtt = e.target.closest('[data-edit-att]');
      if (editAtt) return openAttendanceModal(editAtt.dataset.editAtt);

      // CRUD Schedule
      const editSch = e.target.closest('[data-edit-sch]');
      if (editSch) return openScheduleModal(editSch.dataset.editSch);
      const delSch = e.target.closest('[data-del-sch]');
      if (delSch) {
        if (confirm('Xóa buổi học này khỏi thời khóa biểu?')) {
          data.schedules = data.schedules.filter((x) => x.id !== delSch.dataset.delSch);
          saveData();
          renderAll();
          showToast('Đã xóa buổi học.');
        }
        return;
      }

      // CRUD Exam
      const editEx = e.target.closest('[data-edit-exam]');
      if (editEx) return openExamModal(editEx.dataset.editExam);
      const delEx = e.target.closest('[data-del-exam]');
      if (delEx) {
        if (confirm('Xóa lịch thi này?')) {
          data.exams = data.exams.filter((x) => x.id !== delEx.dataset.delExam);
          saveData();
          renderAll();
          showToast('Đã xóa lịch thi.');
        }
        return;
      }

      // CRUD Grade
      const editGr = e.target.closest('[data-edit-grade]');
      if (editGr) return openGradeModal(editGr.dataset.editGrade);
      const delGr = e.target.closest('[data-del-grade]');
      if (delGr) {
        if (confirm('Xóa điểm môn học này?')) {
          data.grades = data.grades.filter((x) => x.id !== delGr.dataset.delGrade);
          saveData();
          renderAll();
          showToast('Đã xóa điểm môn học.');
        }
        return;
      }

      // CRUD Tuition
      const togTu = e.target.closest('[data-toggle-tuition]');
      if (togTu) {
        const item = data.tuition.find((x) => x.id === togTu.dataset.toggleTuition);
        if (item) {
          item.paid = !item.paid;
          saveData();
          renderAll();
          showToast(item.paid ? 'Đã đánh dấu đã đóng.' : 'Đã chuyển về chưa đóng.');
        }
        return;
      }
      const editTu = e.target.closest('[data-edit-tuition]');
      if (editTu) return openTuitionModal(editTu.dataset.editTuition);
      const delTu = e.target.closest('[data-del-tuition]');
      if (delTu) {
        if (confirm('Xóa khoản học phí này?')) {
          data.tuition = data.tuition.filter((x) => x.id !== delTu.dataset.delTuition);
          saveData();
          renderAll();
          showToast('Đã xóa khoản phí.');
        }
        return;
      }

      // CRUD Notification
      const togNt = e.target.closest('[data-toggle-notif]');
      if (togNt) {
        const item = data.notifications.find((x) => x.id === togNt.dataset.toggleNotif);
        if (item) {
          item.read = !item.read;
          saveData();
          renderAll();
        }
        return;
      }
      const editNt = e.target.closest('[data-edit-notif]');
      if (editNt) return openNotifModal(editNt.dataset.editNotif);
      const delNt = e.target.closest('[data-del-notif]');
      if (delNt) {
        if (confirm('Xóa thông báo này?')) {
          data.notifications = data.notifications.filter((x) => x.id !== delNt.dataset.delNotif);
          saveData();
          renderAll();
          showToast('Đã xóa thông báo.');
        }
      }
    });

    // Modal close
    $('#modal-close').addEventListener('click', closeModal);
    $('#modal-overlay').addEventListener('click', (e) => {
      if (e.target.id === 'modal-overlay') closeModal();
    });

    // Home actions
    $('#btn-home-add').addEventListener('click', () => openScheduleModal());
    $('#btn-home-bell').addEventListener('click', () => switchView('notifications'));
    $('#btn-home-edit-profile').addEventListener('click', openProfileModal);
    $('#quick-add-schedule').addEventListener('click', () => openScheduleModal());
    $('#quick-open-semesters').addEventListener('click', openSemesterModal);
    $('#btn-home-change-semester').addEventListener('click', openSemesterModal);

    // Schedule controls (giao diện OneUni tùy chỉnh màu)
    $('#btn-schedule-menu').addEventListener('click', openScheduleMenuModal);
    $('#btn-pick-date-dropdown').addEventListener('click', () => {
      if (state.schMode === 'week') {
        openWeekPickerModal();
        return;
      }
      if (state.schMode === 'month') {
        openMonthPickerModal();
        return;
      }
      const picker = $('#hidden-date-picker');
      if (typeof picker.showPicker === 'function') {
        picker.showPicker();
      } else {
        picker.click();
      }
    });
    $('#hidden-date-picker').addEventListener('change', (e) => {
      const parsed = parseISODate(e.target.value);
      if (!parsed) return;
      state.selectedDate = parsed;
      state.weekStart = getMonday(parsed);
      renderSchedule();
    });
    $$('[data-sch-mode]').forEach((b) =>
      b.addEventListener('click', () => {
        state.schMode = b.dataset.schMode;
        window.scrollTo({ top: 0, behavior: 'instant' });
        renderSchedule();
      })
    );
    $('#btn-scroll-top').addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    window.addEventListener('scroll', updateWeekScrollUI, { passive: true });

    // Attendance controls
    $('#btn-add-attendance').addEventListener('click', () => openAttendanceModal());
    $('#att-status-filter').addEventListener('change', (e) => {
      state.attFilter = e.target.value;
      renderAttendance();
    });

    // Exam controls
    $('#btn-add-exam').addEventListener('click', () => openExamModal());
    $('#exam-semester-filter').addEventListener('change', (e) => {
      state.examSemester = e.target.value;
      renderExams();
    });
    $('#exam-status-filter').addEventListener('change', (e) => {
      state.examStatus = e.target.value;
      renderExams();
    });

    // Grade controls
    $('#btn-add-grade').addEventListener('click', () => openGradeModal());
    $('#grade-semester-filter').addEventListener('change', (e) => {
      state.gradeSemester = e.target.value;
      renderGrades();
    });
    $('#btn-edit-conduct').addEventListener('click', () => {
      const sem = state.gradeSemester === 'all' ? data.currentSemester : state.gradeSemester;
      const cur = data.conductScores[sem] ?? '';
      const val = prompt(`Nhập điểm rèn luyện (0-100) cho ${sem}:`, cur);
      if (val === null) return;
      const num = Number(val);
      if (isNaN(num) || num < 0 || num > 100) {
        showToast('Vui lòng nhập số từ 0 đến 100.');
        return;
      }
      data.conductScores[sem] = num;
      saveData();
      renderGrades();
      showToast('Đã lưu điểm rèn luyện.');
    });

    // Tuition controls
    $('#btn-add-tuition').addEventListener('click', () => openTuitionModal());
    $('#tuition-semester-filter').addEventListener('change', (e) => {
      state.tuitionSemester = e.target.value;
      renderTuition();
    });
    $('#tuition-status-filter').addEventListener('change', (e) => {
      state.tuitionStatus = e.target.value;
      renderTuition();
    });

    // Notification controls
    $('#btn-add-notif').addEventListener('click', () => openNotifModal());
    $$('[data-notif-filter]').forEach((c) =>
      c.addEventListener('click', () => {
        state.notifFilter = c.dataset.notifFilter;
        renderNotifications();
      })
    );
    $('#btn-mark-all-read').addEventListener('click', () => {
      data.notifications.forEach((n) => (n.read = true));
      saveData();
      renderAll();
      showToast('Đã đánh dấu đọc tất cả thông báo.');
    });

    // Profile & Backup
    $('#btn-profile-edit').addEventListener('click', openProfileModal);
    $('#btn-manage-semesters').addEventListener('click', openSemesterModal);
    const themeBtn = $('#btn-open-theme');
    if (themeBtn) themeBtn.addEventListener('click', openThemeModal);
    $('#btn-export-json').addEventListener('click', exportJSON);
    const ctuetProfileBtn = $('#btn-import-ctuet-profile');
    if (ctuetProfileBtn) ctuetProfileBtn.addEventListener('click', openCtuetImportModal);
    $('#btn-import-json').addEventListener('click', () => $('#import-file-input').click());
    $('#import-file-input').addEventListener('change', (e) => {
      importJSON(e.target.files[0]);
      e.target.value = '';
    });
    $('#btn-reset-demo').addEventListener('click', () => {
      if (!confirm('Nạp lại dữ liệu mẫu? Dữ liệu hiện tại sẽ bị thay thế.')) return;
      data = window.getDefaultData();
      state.schSemester = data.currentSemester;
      state.examSemester = data.currentSemester;
      saveData();
      renderAll();
      showToast('Đã nạp lại dữ liệu mẫu.');
    });
    const checkUpdBtn = $('#btn-check-update');
    if (checkUpdBtn) {
      checkUpdBtn.addEventListener('click', () => {
        showToast('Đang kiểm tra bản cập nhật...');
        checkForUpdates(true);
      });
    }
    $('#btn-clear-schedules').addEventListener('click', () => {
      if (!confirm('Bạn chắc chắn muốn xóa toàn bộ lịch học và lịch thi? (Hồ sơ, điểm số, học phí vẫn được giữ nguyên.)')) return;
      data.schedules = [];
      data.exams = [];
      saveData();
      renderAll();
      showToast('Đã xóa toàn bộ lịch học và lịch thi.');
    });
    $('#btn-clear-all').addEventListener('click', () => {
      if (!confirm('Bạn chắc chắn muốn xóa toàn bộ lịch học, lịch thi, điểm số và thông báo?')) return;
      data.schedules = [];
      data.exams = [];
      data.grades = [];
      data.tuition = [];
      data.notifications = [];
      data.conductScores = {};
      saveData();
      renderAll();
      showToast('Đã xóa toàn bộ dữ liệu.');
    });
  }

  // ==================== PWA INSTALL & SERVICE WORKER ====================
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    const btn = $('#btn-pwa-install');
    if (btn) btn.classList.remove('hidden');
  });

  const installBtn = $('#btn-pwa-install');
  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      installBtn.classList.add('hidden');
    });
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  // Khởi chạy
  applyTheme(data.themeColor || '#133A7C');
  bindEvents();
  renderAll();

  // Tự động kiểm tra bản cập nhật mới từ GitHub Releases sau khi mở app
  setTimeout(() => checkForUpdates(false), 2500);
})();
