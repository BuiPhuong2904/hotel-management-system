import { useEffect, useState } from 'react';
import {
  FiChevronLeft,
  FiChevronRight,
  FiDownload,
  FiEdit2,
  FiEye,
  FiLock,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiShield,
  FiUnlock,
  FiUserCheck,
  FiUsers,
  FiUserX,
} from 'react-icons/fi';
import AddStaffModal from '../components/AddStaffModal';
import ConfirmDialog from '../components/ConfirmDialog';
import CredentialsModal from '../components/CredentialsModal';
import CustomerStatusBadge from '../components/CustomerStatusBadge';
import EditStaffModal from '../components/EditStaffModal';
import LockStaffModal from '../components/LockStaffModal';
import StaffDetailDrawer from '../components/StaffDetailDrawer';
import StatCard from '../components/StatCard';
import ToastNotification from '../components/ToastNotification';
import { getErrorMessage } from '../services/apiClient';
import { fetchCurrentUser } from '../services/authService';
import {
  createUser,
  deleteUser,
  getUser,
  listUsers,
  lockUser,
  resetUserPassword,
  unlockUser,
  updateUser,
} from '../services/userService';
import { STAFF_ROLES, useSession } from '../utils/auth';
import { maskIdentification } from '../utils/customerUtils';
import {
  ROLE_VALUES,
  STATUS_VALUES,
  toProfilePayload,
  toStaffView,
} from '../utils/userMappers';

const ALL = 'Tất cả';
const pageSize = 10;
const SEARCH_DEBOUNCE_MS = 300;

// Màu ô icon theo palette: xanh đậm, xanh lá thành công, đỏ lỗi, vàng nhấn (icon xanh đậm cho đủ tương phản)
const summaryCards = [
  { title: 'Tổng nhân sự', icon: FiUsers, note: 'Toàn bộ chi nhánh', color: '#075A9C' },
  { title: 'Đang hoạt động', icon: FiUserCheck, note: 'tổng nhân sự', color: '#2E8B57' },
  { title: 'Ngừng hoạt động', icon: FiUserX, note: 'Ngừng hoạt động hoặc bị khóa', color: '#D9534F' },
  {
    title: 'Quản trị viên',
    icon: FiShield,
    note: 'Nắm toàn quyền hệ thống',
    color: '#FFC542',
    iconColor: '#075A9C',
  },
];

function StaffPage() {
  const currentUserId = useSession()?.user.id;
  const [staffMembers, setStaffMembers] = useState([]);
  const [summary, setSummary] = useState({});
  const [loadedKey, setLoadedKey] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [reloadToken, setReloadToken] = useState(0);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState(ALL);
  const [statusFilter, setStatusFilter] = useState(ALL);
  const [selectedStaffId, setSelectedStaffId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [editingStaff, setEditingStaff] = useState(null);
  const [lockingStaff, setLockingStaff] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [issuedCredentials, setIssuedCredentials] = useState(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState({ message: '', type: 'success' });

  useEffect(() => {
    if (!toast.message) return undefined;
    const timeout = window.setTimeout(
      () => setToast({ message: '', type: 'success' }),
      3500,
    );
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timeout);
  }, [search]);

  // Tải danh sách nhân sự (Admin + Lễ tân) theo bộ lọc
  const requestKey = `${debouncedSearch}|${roleFilter}|${statusFilter}|${reloadToken}`;
  const loading = loadedKey !== requestKey;
  useEffect(() => {
    let ignore = false;
    listUsers({
      role: ROLE_VALUES[roleFilter] || STAFF_ROLES.join(','),
      status: STATUS_VALUES[statusFilter],
      search: debouncedSearch || undefined,
    })
      .then((result) => {
        if (ignore) return;
        setStaffMembers(result.data.map(toStaffView));
        setSummary(result.summary || {});
        setLoadError('');
        setLoadedKey(requestKey);
      })
      .catch((error) => {
        if (ignore) return;
        setLoadError(getErrorMessage(error, 'Không thể tải danh sách nhân viên.'));
        setLoadedKey(requestKey);
      });
    return () => {
      ignore = true;
    };
  }, [debouncedSearch, roleFilter, statusFilter, reloadToken, requestKey]);

  // Tải nhật ký hoạt động khi mở drawer
  useEffect(() => {
    if (!selectedStaffId) return undefined;
    let ignore = false;
    getUser(selectedStaffId)
      .then((user) => {
        if (!ignore) setDetail({ id: selectedStaffId, data: toStaffView(user) });
      })
      .catch((error) => {
        if (!ignore) setToast({ message: getErrorMessage(error), type: 'error' });
      });
    return () => {
      ignore = true;
    };
  }, [selectedStaffId, reloadToken]);

  const notify = (message, type = 'success') => setToast({ message, type });
  const reload = () => setReloadToken((token) => token + 1);
  const isSelf = (staff) => staff?.id === currentUserId;

  const listedStaff = staffMembers.find((staff) => staff.id === selectedStaffId);
  const detailData = detail?.id === selectedStaffId ? detail.data : null;
  const selectedStaff =
    selectedStaffId && (listedStaff || detailData) ? { ...listedStaff, ...detailData } : null;

  const total = Number(summary.Total || 0);
  const summaryValues = [
    total,
    Number(summary.Active || 0),
    Number(summary.Inactive || 0) + Number(summary.Blocked || 0),
    Number(summary.Admins || 0),
  ];

  const pageCount = Math.max(1, Math.ceil(staffMembers.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleStaff = staffMembers.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const rangeStart = staffMembers.length ? (currentPage - 1) * pageSize + 1 : 0;
  const rangeEnd = Math.min(currentPage * pageSize, staffMembers.length);

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setRoleFilter(ALL);
    setStatusFilter(ALL);
    setPage(1);
    reload();
  };

  const runAction = async (action) => {
    setBusy(true);
    try {
      await action();
      reload();
      return true;
    } catch (error) {
      notify(getErrorMessage(error), 'error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const addStaff = (form) =>
    runAction(async () => {
      const { user, credentials } = await createUser({
        Role: ROLE_VALUES[form.role],
        ...toProfilePayload(form),
      });
      setAddModalOpen(false);
      setSearch('');
      setDebouncedSearch('');
      setRoleFilter(ALL);
      setStatusFilter(ALL);
      // Danh sách xếp theo mã tăng dần nên nhân viên mới nằm ở trang cuối (currentPage tự kẹp lại)
      setPage(Number.MAX_SAFE_INTEGER);
      notify(
        credentials?.emailSent
          ? `Đã tạo tài khoản ${user.FullName} và gửi thông tin đăng nhập tới ${user.Email}.`
          : `Đã tạo tài khoản nhân viên ${user.FullName} thành công.`,
      );
      if (credentials?.temporaryPassword) {
        setIssuedCredentials({ name: user.FullName, credentials });
      }
    });

  const saveStaff = (updatedStaff) =>
    runAction(async () => {
      const user = await updateUser(updatedStaff.id, {
        ...toProfilePayload(updatedStaff),
        Role: ROLE_VALUES[updatedStaff.role],
        Status: STATUS_VALUES[updatedStaff.status],
      });
      setEditingStaff(null);
      notify(`Đã cập nhật tài khoản ${user.FullName} thành công.`);
      // Sửa hồ sơ của chính mình thì cập nhật lại tên hiển thị trên thanh điều hướng
      if (isSelf(updatedStaff)) fetchCurrentUser().catch(() => {});
    });

  const toggleStaffStatus = () =>
    runAction(async () => {
      if (!lockingStaff) return;
      const wasActive = lockingStaff.status === 'Đang hoạt động';
      await (wasActive ? lockUser : unlockUser)(lockingStaff.id);
      setLockingStaff(null);
      notify(
        `Đã ${wasActive ? 'khóa' : 'mở khóa'} tài khoản của ${lockingStaff.name} thành công.`,
      );
    });

  const confirmAction = () =>
    runAction(async () => {
      const { type, staff } = confirm;
      if (type === 'reset') {
        const { credentials } = await resetUserPassword(staff.id);
        notify(
          credentials?.emailSent
            ? `Đã gửi mật khẩu mới và link cài đặt mật khẩu đến ${staff.email} thành công.`
            : `Đã cấp lại mật khẩu cho ${staff.name}.`,
        );
        if (credentials?.temporaryPassword) {
          setIssuedCredentials({ name: staff.name, credentials });
        }
      } else {
        await deleteUser(staff.id);
        setSelectedStaffId(null);
        notify(`Đã xóa tài khoản của ${staff.name}.`);
      }
      setConfirm(null);
    });

  const exportCsv = () => {
    const rows = [
      [
        'Họ và tên',
        'Tên đăng nhập',
        'Số điện thoại',
        'Email công việc',
        'CCCD / Hộ chiếu',
        'Vai trò',
        'Phạm vi truy cập',
        'Trạng thái',
        'Ghi chú hồ sơ',
      ],
      ...staffMembers.map((staff) => [
        staff.name,
        staff.username,
        staff.phone,
        staff.email,
        staff.identification,
        staff.role,
        staff.accessScope,
        staff.status,
        staff.note,
      ]),
    ];
    const csv = `\uFEFF${rows
      .map((row) =>
        row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(','),
      )
      .join('\n')}`;
    const url = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'danh-sach-nhan-vien.csv';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const showDetail = (staff) => setSelectedStaffId(staff.id);
  const openEdit = (event, staff) => {
    event.stopPropagation();
    setEditingStaff(staff);
  };
  const openLock = (event, staff) => {
    event?.stopPropagation();
    setLockingStaff(staff);
  };

  return (
    <section className="flex w-full min-w-0 flex-col gap-4">
      <section
        aria-label="Thống kê nhân sự"
        className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {summaryCards.map((card, index) => {
          const value = summaryValues[index];
          const note =
            index === 1 && total
              ? `${Math.round((value / total) * 100)}% ${card.note}`
              : card.note;
          return (
            <StatCard key={card.title} {...card} value={value} unit="nhân viên" note={note} />
          );
        })}
      </section>

      <section
        aria-label="Tìm kiếm và lọc nhân viên"
        className="grid w-full min-w-0 gap-4 rounded-xl border border-[#DCECF8] bg-white p-4 sm:p-[17px] xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center"
      >
        <div className="flex min-w-0 flex-col gap-2">
          <label className="flex h-10 w-full min-w-0 items-center gap-3 rounded-lg border border-[#DCECF8] bg-[#F7FBFF] px-3 sm:max-w-[423px]">
            <FiSearch
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-[#526575]"
            />
            <input
              type="search"
              aria-label="Tìm nhân viên"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo tên, email, số điện thoại..."
              className="h-full min-w-0 flex-1 bg-transparent text-sm text-[#075A9C] outline-none placeholder:text-[#526575]"
            />
          </label>

          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <label className="flex h-10 w-full items-center rounded-lg border border-[#DCECF8] bg-white px-3 sm:w-[176px]">
              <select
                aria-label="Lọc theo vai trò"
                value={roleFilter}
                onChange={(event) => {
                  setRoleFilter(event.target.value);
                  setPage(1);
                }}
                className="h-full min-w-0 flex-1 appearance-none rounded-lg bg-transparent text-sm text-[#526575] outline-none"
              >
                <option value={ALL}>Vai trò: Tất cả</option>
                <option>Quản trị viên</option>
                <option>Lễ tân</option>
              </select>
              <FiChevronRight
                aria-hidden="true"
                className="h-4 w-4 shrink-0 rotate-90 text-[#526575]"
              />
            </label>
            <label className="flex h-10 w-full items-center rounded-lg border border-[#DCECF8] bg-white px-3 sm:w-[176px]">
              <select
                aria-label="Lọc theo trạng thái"
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
                className="h-full min-w-0 flex-1 appearance-none rounded-lg bg-transparent text-sm text-[#526575] outline-none"
              >
                <option value={ALL}>Trạng thái: Tất cả</option>
                <option>Đang hoạt động</option>
                <option>Ngừng hoạt động</option>
                <option>Bị khóa</option>
              </select>
              <FiChevronRight
                aria-hidden="true"
                className="h-4 w-4 shrink-0 rotate-90 text-[#526575]"
              />
            </label>
            <button
              type="button"
              aria-label="Đặt lại bộ lọc"
              onClick={resetFilters}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCECF8] bg-white text-[#526575] transition-colors hover:bg-[#F7FBFF]"
            >
              <FiRefreshCw
                aria-hidden="true"
                className={`h-4 w-4 ${loading ? 'motion-safe:animate-spin' : ''}`}
              />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={exportCsv}
            disabled={!staffMembers.length}
            className="flex h-10 items-center justify-center gap-2 rounded-lg border border-[#DCECF8] bg-[#F7FBFF] px-4 text-sm font-semibold text-[#0D8BEA] hover:bg-[#E8F5FF] disabled:opacity-50"
          >
            <FiDownload aria-hidden="true" className="h-4 w-4" />
            Xuất Excel
          </button>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0D8BEA] px-4 text-sm font-semibold text-white hover:bg-[#075A9C]"
          >
            <FiPlus aria-hidden="true" className="h-4 w-4" />
            Thêm nhân viên
          </button>
        </div>
      </section>

      <section className="w-full min-w-0 overflow-hidden rounded-xl border border-[#DCECF8] bg-white">
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-[#DCECF8] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold text-[#075A9C]">Danh sách nhân viên</h1>
            <span className="rounded-md bg-[#E8F5FF] px-2 py-1 text-sm font-semibold text-[#0D8BEA]">
              {staffMembers.length} kết quả
            </span>
          </div>
          <p className="text-sm text-[#526575]">Sắp xếp: Thứ tự tăng dần</p>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[1000px] table-fixed border-collapse text-sm">
            <colgroup>
              <col style={{ width: '4%' }} />
              <col style={{ width: '16%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '19%' }} />
              <col style={{ width: '13%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '14%' }} />
              <col style={{ width: '11%' }} />
            </colgroup>
            <thead className="bg-[#F7FBFF] text-sm font-semibold text-[#526575]">
              <tr className="h-12 border-b border-[#DCECF8]">
                <th scope="col" className="px-2 text-center">#</th>
                <th scope="col" className="px-2 text-left">NHÂN VIÊN</th>
                <th scope="col" className="px-2 text-center">ĐIỆN THOẠI</th>
                <th scope="col" className="px-2 text-left">EMAIL</th>
                <th scope="col" className="px-2 text-center">CCCD / HỘ CHIẾU</th>
                <th scope="col" className="px-2 text-center">VAI TRÒ</th>
                <th scope="col" className="px-2 text-center">TRẠNG THÁI</th>
                <th scope="col" className="px-2 text-center">THAO TÁC</th>
              </tr>
            </thead>
            <tbody className="text-sm text-[#526575]">
              {visibleStaff.map((staff, index) => {
                const isSelected = staff.id === selectedStaffId;
                const isActive = staff.status === 'Đang hoạt động';
                const self = isSelf(staff);
                return (
                  <tr
                    key={staff.id}
                    tabIndex={0}
                    aria-selected={isSelected}
                    onClick={() => showDetail(staff)}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget) return;
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        showDetail(staff);
                      }
                    }}
                    className={`h-12 cursor-pointer border-b border-[#DCECF8] transition-colors ${
                      isSelected ? 'bg-[#E8F5FF]' : 'bg-white hover:bg-[#F7FBFF]'
                    }`}
                  >
                    <td className="px-2 text-center">
                      {(currentPage - 1) * pageSize + index + 1}
                    </td>
                    <td className="truncate px-2 text-left">
                      <span className="font-semibold text-[#075A9C]">{staff.name}</span>
                      {self && <span className="ml-1 text-sm text-[#0D8BEA]">(bạn)</span>}
                    </td>
                    <td className="whitespace-nowrap px-2 text-center">{staff.phone || '—'}</td>
                    <td className="truncate px-2 text-left">{staff.email || '—'}</td>
                    <td className="whitespace-nowrap px-2 text-center">
                      {maskIdentification(staff.identification) || '—'}
                    </td>
                    <td className="px-2 text-center">
                      <span
                        className={`inline-flex min-h-6 items-center whitespace-nowrap rounded-full border px-[10px] py-[2px] text-sm font-semibold ${
                          staff.role === 'Quản trị viên'
                            ? 'border-[#075A9C] bg-[#075A9C] text-white'
                            : 'border-[#0D8BEA] bg-white text-[#0D8BEA]'
                        }`}
                      >
                        {staff.role}
                      </span>
                    </td>
                    <td className="px-2 text-center">
                      <CustomerStatusBadge status={staff.status} />
                    </td>
                    <td className="px-2">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          aria-label={`Xem chi tiết ${staff.name}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            showDetail(staff);
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded text-[#526575] hover:bg-[#F7FBFF]"
                        >
                          <FiEye aria-hidden="true" className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Chỉnh sửa ${staff.name}`}
                          onClick={(event) => openEdit(event, staff)}
                          className="flex h-7 w-7 items-center justify-center rounded text-[#0D8BEA] hover:bg-[#F7FBFF]"
                        >
                          <FiEdit2 aria-hidden="true" className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={self}
                          title={self ? 'Không thể tự khóa tài khoản của chính mình' : undefined}
                          aria-label={`${isActive ? 'Khóa' : 'Mở khóa'} tài khoản ${staff.name}`}
                          onClick={(event) => openLock(event, staff)}
                          className={`flex h-7 w-7 items-center justify-center rounded hover:bg-[#F7FBFF] disabled:cursor-not-allowed disabled:opacity-30 ${
                            isActive ? 'text-[#D9534F]' : 'text-[#2E8B57]'
                          }`}
                        >
                          {isActive ? (
                            <FiLock aria-hidden="true" className="h-4 w-4" />
                          ) : (
                            <FiUnlock aria-hidden="true" className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!visibleStaff.length && (
                <tr>
                  <td colSpan="8" className="h-20 text-center text-sm text-[#526575]">
                    {loading ? (
                      'Đang tải danh sách nhân viên...'
                    ) : loadError ? (
                      <span className="inline-flex flex-wrap items-center justify-center gap-2 text-[#D9534F]">
                        {loadError}
                        <button
                          type="button"
                          onClick={reload}
                          className="font-semibold text-[#0D8BEA] hover:underline"
                        >
                          Thử lại
                        </button>
                      </span>
                    ) : (
                      'Không tìm thấy nhân viên phù hợp.'
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <footer className="flex flex-col items-center gap-1 border-t border-[#DCECF8] px-4 py-2 text-sm text-[#526575]">
          <nav aria-label="Phân trang danh sách nhân viên" className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Trang trước"
              disabled={currentPage === 1}
              onClick={() => setPage(Math.max(1, currentPage - 1))}
              className="flex h-7 w-7 items-center justify-center rounded disabled:cursor-not-allowed"
            >
              <FiChevronLeft aria-hidden="true" className="h-4 w-4" />
            </button>
            {Array.from({ length: pageCount }, (_, index) => index + 1).map(
              (pageNumber) => (
                <button
                  key={pageNumber}
                  type="button"
                  aria-current={pageNumber === currentPage ? 'page' : undefined}
                  onClick={() => setPage(pageNumber)}
                  className={`flex h-7 min-w-7 items-center justify-center rounded px-2 ${
                    pageNumber === currentPage
                      ? 'bg-[#0D8BEA] font-semibold text-white'
                      : 'hover:bg-[#F7FBFF]'
                  }`}
                >
                  {pageNumber}
                </button>
              ),
            )}
            <button
              type="button"
              aria-label="Trang sau"
              disabled={currentPage === pageCount}
              onClick={() => setPage(Math.min(pageCount, currentPage + 1))}
              className="flex h-7 w-7 items-center justify-center rounded disabled:cursor-not-allowed"
            >
              <FiChevronRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </nav>
          <p>
            Hiển thị {rangeStart}-{rangeEnd} trên tổng {staffMembers.length} nhân viên
          </p>
        </footer>
      </section>

      {addModalOpen && (
        <AddStaffModal onClose={() => setAddModalOpen(false)} onCreate={addStaff} />
      )}
      {editingStaff && (
        <EditStaffModal
          key={editingStaff.id}
          staff={editingStaff}
          isSelf={isSelf(editingStaff)}
          onClose={() => setEditingStaff(null)}
          onSave={saveStaff}
        />
      )}
      {selectedStaff && (
        <StaffDetailDrawer
          staff={selectedStaff}
          loadingDetail={!detailData}
          isSelf={isSelf(selectedStaff)}
          canDelete
          busy={busy}
          nestedModalOpen={Boolean(lockingStaff || confirm || issuedCredentials)}
          onClose={() => setSelectedStaffId(null)}
          onToggleStatus={setLockingStaff}
          onResetPassword={(staff) => setConfirm({ type: 'reset', staff })}
          onDelete={(staff) => setConfirm({ type: 'delete', staff })}
        />
      )}
      {lockingStaff && (
        <LockStaffModal
          staff={lockingStaff}
          busy={busy}
          onClose={() => setLockingStaff(null)}
          onConfirm={toggleStaffStatus}
        />
      )}
      {confirm && (
        <ConfirmDialog
          title={confirm.type === 'reset' ? 'Cấp lại mật khẩu?' : 'Xóa tài khoản?'}
          confirmLabel={confirm.type === 'reset' ? 'Cấp lại' : 'Xóa'}
          tone={confirm.type === 'reset' ? 'primary' : 'danger'}
          busy={busy}
          onClose={() => setConfirm(null)}
          onConfirm={confirmAction}
        >
          {confirm.type === 'reset' ? (
            <>
              Hệ thống sẽ tạo mật khẩu tạm mới cho{' '}
              <strong className="font-bold">{confirm.staff.name}</strong>, gửi kèm link cài
              đặt mật khẩu tới {confirm.staff.email} và đăng xuất mọi phiên hiện tại.
            </>
          ) : (
            <>
              Tài khoản <strong className="font-bold">{confirm.staff.name}</strong> sẽ bị xóa
              vĩnh viễn. Nhân viên đã lập đặt phòng/hóa đơn thì chỉ có thể khóa, không thể xóa.
            </>
          )}
        </ConfirmDialog>
      )}
      {issuedCredentials && (
        <CredentialsModal
          name={issuedCredentials.name}
          credentials={issuedCredentials.credentials}
          onClose={() => setIssuedCredentials(null)}
        />
      )}
      <ToastNotification message={toast.message} type={toast.type} />
    </section>
  );
}

export default StaffPage;
