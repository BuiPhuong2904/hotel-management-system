
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FiCalendar,
  FiChevronDown,
  FiChevronLeft,
  FiChevronRight,
  FiDownload,
  FiEdit2,
  FiEye,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiTrash2,
} from 'react-icons/fi';

import DeleteConfirmModal from '../components/DeleteConfirmModal';
import ToastNotification from '../components/ToastNotification';
import AddServiceUsageModal from '../components/AddServiceUsageModal';
import ServiceUsageDetailDrawer from '../components/ServiceUsageDetailDrawer';

import {
  getAllServiceUsagesAPI,
  getActiveRoomsAPI,
  createServiceUsageAPI,
  deleteServiceUsageAPI,
  updateServiceUsageAPI,
} from '../services/serviceUsageService';

import { getServicesAPI } from '../services/serviceService';

const PAGE_SIZE = 5;

const formatCurrency = (value) =>
  new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(Number(value) || 0);

const formatDateTime = (value) => {
  if (!value) return '—';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const parts = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(date);
  const getPart = (type) => parts.find((part) => part.type === type)?.value;

  return `${getPart('hour')}:${getPart('minute')} ${getPart('day')}/${getPart(
    'month',
  )}/${getPart('year')}`;
};

const getVietnamDateKey = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const getPart = (type) => parts.find((part) => part.type === type)?.value;
  return `${getPart('year')}-${getPart('month')}-${getPart('day')}`;
};

const getDateFilterKey = (value) => {
  const dateInput = value.trim();
  const dateParts =
    /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dateInput) ||
    /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateInput);

  if (!dateParts) return '';

  const [, first, second, third] = dateParts;
  const isISOFormat = dateInput.includes('-');
  const year = Number(isISOFormat ? first : third);
  const month = Number(second);
  const day = Number(isISOFormat ? third : first);
  const daysInMonth = [
    31,
    year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];

  if (
    year < 1 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth[month - 1]
  ) {
    return '';
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(
    2,
    '0',
  )}-${String(day).padStart(2, '0')}`;
};

const formatDateFilterInput = (value) => {
  if (!value) return '';
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
};

const getApiErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  'Đã xảy ra lỗi. Vui lòng thử lại.';

const getUsageFromResponse = (response) =>
  response?.data?.data || response?.data || response;

// Chuyển dữ liệu API về cấu trúc sử dụng trong giao diện.
const mapUsageFromAPI = (item, fallback = {}) => ({
  id: item.UsageID ?? fallback.id,
  usageId: item.UsageID ?? fallback.usageId,
  code: item.UsageID
    ? `USG-${String(item.UsageID).padStart(3, '0')}`
    : fallback.code || '',

  detailId: item.DetailID ?? fallback.detailId,
  bookingId: item.BookingID ?? fallback.bookingId,
  roomId: item.RoomID ?? fallback.roomId,

  room: item.RoomNumber || fallback.room || '—',
  customer: item.GuestName || fallback.customer || '—',

  serviceId: item.ServiceID ?? fallback.serviceId,
  service: item.ServiceName || fallback.service || '—',

  quantity:
    item.Quantity === undefined
      ? Number(fallback.quantity) || 0
      : Number(item.Quantity) || 0,
  unit: item.Unit || fallback.unit || '—',

  unitPrice:
    item.PriceAtUsage === undefined
      ? Number(fallback.unitPrice) || 0
      : Number(item.PriceAtUsage) || 0,
  subtotal:
    item.SubTotal === null || item.SubTotal === undefined
      ? (Number(item.Quantity ?? fallback.quantity) || 0) *
        (Number(item.PriceAtUsage ?? fallback.unitPrice) || 0)
      : Number(item.SubTotal) || 0,

  date: item.RecordedAt || fallback.date,

  isInvoiced:
    item.IsInvoiced === undefined
      ? Boolean(fallback.isInvoiced)
      : Boolean(item.IsInvoiced),
  isEditable:
    item.IsEditable === undefined
      ? Boolean(fallback.isEditable)
      : Boolean(item.IsEditable),
});

export default function ServiceUsagePage() {
  const [serviceUsages, setServiceUsages] = useState([]);
  const [activeRooms, setActiveRooms] = useState([]);
  const [services, setServices] = useState([]);

  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roomFilter, setRoomFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const fromDatePickerRef = useRef(null);
  const toDatePickerRef = useRef(null);
  const fromDateKey = getDateFilterKey(fromDate);
  const toDateKey = getDateFilterKey(toDate);
  const [currentPage, setCurrentPage] = useState(1);

  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedUsage, setSelectedUsage] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [quantityTarget, setQuantityTarget] = useState(null);
  const [quantityDraft, setQuantityDraft] = useState('');
  const [updatingQuantity, setUpdatingQuantity] = useState(false);

  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  // Tải danh sách lượt sử dụng dịch vụ.
  const loadServiceUsages = useCallback(async () => {
    try {
      const response = await getAllServiceUsagesAPI();

      const items = response?.data?.Items || response?.data || [];

      setServiceUsages(
        Array.isArray(items) ? items.map(mapUsageFromAPI) : []
      );
    } catch (error) {
      console.error('Lỗi tải lượt sử dụng dịch vụ:', error);
      showToast(
        error?.response?.data?.message ||
          'Không thể tải danh sách sử dụng dịch vụ.',
        'error'
      );
    }
  }, [showToast]);

  // Tải phòng đang có khách và danh sách dịch vụ.
  const loadFormData = useCallback(async () => {
    try {
      const [roomResponse, serviceResponse] = await Promise.all([
        getActiveRoomsAPI(),
        getServicesAPI(),
      ]);

      const roomData = roomResponse?.data?.data || roomResponse?.data || [];
      const serviceData =
        serviceResponse?.data?.data || serviceResponse?.data || [];

      setActiveRooms(Array.isArray(roomData) ? roomData : []);
      setServices(Array.isArray(serviceData) ? serviceData : []);
    } catch (error) {
      console.error('Lỗi tải dữ liệu biểu mẫu:', error);
      showToast(
        error?.response?.data?.message ||
          'Không thể tải danh sách phòng hoặc dịch vụ.',
        'error'
      );
    }
  }, [showToast]);

  // Tải dữ liệu khi mở trang.
  const loadData = useCallback(async () => {
    try {
      await Promise.all([loadServiceUsages(), loadFormData()]);
    } finally {
      setLoading(false);
    }
  }, [loadFormData, loadServiceUsages]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Danh sách phòng dùng cho bộ lọc.
  const rooms = useMemo(() => {
    return [...new Set(serviceUsages.map((item) => item.room).filter(Boolean))];
  }, [serviceUsages]);

  // Tìm kiếm và lọc dữ liệu.
  const filteredUsages = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();

    return serviceUsages.filter((item) => {
      const matchesSearch =
        !keyword ||
        String(item.room).toLowerCase().includes(keyword) ||
        String(item.customer).toLowerCase().includes(keyword) ||
        String(item.service).toLowerCase().includes(keyword);

      const matchesRoom =
        roomFilter === 'all' || String(item.room) === String(roomFilter);

      const dateKey = getVietnamDateKey(item.date);
      const matchesFromDate = !fromDateKey || dateKey >= fromDateKey;
      const matchesToDate = !toDateKey || dateKey <= toDateKey;

      return (
        matchesSearch && matchesRoom && matchesFromDate && matchesToDate
      );
    });
  }, [serviceUsages, searchTerm, roomFilter, fromDateKey, toDateKey]);

  // Phân trang.
  const totalPages = Math.max(
    1,
    Math.ceil(filteredUsages.length / PAGE_SIZE)
  );
  const page = Math.min(currentPage, totalPages);

  const paginatedUsages = useMemo(() => {
    const startIndex = (page - 1) * PAGE_SIZE;

    return filteredUsages.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredUsages, page]);

  const resetFilters = () => {
    setSearchTerm('');
    setRoomFilter('all');
    setFromDate('');
    setToDate('');
    setCurrentPage(1);
  };

  // Thống kê.
  const totalUsageCount = serviceUsages.length;

  const totalQuantity = serviceUsages.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const totalRevenue = serviceUsages.reduce(
    (sum, item) => sum + item.subtotal,
    0
  );

  const mostPopularService = useMemo(() => {
    const serviceTotals = new Map();

    serviceUsages.forEach((usage) => {
      const key = usage.serviceId ?? usage.service;
      const serviceTotal = serviceTotals.get(key) || {
        name: usage.service,
        quantity: 0,
      };
      serviceTotal.quantity += usage.quantity;
      serviceTotals.set(key, serviceTotal);
    });

    return [...serviceTotals.values()].reduce(
      (popular, service) =>
        !popular || service.quantity > popular.quantity ? service : popular,
      null,
    );
  }, [serviceUsages]);

  const uniqueRoomCount = new Set(
    serviceUsages.map((item) => item.room)
  ).size;

  // Thêm lượt sử dụng dịch vụ.
  const handleAddServiceUsages = async (formData) => {
    try {
      const items = formData?.items || [];

      if (!formData?.RoomID || items.length === 0) {
        showToast('Vui lòng chọn phòng và dịch vụ.', 'error');
        return;
      }

      for (const item of items) {
        await createServiceUsageAPI({
          RoomID: Number(formData.RoomID),
          ServiceID: Number(item.ServiceID),
          Quantity: Number(item.Quantity),
        });
      }

      setShowAddModal(false);
      setCurrentPage(1);

      await loadServiceUsages();

      showToast('Thêm lượt sử dụng dịch vụ thành công.');
    } catch (error) {
      console.error('Lỗi thêm lượt sử dụng:', error);

      await loadServiceUsages();

      showToast(
        error?.response?.data?.message ||
          'Không thể thêm lượt sử dụng dịch vụ.',
        'error'
      );
    }
  };

  // Mở hộp thoại xác nhận xóa.
  const handleRequestDelete = (usage) => {
    if (!usage.isEditable || usage.isInvoiced) {
      showToast(
        'Lượt sử dụng này không thể xóa vì đã khóa hoặc đã lập hóa đơn.',
        'error'
      );
      return;
    }

    setDeleteTarget(usage);
  };

  // Xóa lượt sử dụng.
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    try {
      setDeleting(true);

      await deleteServiceUsageAPI(deleteTarget.usageId);

      setServiceUsages((previous) =>
        previous.filter(
          (item) => String(item.usageId) !== String(deleteTarget.usageId)
        )
      );
      const remainingCount =
        filteredUsages.length -
        Number(
          filteredUsages.some(
            (item) =>
              String(item.usageId) === String(deleteTarget.usageId),
          ),
        );
      setCurrentPage((current) =>
        Math.min(current, Math.max(1, Math.ceil(remainingCount / PAGE_SIZE))),
      );

      if (
        selectedUsage &&
        selectedUsage.usageId === deleteTarget.usageId
      ) {
        setSelectedUsage(null);
      }

      setDeleteTarget(null);
      showToast('Xóa lượt sử dụng dịch vụ thành công.');
    } catch (error) {
      console.error('Lỗi xóa lượt sử dụng:', error);

      showToast(
        error?.response?.data?.message ||
          'Không thể xóa lượt sử dụng dịch vụ.',
        'error'
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleRequestQuantityEdit = (usage) => {
    if (!usage.isEditable || usage.isInvoiced) {
      showToast(
        'Lượt sử dụng này không thể sửa vì đã khóa hoặc đã lập hóa đơn.',
        'error',
      );
      return;
    }
    setQuantityTarget(usage);
    setQuantityDraft(String(usage.quantity));
  };

  const handleUpdateQuantity = async (event) => {
    event.preventDefault();
    const quantity = Number(quantityDraft);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
      showToast('Số lượng phải là số nguyên từ 1 đến 999.', 'error');
      return;
    }
    if (!quantityTarget) return;

    setUpdatingQuantity(true);
    try {
      const response = await updateServiceUsageAPI(
        quantityTarget.usageId,
        quantity,
      );
      const updatedUsage = mapUsageFromAPI(
        getUsageFromResponse(response),
        quantityTarget,
      );
      setServiceUsages((current) =>
        current.map((item) =>
          String(item.usageId) === String(updatedUsage.usageId)
            ? updatedUsage
            : item,
        ),
      );
      setSelectedUsage((current) =>
        current &&
        String(current.usageId) === String(updatedUsage.usageId)
          ? updatedUsage
          : current,
      );
      setQuantityTarget(null);
      showToast('Cập nhật số lượng dịch vụ thành công.');
    } catch (error) {
      console.error('Lỗi cập nhật số lượng dịch vụ:', error);
      showToast(getApiErrorMessage(error), 'error');
    } finally {
      setUpdatingQuantity(false);
    }
  };

  // Xuất CSV.
  const handleExportCSV = () => {
    if (filteredUsages.length === 0) {
      showToast('Không có dữ liệu để xuất.', 'error');
      return;
    }

    const headers = [
      'Mã sử dụng',
      'Phòng',
      'Khách hàng',
      'Dịch vụ',
      'Thời gian',
      'Số lượng',
      'Đơn vị',
      'Đơn giá',
      'Thành tiền',
    ];

    const rows = filteredUsages.map((item) => [
      item.usageId,
      item.room,
      item.customer,
      item.service,
      formatDateTime(item.date),
      item.quantity,
      item.unit,
      item.unitPrice,
      item.subtotal,
    ]);

    const csvContent = [
      headers,
      ...rows,
    ]
      .map((row) =>
        row
          .map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');

    const blob = new Blob(
      ['\uFEFF' + csvContent],
      { type: 'text/csv;charset=utf-8;' }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'danh-sach-su-dung-dich-vu.csv';
    link.click();

    URL.revokeObjectURL(url);
  };

  return (
    <section className="flex w-full min-w-0 flex-col gap-6">
      <section
        aria-label="Thống kê dịch vụ phát sinh"
        className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <article className="flex min-h-34 flex-col gap-2 rounded-xl border border-[#DCECF8] bg-white p-4.25 shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
          <h2 className="text-sm font-bold text-[#0D8BEA]">
            TỔNG LƯỢT GHI NHẬN
          </h2>
          <div className="pt-2">
            <p className="flex items-baseline gap-2 text-xl font-bold text-[#0D8BEA]">
              {totalUsageCount}
              <span className="text-xs font-normal text-[#526575]">lượt</span>
            </p>
            <p className="mt-2 text-xs text-[#526575]">
              Tổng số lượng: {totalQuantity}
            </p>
          </div>
        </article>
        <article className="flex min-h-34 flex-col gap-2 rounded-xl border border-[#DCECF8] bg-white p-4.25 shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
          <h2 className="text-sm font-bold text-[#075A9C]">
            DOANH THU DỊCH VỤ
          </h2>
          <div className="pt-2">
            <p className="text-xl font-bold text-[#075A9C]">
              {formatCurrency(totalRevenue)}
            </p>
            <p className="mt-2 text-xs text-[#526575]">
              Tổng tiền từ dữ liệu thực
            </p>
          </div>
        </article>
        <article className="flex min-h-34 flex-col gap-2 rounded-xl border border-[#DCECF8] bg-white p-4.25 shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
          <h2 className="text-sm font-bold text-[#2E8B57]">
            DỊCH VỤ PHỔ BIẾN NHẤT
          </h2>
          <div className="pt-2">
            <p className="text-xl font-bold text-[#2E8B57]">
              {mostPopularService?.name || '—'}
            </p>
            <p className="mt-2 text-xs text-[#526575]">
              {mostPopularService
                ? `${mostPopularService.quantity} lượt ghi nhận`
                : 'Chưa có dữ liệu'}
            </p>
          </div>
        </article>
        <article className="flex min-h-34 flex-col gap-2 rounded-xl border border-[#DCECF8] bg-white p-4.25 shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
          <h2 className="text-sm font-bold text-[#D97706]">
            SỐ PHÒNG PHÁT SINH
          </h2>
          <div className="pt-2">
            <p className="flex items-baseline gap-2 text-xl font-bold text-[#D97706]">
              {uniqueRoomCount}
              <span className="text-xs font-normal text-[#526575]">phòng</span>
            </p>
            <p className="mt-2 text-xs text-[#526575]">
              Có phát sinh dịch vụ
            </p>
          </div>
        </article>
      </section>

      <section
        aria-label="Tìm kiếm và lọc dịch vụ phát sinh"
        className="grid w-full min-w-0 gap-4 rounded-xl border border-[#DCECF8] bg-white p-4 sm:p-4.25 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center"
      >
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row">
            <label className="relative block min-w-0 flex-1">
              <FiSearch
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#526575]"
              />
              <input
                type="search"
                aria-label="Tìm theo khách hàng, phòng hoặc dịch vụ"
                value={searchTerm}
                onChange={(event) => {
                  setSearchTerm(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Tìm theo khách hàng, phòng..."
                className="h-10 w-full rounded-lg border border-[#DCECF8] bg-[#F7FBFF] pl-9 pr-3 text-xs text-[#526575] outline-none placeholder:text-[#526575] focus:border-[#0D8BEA]"
              />
            </label>
            <button
              type="button"
              aria-label="Đặt lại bộ lọc"
              onClick={resetFilters}
              className="flex h-10 w-10 shrink-0 items-center justify-center self-end rounded-lg border border-[#DCECF8] bg-white text-[#526575] transition-colors hover:bg-[#F7FBFF] sm:self-auto"
            >
              <FiRefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <label className="relative flex h-10 min-w-48 flex-1 items-center rounded-lg border border-[#DCECF8] bg-white sm:flex-none">
              <select
                aria-label="Lọc theo phòng"
                value={roomFilter}
                onChange={(event) => {
                  setRoomFilter(event.target.value);
                  setCurrentPage(1);
                }}
                className="h-full w-full appearance-none rounded-lg bg-transparent px-4 pr-10 text-sm text-[#526575] outline-none"
              >
                <option value="all">Tất cả phòng lưu trú</option>
                {rooms.map((room) => (
                  <option key={room} value={room}>
                    Phòng {room}
                  </option>
                ))}
              </select>
              <FiChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3 h-4 w-4 text-[#526575]"
              />
            </label>
            <div className="relative flex h-10 min-w-48 flex-1 items-center gap-2 rounded-lg border border-[#DCECF8] bg-white px-4 text-sm text-[#526575] sm:flex-none">
              <label className="flex min-w-0 flex-1 items-center gap-2">
                <span>Từ:</span>
                <input
                  type="text"
                  aria-label="Ngày bắt đầu"
                  placeholder="DD/MM/YYYY"
                  value={fromDate}
                  onChange={(event) => {
                    setFromDate(event.target.value);
                    setCurrentPage(1);
                  }}
                  className="min-w-0 flex-1 bg-transparent text-xs outline-none"
                />
              </label>
              <input
                ref={fromDatePickerRef}
                type="date"
                aria-label="Chọn ngày bắt đầu"
                aria-hidden="true"
                tabIndex={-1}
                className="sr-only"
                value={fromDateKey}
                max={toDateKey || undefined}
                onChange={(event) => {
                  setFromDate(formatDateFilterInput(event.target.value));
                  setCurrentPage(1);
                }}
              />
              <button
                type="button"
                aria-label="Mở lịch ngày bắt đầu"
                onClick={() => {
                  const picker = fromDatePickerRef.current;
                  if (picker?.showPicker) {
                    picker.showPicker();
                  } else {
                    picker?.focus();
                    picker?.click();
                  }
                }}
                className="flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center"
              >
                <FiCalendar
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 text-[#526575]"
                />
              </button>
            </div>
            <div className="relative flex h-10 min-w-48 flex-1 items-center gap-2 rounded-lg border border-[#DCECF8] bg-white px-4 text-sm text-[#526575] sm:flex-none">
              <label className="flex min-w-0 flex-1 items-center gap-2">
                <span>Đến:</span>
                <input
                  type="text"
                  aria-label="Ngày kết thúc"
                  placeholder="DD/MM/YYYY"
                  value={toDate}
                  onChange={(event) => {
                    setToDate(event.target.value);
                    setCurrentPage(1);
                  }}
                  className="min-w-0 flex-1 bg-transparent text-xs outline-none"
                />
              </label>
              <input
                ref={toDatePickerRef}
                type="date"
                aria-label="Chọn ngày kết thúc"
                aria-hidden="true"
                tabIndex={-1}
                className="sr-only"
                value={toDateKey}
                min={fromDateKey || undefined}
                onChange={(event) => {
                  setToDate(formatDateFilterInput(event.target.value));
                  setCurrentPage(1);
                }}
              />
              <button
                type="button"
                aria-label="Mở lịch ngày kết thúc"
                onClick={() => {
                  const picker = toDatePickerRef.current;
                  if (picker?.showPicker) {
                    picker.showPicker();
                  } else {
                    picker?.focus();
                    picker?.click();
                  }
                }}
                className="flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center"
              >
                <FiCalendar
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 text-[#526575]"
                />
              </button>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-start gap-3 xl:justify-end">
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex h-10 items-center justify-center gap-2 rounded-lg border border-[#DCECF8] bg-[#F7FBFF] px-4 text-sm font-bold text-[#0D8BEA] transition-colors hover:bg-[#DCECF8]"
          >
            <FiDownload aria-hidden="true" className="h-4 w-4" />
            Xuất Excel
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0D8BEA] px-4 text-sm font-bold text-white transition-colors hover:bg-[#075A9C]"
          >
            <FiPlus aria-hidden="true" className="h-4 w-4" />
            Ghi nhận dịch vụ
          </button>
        </div>
      </section>

      <section className="w-full min-w-0 overflow-hidden rounded-xl border border-[#DCECF8] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCECF8] px-4 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-[#075A9C]">
              Dịch vụ phát sinh
            </h2>
            <span className="rounded bg-[#F7FBFF] px-2 py-1 text-[10px] text-[#0D8BEA]">
              {filteredUsages.length} kết quả
            </span>
          </div>
          <span className="text-[10px] text-[#526575]">
            Sắp xếp: Thứ tự mới nhất
          </span>
        </div>
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-283.5 table-fixed border-collapse text-sm leading-[normal] text-[#526575]">
            <colgroup>
              <col style={{ width: '5.291%' }} />
              <col style={{ width: '17.637%' }} />
              <col style={{ width: '23.457%' }} />
              <col style={{ width: '14.109%' }} />
              <col style={{ width: '7.760%' }} />
              <col style={{ width: '10.582%' }} />
              <col style={{ width: '10.582%' }} />
              <col style={{ width: '10.582%' }} />
            </colgroup>
            <thead className="bg-[#F8FAFC]">
              <tr>
                {[
                  { label: '#', align: 'text-center' },
                  { label: 'PHÒNG & KHÁCH HÀNG', align: 'text-left' },
                  { label: 'DỊCH VỤ', align: 'text-left' },
                  { label: 'THỜI GIAN', align: 'text-right' },
                  { label: 'SỐ LƯỢNG', align: 'text-center' },
                  { label: 'ĐƠN GIÁ', align: 'text-right' },
                  { label: 'THÀNH TIỀN', align: 'text-right' },
                  { label: 'THAO TÁC', align: 'text-center' },
                ].map(({ label, align }) => (
                  <th
                    key={label}
                    scope="col"
                    className={`h-12 border-b-2 border-[#DCECF8] px-4 py-0 text-sm font-bold leading-[normal] align-middle ${align}`}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="h-20 border-b border-[#DCECF8] px-4 text-center text-[#526575]"
                  >
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : paginatedUsages.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="h-20 border-b border-[#DCECF8] px-4 text-center text-[#526575]"
                  >
                    Không tìm thấy dịch vụ phát sinh
                  </td>
                </tr>
              ) : (
                paginatedUsages.map((usage, index) => (
                  <tr
                    key={usage.usageId}
                    aria-selected={selectedUsage?.usageId === usage.usageId}
                    tabIndex={0}
                    onClick={(event) => {
                      if (!event.target.closest('[data-row-action]')) {
                        setSelectedUsage(usage);
                      }
                    }}
                    onKeyDown={(event) => {
                      if (
                        !event.target.closest('[data-row-action]') &&
                        (event.key === 'Enter' || event.key === ' ')
                      ) {
                        event.preventDefault();
                        setSelectedUsage(usage);
                      }
                    }}
                    className={`h-12 cursor-pointer border-b border-[#DCECF8] text-sm transition-colors focus-visible:outline-2 focus-visible:outline-[#0D8BEA] ${
                      selectedUsage?.usageId === usage.usageId
                        ? 'bg-[#DCECF8] hover:bg-[#DCECF8]'
                        : 'bg-white hover:bg-[#F7FBFF]'
                    }`}
                  >
                    <td className="h-12 overflow-hidden border-b border-[#DCECF8] px-4 py-0 text-center align-middle">
                      {(page - 1) * PAGE_SIZE + index + 1}
                    </td>

                    <td className="h-12 overflow-hidden border-b border-[#DCECF8] px-4 py-0 text-left align-middle">
                      <p className="font-bold">{usage.room}</p>
                      <p className="truncate">{usage.customer}</p>
                    </td>

                    <td
                      className="h-12 overflow-hidden border-b border-[#DCECF8] px-4 py-0 text-left align-middle"
                      title={usage.service}
                    >
                      <span className="block truncate">{usage.service}</span>
                    </td>

                    <td className="h-12 overflow-hidden border-b border-[#DCECF8] px-4 py-0 text-right align-middle">
                      {formatDateTime(usage.date)}
                    </td>

                    <td className="h-12 overflow-hidden border-b border-[#DCECF8] px-4 py-0 text-center align-middle">
                      {usage.quantity} {usage.unit}
                    </td>

                    <td className="h-12 overflow-hidden border-b border-[#DCECF8] px-4 py-0 text-right align-middle">
                      {formatCurrency(usage.unitPrice)}
                    </td>

                    <td className="h-12 overflow-hidden border-b border-[#DCECF8] px-4 py-0 text-right align-middle">
                      {formatCurrency(usage.subtotal)}
                    </td>

                    <td className="h-12 overflow-hidden border-b border-[#DCECF8] px-2 py-0 text-center align-middle">
                      <div className="flex items-center justify-center gap-2.5">
                        <button
                          type="button"
                          data-row-action
                          aria-label={`Xem ghi nhận dịch vụ ${usage.service} phòng ${usage.room}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelectedUsage(usage);
                          }}
                          className="rounded p-0.5 text-[#526575] transition-colors hover:bg-[#F7FBFF]"
                        >
                          <FiEye aria-hidden="true" className="h-5 w-5" />
                        </button>
                        <button
                          type="button"
                          data-row-action
                          aria-label={`Sửa số lượng ${usage.service} phòng ${usage.room}`}
                          disabled={!usage.isEditable || usage.isInvoiced}
                          onClick={(event) => {
                            event.stopPropagation();
                            handleRequestQuantityEdit(usage);
                          }}
                          className="rounded p-0.5 text-[#0D8BEA] transition-colors hover:bg-[#F7FBFF] disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <FiEdit2 aria-hidden="true" className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          data-row-action
                          aria-label={`Xóa ghi nhận dịch vụ ${usage.service} phòng ${usage.room}`}
                          disabled={!usage.isEditable || usage.isInvoiced}
                          onClick={(event) => {
                            event.stopPropagation();
                            handleRequestDelete(usage);
                          }}
                          className="rounded p-0.5 text-[#D9534F] transition-colors hover:bg-[#F7FBFF] disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <FiTrash2 aria-hidden="true" className="h-5 w-5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-1 px-4 py-2">
          <button
            type="button"
            aria-label="Trang trước"
            disabled={page === 1}
            onClick={() => setCurrentPage((value) => Math.max(1, value - 1))}
            className="flex h-8 w-8 items-center justify-center rounded text-[#526575] disabled:opacity-40"
          >
            <FiChevronLeft aria-hidden="true" className="h-3 w-3" />
          </button>
          {Array.from({ length: totalPages }, (_, index) => index + 1).map(
            (pageNumber) => (
              <button
                key={pageNumber}
                type="button"
                aria-current={pageNumber === page ? 'page' : undefined}
                onClick={() => setCurrentPage(pageNumber)}
                className={`flex h-8 min-w-8 items-center justify-center rounded px-2 text-xs ${
                  pageNumber === page
                    ? 'bg-[#0D8BEA] text-white'
                    : 'text-[#526575] hover:bg-[#F7FBFF]'
                }`}
              >
                {pageNumber}
              </button>
            ),
          )}
          <button
            type="button"
            aria-label="Trang tiếp theo"
            disabled={page === totalPages}
            onClick={() =>
              setCurrentPage((value) => Math.min(totalPages, value + 1))
            }
            className="flex h-8 w-8 items-center justify-center rounded text-[#526575] disabled:opacity-40"
          >
            <FiChevronRight aria-hidden="true" className="h-3 w-3" />
          </button>
          <p className="w-full text-center text-xs text-[#526575]">
            Hiển thị{' '}
            {filteredUsages.length === 0
              ? 0
              : (page - 1) * PAGE_SIZE + 1}
            -{Math.min(page * PAGE_SIZE, filteredUsages.length)} trên tổng{' '}
            {filteredUsages.length} dịch vụ
          </p>
        </div>
      </section>

      {/* Modal thêm dịch vụ */}
      {showAddModal && (
        <AddServiceUsageModal
          rooms={activeRooms}
          services={services}
          onClose={() => setShowAddModal(false)}
          onSubmit={handleAddServiceUsages}
        />
      )}

      {/* Drawer chi tiết */}
      {selectedUsage && (
        <ServiceUsageDetailDrawer
          usage={selectedUsage}
          onClose={() => setSelectedUsage(null)}
          onDelete={() => {
            handleRequestDelete(selectedUsage);
          }}
        />
      )}

      {/* Xác nhận xóa */}
      {deleteTarget && (
        <DeleteConfirmModal
          service={{
            name: deleteTarget.service,
            room: deleteTarget.room,
          }}
          busy={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      )}

      {quantityTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 p-4">
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-usage-quantity-title"
            onSubmit={handleUpdateQuantity}
            className="flex w-full max-w-100 flex-col gap-6 rounded-xl bg-white p-6 shadow-[0_12px_24px_rgba(0,0,0,0.2)]"
          >
            <div className="flex flex-col gap-2">
              <h2
                id="edit-usage-quantity-title"
                className="text-2xl font-bold text-[#075A9C]"
              >
                Sửa số lượng dịch vụ
              </h2>
              <p className="text-sm leading-5 text-[#526575]">
                {quantityTarget.service} - phòng {quantityTarget.room}
              </p>
            </div>
            <label className="flex flex-col gap-2 text-sm font-bold text-[#075A9C]">
              SỐ LƯỢNG
              <input
                autoFocus
                required
                type="number"
                min="1"
                max="999"
                step="1"
                value={quantityDraft}
                onChange={(event) => setQuantityDraft(event.target.value)}
                className="h-10 rounded-lg border border-[#DCECF8] px-4 font-normal text-[#526575] outline-none focus:border-[#0D8BEA]"
              />
            </label>
            <footer className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={updatingQuantity}
                onClick={() => setQuantityTarget(null)}
                className="h-10 rounded-lg border border-[#DCECF8] bg-[#F7FBFF] px-4 text-sm font-bold text-[#526575] disabled:opacity-60"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                disabled={updatingQuantity}
                className="h-10 rounded-lg bg-[#0D8BEA] px-4 text-sm font-bold text-white disabled:cursor-wait disabled:opacity-60"
              >
                {updatingQuantity ? 'Đang lưu...' : 'Lưu số lượng'}
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* Thông báo */}
      {toast && (
        <ToastNotification
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </section>
  );
}
