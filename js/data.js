// Dữ liệu mặc định (mẫu) để ứng dụng có thể hiển thị ngay khi mở lần đầu.
// Toàn bộ dữ liệu có thể chỉnh sửa, thêm, xóa hoặc đặt lại trong mục Cá nhân.

(function () {
  function formatDateOffset(daysOffset) {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  window.ONEUNI_STORAGE_KEY = 'oneuni_personal_data_v1';

  window.getDefaultData = function getDefaultData() {
    return {
      profile: {
        name: 'Nguyễn Minh Anh',
        studentId: '22010456',
        university: 'Trường Đại học Mẫu (Cá nhân)',
        faculty: 'Công nghệ Thông tin',
        major: 'Kỹ thuật Phần mềm',
        className: 'D22CNPM01',
        cohort: '2022 - 2026',
        email: 'minhanh@example.edu.vn',
        phone: '0901 234 567',
        avatarUrl: ''
      },
      semesters: [
        'HK1 (2025-2026)',
        'HK2 (2025-2026)',
        'HK1 (2026-2027)'
      ],
      currentSemester: 'HK1 (2026-2027)',
      schedules: [
        {
          id: 'sch-1',
          semester: 'HK1 (2026-2027)',
          code: 'IT301',
          subject: 'Lập trình Di động',
          type: 'Lý thuyết',
          repeatWeekly: true,
          dayOfWeek: 1, // Thứ 2
          specificDate: '',
          startPeriod: 1,
          endPeriod: 3,
          startTime: '07:00',
          endTime: '09:30',
          room: 'B2-304',
          teacher: 'TS. Trần Quốc Huy',
          note: 'Mang laptop để xem demo'
        },
        {
          id: 'sch-2',
          semester: 'HK1 (2026-2027)',
          code: 'IT301TH',
          subject: 'Lập trình Di động (TH)',
          type: 'Thực hành',
          repeatWeekly: true,
          dayOfWeek: 3, // Thứ 4
          specificDate: '',
          startPeriod: 7,
          endPeriod: 9,
          startTime: '13:00',
          endTime: '15:30',
          room: 'LAB-A402',
          teacher: 'ThS. Lê Hoàng Nam',
          note: 'Nộp bài lab trước 16:00'
        },
        {
          id: 'sch-3',
          semester: 'HK1 (2026-2027)',
          code: 'IT312',
          subject: 'Cơ sở dữ liệu nâng cao',
          type: 'Lý thuyết',
          repeatWeekly: true,
          dayOfWeek: 2, // Thứ 3
          specificDate: '',
          startPeriod: 4,
          endPeriod: 6,
          startTime: '09:45',
          endTime: '12:15',
          room: 'C1-205',
          teacher: 'PGS.TS. Phạm Thu Hà',
          note: 'Chuẩn bị chương Tối ưu truy vấn'
        },
        {
          id: 'sch-4',
          semester: 'HK1 (2026-2027)',
          code: 'ENG204',
          subject: 'Tiếng Anh chuyên ngành CNTT',
          type: 'Trực tuyến',
          repeatWeekly: true,
          dayOfWeek: 4, // Thứ 5
          specificDate: '',
          startPeriod: 1,
          endPeriod: 3,
          startTime: '07:00',
          endTime: '09:30',
          room: 'MS Teams - Phòng 04',
          teacher: 'ThS. Võ Ngọc Lan',
          note: 'Link họp ghim trên nhóm lớp'
        },
        {
          id: 'sch-5',
          semester: 'HK1 (2026-2027)',
          code: 'IT320',
          subject: 'Kiểm thử & Đảm bảo chất lượng PM',
          type: 'Lý thuyết',
          repeatWeekly: true,
          dayOfWeek: 5, // Thứ 6
          specificDate: '',
          startPeriod: 7,
          endPeriod: 9,
          startTime: '13:00',
          endTime: '15:30',
          room: 'A1-108',
          teacher: 'TS. Đặng Minh Quân',
          note: 'Thuyết trình nhóm buổi 2'
        },
        {
          id: 'sch-6',
          semester: 'HK1 (2026-2027)',
          code: 'SHL01',
          subject: 'Sinh hoạt cố vấn học tập',
          type: 'Khác',
          repeatWeekly: false,
          dayOfWeek: 6,
          specificDate: formatDateOffset(2),
          startPeriod: 2,
          endPeriod: 3,
          startTime: '08:00',
          endTime: '09:30',
          room: 'Hội trường B',
          teacher: 'ThS. Nguyễn Thanh Tùng',
          note: 'Điểm danh bắt buộc'
        }
      ],
      exams: [
        {
          id: 'ex-1',
          semester: 'HK1 (2026-2027)',
          code: 'IT301',
          subject: 'Lập trình Di động',
          date: formatDateOffset(6),
          startTime: '07:30',
          duration: '90 phút',
          room: 'B3-201',
          seat: 'SBD 18',
          format: 'Thực hành máy',
          note: 'Có mặt trước giờ thi 15 phút'
        },
        {
          id: 'ex-2',
          semester: 'HK1 (2026-2027)',
          code: 'IT312',
          subject: 'Cơ sở dữ liệu nâng cao',
          date: formatDateOffset(11),
          startTime: '13:30',
          duration: '90 phút',
          room: 'C2-405',
          seat: 'SBD 09',
          format: 'Tự luận',
          note: 'Không được sử dụng tài liệu'
        },
        {
          id: 'ex-3',
          semester: 'HK1 (2026-2027)',
          code: 'ENG204',
          subject: 'Tiếng Anh chuyên ngành CNTT',
          date: formatDateOffset(15),
          startTime: '09:30',
          duration: '60 phút',
          room: 'A2-102',
          seat: 'SBD 27',
          format: 'Trắc nghiệm',
          note: 'Mang theo thẻ sinh viên & bút chì 2B'
        }
      ],
      grades: [
        {
          id: 'gr-1',
          semester: 'HK2 (2025-2026)',
          code: 'IT201',
          subject: 'Cấu trúc dữ liệu & Giải thuật',
          credits: 4,
          processScore: 8.5,
          examScore: 8.0,
          processWeight: 40,
          finalScore: 8.2
        },
        {
          id: 'gr-2',
          semester: 'HK2 (2025-2026)',
          code: 'IT205',
          subject: 'Mạng máy tính',
          credits: 3,
          processScore: 8.0,
          examScore: 7.5,
          processWeight: 40,
          finalScore: 7.7
        },
        {
          id: 'gr-3',
          semester: 'HK2 (2025-2026)',
          code: 'IT210',
          subject: 'Lập trình hướng đối tượng',
          credits: 3,
          processScore: 9.0,
          examScore: 8.8,
          processWeight: 40,
          finalScore: 8.9
        },
        {
          id: 'gr-4',
          semester: 'HK1 (2025-2026)',
          code: 'MATH102',
          subject: 'Toán rời rạc',
          credits: 3,
          processScore: 7.5,
          examScore: 7.0,
          processWeight: 30,
          finalScore: 7.2
        },
        {
          id: 'gr-5',
          semester: 'HK1 (2025-2026)',
          code: 'ENG103',
          subject: 'Tiếng Anh giao tiếp 3',
          credits: 3,
          processScore: 8.5,
          examScore: 8.5,
          processWeight: 50,
          finalScore: 8.5
        }
      ],
      conductScores: {
        'HK1 (2025-2026)': 86,
        'HK2 (2025-2026)': 90,
        'HK1 (2026-2027)': 88
      },
      tuition: [
        {
          id: 'tu-1',
          semester: 'HK1 (2026-2027)',
          title: 'Học phí tín chỉ đợt 1 (15 TC)',
          amount: 8250000,
          paid: true,
          dueDate: formatDateOffset(-10),
          note: 'Đã thanh toán qua chuyển khoản'
        },
        {
          id: 'tu-2',
          semester: 'HK1 (2026-2027)',
          title: 'Bảo hiểm y tế sinh viên năm học',
          amount: 680000,
          paid: false,
          dueDate: formatDateOffset(14),
          note: 'Nộp trước ngày hết hạn để kích hoạt thẻ'
        },
        {
          id: 'tu-3',
          semester: 'HK2 (2025-2026)',
          title: 'Học phí HK2 (2025-2026)',
          amount: 7700000,
          paid: true,
          dueDate: '2026-03-15',
          note: ''
        }
      ],
      notifications: [
        {
          id: 'nt-1',
          title: 'Nhắc lịch thi giữa kỳ Lập trình Di động',
          content: 'Kiểm tra lại máy tính cá nhân, thẻ sinh viên và có mặt tại phòng B3-201 trước giờ thi 15 phút.',
          date: formatDateOffset(0),
          category: 'Lịch thi',
          read: false
        },
        {
          id: 'nt-2',
          title: 'Đổi phòng học buổi sinh hoạt cố vấn học tập',
          content: 'Buổi sinh hoạt lớp chuyển từ phòng B2-102 sang Hội trường B lúc 08:00.',
          date: formatDateOffset(-1),
          category: 'Học vụ',
          read: false
        },
        {
          id: 'nt-3',
          title: 'Nhắc hạn đóng Bảo hiểm y tế sinh viên',
          content: 'Vui lòng hoàn tất khoản phí BHYT trong mục Học phí trước hạn để đảm bảo quyền lợi.',
          date: formatDateOffset(-3),
          category: 'Học phí',
          read: true
        }
      ],
      attendance: [
        {
          id: 'att-1',
          subject: 'Lập trình Di động',
          code: 'IT301',
          date: formatDateOffset(-1),
          period: 'Tiết 1 - 3',
          status: 'present',
          note: ''
        },
        {
          id: 'att-2',
          subject: 'Cơ sở dữ liệu nâng cao',
          code: 'IT312',
          date: formatDateOffset(-3),
          period: 'Tiết 4 - 6',
          status: 'present',
          note: ''
        },
        {
          id: 'att-3',
          subject: 'Tiếng Anh chuyên ngành CNTT',
          code: 'ENG204',
          date: formatDateOffset(-5),
          period: 'Tiết 1 - 3',
          status: 'late',
          note: 'Vào trễ 10 phút'
        }
      ]
    };
  };
})();
