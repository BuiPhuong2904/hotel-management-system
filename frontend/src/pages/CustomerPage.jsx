import { useEffect, useState } from 'react';
import {
  FiChevronLeft,
  FiChevronRight,
  FiEdit2,
  FiEye,
  FiLock,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiUnlock,
} from 'react-icons/fi';
import AddCustomerModal from '../components/AddCustomerModal';
import ConfirmDialog from '../components/ConfirmDialog';
import CredentialsModal from '../components/CredentialsModal';
import CustomerDetailDrawer from '../components/CustomerDetailDrawer';
import CustomerStatusBadge from '../components/CustomerStatusBadge';
import EditCustomerModal from '../components/EditCustomerModal';
import LockAccountModal from '../components/LockAccountModal';
import ToastNotification from '../components/ToastNotification';
import { getErrorMessage } from '../services/apiClient';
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
import { ROLES, useSession } from '../utils/auth';
import {
  customerStatuses,
  formatCustomerCurrency,
  maskIdentification,
} from '../utils/customerUtils';
import { STATUS_VALUES, toCustomerView, toProfilePayload } from '../utils/userMappers';

const ALL = 'Tất cả';
const pageSize = 5;
const SEARCH_DEBOUNCE_MS = 300;

const summaryCards = [
  { metric: 'Total', title: 'TỔNG KHÁCH HÀNG', unit: 'khách', note: 'Tổng hồ sơ khách hàng', color: '#075A9C' },
  { metric: 'Staying', title: 'KHÁCH ĐANG LƯU TRÚ', unit: 'khách', note: 'Có phiếu thuê đang lưu trú', color: '#0D8BEA' },
  { metric: 'Blocked', title: 'TÀI KHOẢN BỊ KHÓA', unit: 'tài khoản', note: 'Cần rà soát', color: '#D9534F' },
  {
    metric: 'Incomplete',
    title: 'HỒ SƠ CẦN BỔ SUNG',
    unit: 'hồ sơ',
    note: 'Thiếu Email/CCCD',
    color: '#D97706',
  },
];

const formatPhone = (phone) => phone || '—';

function CustomerPage() {
  const isAdmin = useSession()?.user.Role === ROLES.ADMIN;
  const [customers, setCustomers] = useState([]);
  const [summary, setSummary] = useState({});
  const [loadedKey, setLoadedKey] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [reloadToken, setReloadToken] = useState(0);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(ALL);
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [lockingCustomer, setLockingCustomer] = useState(null);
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

  // Chờ người dùng gõ xong mới gọi API tìm kiếm
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timeout);
  }, [search]);

  // Tải danh sách khách hàng theo bộ lọc
  const requestKey = `${debouncedSearch}|${statusFilter}|${reloadToken}`;
  const loading = loadedKey !== requestKey;
  useEffect(() => {
    let ignore = false;
    listUsers({
      role: ROLES.CUSTOMER,
      status: STATUS_VALUES[statusFilter],
      search: debouncedSearch || undefined,
    })
      .then((result) => {
        if (ignore) return;
        setCustomers(result.data.map(toCustomerView));
        setSummary(result.summary || {});
        setLoadError('');
        setLoadedKey(requestKey);
      })
      .catch((error) => {
        if (ignore) return;
        setLoadError(getErrorMessage(error, 'Không thể tải danh sách khách hàng.'));
        setLoadedKey(requestKey);
      });
    return () => {
      ignore = true;
    };
  }, [debouncedSearch, statusFilter, reloadToken, requestKey]);

  // Tải chi tiết (lịch sử đặt phòng) khi mở drawer
  useEffect(() => {
    if (!selectedCustomerId) return undefined;
    let ignore = false;
    getUser(selectedCustomerId)
      .then((user) => {
        if (!ignore) setDetail({ id: selectedCustomerId, data: toCustomerView(user) });
      })
      .catch((error) => {
        if (!ignore) setToast({ message: getErrorMessage(error), type: 'error' });
      });
    return () => {
      ignore = true;
    };
  }, [selectedCustomerId, reloadToken]);

  const notify = (message, type = 'success') => setToast({ message, type });
  const reload = () => setReloadToken((token) => token + 1);

  const listedCustomer = customers.find((customer) => customer.id === selectedCustomerId);
  const detailData = detail?.id === selectedCustomerId ? detail.data : null;
  const selectedCustomer =
    selectedCustomerId && (listedCustomer || detailData)
      ? { ...listedCustomer, ...detailData }
      : null;

  const pageCount = Math.max(1, Math.ceil(customers.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleCustomers = customers.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setStatusFilter(ALL);
    setPage(1);
    reload();
  };

  // Chạy một thao tác gọi API: thành công thì tải lại dữ liệu, lỗi thì báo toast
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

  const addCustomer = (form) =>
    runAction(async () => {
      const { user, credentials } = await createUser({
        Role: ROLES.CUSTOMER,
        ...toProfilePayload(form),
      });
      setAddModalOpen(false);
      setSearch('');
      setDebouncedSearch('');
      setStatusFilter(ALL);
      // Danh sách xếp theo mã tăng dần nên khách mới nằm ở trang cuối (currentPage tự kẹp lại)
      setPage(Number.MAX_SAFE_INTEGER);
      notify(
        credentials?.emailSent
          ? `Đã tạo hồ sơ ${user.FullName} và gửi thông tin đăng nhập qua email.`
          : `Đã tạo hồ sơ khách hàng ${user.FullName} thành công.`,
      );
      if (credentials?.temporaryPassword) {
        setIssuedCredentials({ name: user.FullName, credentials });
      }
    });

  const saveCustomer = (updatedCustomer) =>
    runAction(async () => {
      const user = await updateUser(updatedCustomer.id, {
        ...toProfilePayload(updatedCustomer),
        Status: STATUS_VALUES[updatedCustomer.status],
      });
      setEditingCustomer(null);
      notify(`Đã cập nhật hồ sơ ${user.FullName} thành công.`);
    });

  const lockCustomer = () =>
    runAction(async () => {
      if (!lockingCustomer) return;
      await lockUser(lockingCustomer.id);
      setLockingCustomer(null);
      notify(`Đã khóa tài khoản của ${lockingCustomer.name} thành công.`);
    });

  const unlockCustomer = (customer) =>
    runAction(async () => {
      await unlockUser(customer.id);
      notify(`Đã mở khóa tài khoản của ${customer.name} thành công.`);
    });

  const confirmAction = () =>
    runAction(async () => {
      const { type, customer } = confirm;
      if (type === 'reset') {
        const { credentials } = await resetUserPassword(customer.id);
        notify(
          credentials?.emailSent
            ? `Đã gửi mật khẩu mới cho ${customer.name} qua Email thành công.`
            : `Đã cấp lại mật khẩu cho ${customer.name}.`,
        );
        if (credentials?.temporaryPassword) {
          setIssuedCredentials({ name: customer.name, credentials });
        }
      } else {
        await deleteUser(customer.id);
        setSelectedCustomerId(null);
        notify(`Đã xóa tài khoản của ${customer.name}.`);
      }
      setConfirm(null);
    });

  const openEdit = (event, customer) => {
    event.stopPropagation();
    setEditingCustomer(customer);
  };

  const openLock = (event, customer) => {
    event.stopPropagation();
    setLockingCustomer(customer);
  };

  const headerCellClass =
    'h-12 border-b-2 border-[#DCECF8] bg-[#F8FAFC] px-3 py-3 text-sm font-bold tracking-wide text-[#526575]';
  const bodyCellClass =
    'h-12 border-b border-[#DCECF8] px-3 py-3 text-sm text-[#526575]';

  return (
    <section className="flex min-w-0 flex-col gap-4 text-[#526575]">
      <div
        aria-label="Thống kê khách hàng"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {summaryCards.map((card) => {
          const value = Number(summary[card.metric] || 0);

          return (
            <article
              key={card.metric}
              className="flex h-34 min-w-0 flex-col gap-2 rounded-xl border border-[#DCECF8] bg-white p-4.25 shadow-[0_1px_1px_rgba(0,0,0,0.05)]"
            >
              <h2 className="whitespace-nowrap text-sm font-bold" style={{ color: card.color }}>
                {card.title}
              </h2>
              <div className="flex min-h-0 flex-1 flex-col pt-1">
                <div className="flex items-baseline gap-1">
                  <span className="text-xl font-bold leading-7" style={{ color: card.color }}>
                    {String(value).padStart(2, '0')}
                  </span>
                  <span className="text-xs text-[#526575]">{card.unit}</span>
                </div>
                <p className="mt-1 text-xs text-[#526575]">{card.note}</p>
              </div>
            </article>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-[#DCECF8] bg-white p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="flex min-w-0 gap-3">
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-[#DCECF8] bg-[#F7FBFF] px-3 sm:w-92.25 sm:flex-none">
            <FiSearch aria-hidden="true" className="h-4 w-4 shrink-0 text-[#526575]" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo tên khách, số điện thoại, CCCD/Hộ chiếu..."
              className="min-w-0 flex-1 bg-transparent text-xs text-[#526575] outline-none placeholder:text-[#526575]"
              aria-label="Tìm theo tên khách, số điện thoại, CCCD/Hộ chiếu"
            />
          </label>
          <button
            type="button"
            onClick={resetFilters}
            aria-label="Làm mới bộ lọc"
            title="Làm mới bộ lọc"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCECF8] bg-white text-[#526575] hover:bg-[#F7FBFF]"
          >
            <FiRefreshCw
              aria-hidden="true"
              className={`h-4 w-4 ${loading ? 'motion-safe:animate-spin' : ''}`}
            />
          </button>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="flex h-10 items-center">
            <span className="sr-only">Lọc theo trạng thái</span>
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-[#DCECF8] bg-white px-3 py-2 text-sm text-[#526575] outline-none focus:border-[#0D8BEA] sm:w-40"
            >
              <option value={ALL}>Trạng thái: Tất cả</option>
              {customerStatuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#0D8BEA] px-4 text-sm font-bold text-white hover:bg-[#075A9C]"
          >
            <FiPlus aria-hidden="true" className="h-4 w-4" />
            Thêm khách hàng
          </button>
        </div>
      </div>

      <section className="min-w-0 overflow-hidden rounded-xl border border-[#DCECF8] bg-white">
        <header className="flex h-14 items-center justify-between border-b border-[#DCECF8] px-4 sm:px-5">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold text-[#075A9C]">Danh bạ khách hàng</h1>
            <span className="rounded-md bg-[#E8F5FF] px-2 py-1 text-xs text-[#0D8BEA]">
              {customers.length} kết quả
            </span>
          </div>
          <span className="hidden text-xs text-[#526575] sm:inline">
            Sắp xếp: Thứ tự tăng dần
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full min-w-245 table-fixed border-collapse">
            <colgroup>
              <col style={{ width: '4%' }} />
              <col style={{ width: '18%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '15%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '14%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '13%' }} />
            </colgroup>
            <thead>
              <tr>
                <th scope="col" className={`${headerCellClass} text-center`}>#</th>
                <th scope="col" className={`${headerCellClass} text-left`}>KHÁCH HÀNG</th>
                <th scope="col" className={`${headerCellClass} text-center`}>ĐIỆN THOẠI</th>
                <th scope="col" className={`${headerCellClass} text-center`}>CCCD / HỘ CHIẾU</th>
                <th scope="col" className={`${headerCellClass} text-center`}>LỊCH SỬ LƯU TRÚ</th>
                <th scope="col" className={`${headerCellClass} text-right`}>TỔNG CHI TIÊU</th>
                <th scope="col" className={`${headerCellClass} text-center`}>TRẠNG THÁI</th>
                <th scope="col" className={`${headerCellClass} text-center`}>THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {visibleCustomers.map((customer, index) => (
                <tr
                  key={customer.id}
                  onClick={() => setSelectedCustomerId(customer.id)}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setSelectedCustomerId(customer.id);
                    }
                  }}
                  tabIndex={0}
                  aria-label={`Xem hồ sơ ${customer.name}`}
                  className={`cursor-pointer transition-colors hover:bg-[#F7FBFF] focus-visible:outline-2 focus-visible:outline-[#0D8BEA] ${
                    selectedCustomerId === customer.id ? 'bg-[#E8F5FF]' : 'bg-white'
                  }`}
                >
                  <td className={`${bodyCellClass} text-center`}>
                    {(currentPage - 1) * pageSize + index + 1}
                  </td>
                  <td className={`${bodyCellClass} truncate text-left`}>
                    {customer.name}
                  </td>
                  <td className={`${bodyCellClass} text-center`}>
                    <p className="truncate">{formatPhone(customer.phone)}</p>
                  </td>
                  <td className={`${bodyCellClass} text-center`}>
                    {maskIdentification(customer.identification) || '—'}
                  </td>
                  <td className={`${bodyCellClass} text-center`}>
                    {customer.stayCount} lượt
                  </td>
                  <td className={`${bodyCellClass} text-right`}>
                    {formatCustomerCurrency(customer.totalSpent)}
                  </td>
                  <td className={`${bodyCellClass} text-center`}>
                    <CustomerStatusBadge status={customer.status} className="text-sm" />
                  </td>
                  <td className={`${bodyCellClass} text-center`}>
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        aria-label={`Xem ${customer.name}`}
                        title="Xem chi tiết"
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelectedCustomerId(customer.id);
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded text-[#526575] hover:bg-[#E8F5FF]"
                      >
                        <FiEye aria-hidden="true" className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Sửa ${customer.name}`}
                        title="Chỉnh sửa"
                        onClick={(event) => openEdit(event, customer)}
                        className="flex h-7 w-7 items-center justify-center rounded text-[#0D8BEA] hover:bg-[#E8F5FF]"
                      >
                        <FiEdit2 aria-hidden="true" className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={
                          customer.status === 'Bị khóa'
                            ? `Mở khóa ${customer.name}`
                            : `Khóa ${customer.name}`
                        }
                        title={
                          customer.status === 'Bị khóa'
                            ? 'Mở khóa tài khoản'
                            : 'Khóa tài khoản'
                        }
                        onClick={(event) =>
                          customer.status === 'Bị khóa'
                            ? (event.stopPropagation(), unlockCustomer(customer))
                            : openLock(event, customer)
                        }
                        className={`flex h-7 w-7 items-center justify-center rounded hover:bg-[#F7FBFF] disabled:opacity-50 ${
                          customer.status === 'Bị khóa'
                            ? 'text-[#2E8B57]'
                            : 'text-[#D9534F]'
                        }`}
                      >
                        {customer.status === 'Bị khóa' ? (
                          <FiUnlock aria-hidden="true" className="h-4 w-4" />
                        ) : (
                          <FiLock aria-hidden="true" className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!visibleCustomers.length && (
                <tr>
                  <td colSpan="8" className="px-4 py-10 text-center text-sm text-[#526575]">
                    {loading ? (
                      'Đang tải danh sách khách hàng...'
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
                      'Không tìm thấy khách hàng phù hợp.'
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <footer className="flex min-h-18 flex-col items-center justify-center gap-1 px-4 py-3">

          <nav aria-label="Phân trang danh sách khách hàng" className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
              aria-label="Trang trước"
              className="flex h-8 w-8 items-center justify-center rounded text-[#526575] hover:bg-[#F7FBFF] disabled:opacity-40"
            >
              <FiChevronLeft aria-hidden="true" className="h-4 w-4" />
            </button>
            {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => (
              <button
                key={pageNumber}
                type="button"
                aria-current={pageNumber === currentPage ? 'page' : undefined}
                onClick={() => setPage(pageNumber)}
                className={`h-8 min-w-8 rounded px-2 text-xs ${
                  pageNumber === currentPage
                    ? 'bg-[#0D8BEA] font-bold text-white'
                    : 'text-[#526575] hover:bg-[#F7FBFF]'
                }`}
              >
                {pageNumber}
              </button>
            ))}
            <button
              type="button"
              disabled={currentPage === pageCount}
              onClick={() => setPage(currentPage + 1)}
              aria-label="Trang sau"
              className="flex h-8 w-8 items-center justify-center rounded text-[#526575] hover:bg-[#F7FBFF] disabled:opacity-40"
            >
              <FiChevronRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </nav>
          <p className="text-xs text-[#526575]">
            {customers.length
              ? `Hiển thị ${(currentPage - 1) * pageSize + 1}–${Math.min(
                  currentPage * pageSize,
                  customers.length,
                )} trên tổng ${customers.length} khách hàng`
              : 'Không có khách hàng'}
          </p>
        </footer>
      </section>

      {addModalOpen && (
        <AddCustomerModal onClose={() => setAddModalOpen(false)} onCreate={addCustomer} />
      )}
      {editingCustomer && (
        <EditCustomerModal
          key={editingCustomer.id}
          customer={editingCustomer}
          onClose={() => setEditingCustomer(null)}
          onSave={saveCustomer}
        />
      )}
      {lockingCustomer && (
        <LockAccountModal
          customer={lockingCustomer}
          busy={busy}
          onClose={() => setLockingCustomer(null)}
          onConfirm={lockCustomer}
        />
      )}
      {selectedCustomer && (
        <CustomerDetailDrawer
          customer={selectedCustomer}
          loadingHistory={!detailData}
          canDelete={isAdmin}
          busy={busy}
          nestedModalOpen={Boolean(lockingCustomer || confirm || issuedCredentials)}
          onClose={() => setSelectedCustomerId(null)}
          onLock={setLockingCustomer}
          onUnlock={unlockCustomer}
          onResetPassword={(customer) => setConfirm({ type: 'reset', customer })}
          onDelete={(customer) => setConfirm({ type: 'delete', customer })}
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
              <strong className="font-bold">{confirm.customer.name}</strong>, gửi qua Email
              và đăng xuất mọi phiên đăng nhập hiện tại của khách.
            </>
          ) : (
            <>
              Tài khoản <strong className="font-bold">{confirm.customer.name}</strong> sẽ bị
              xóa vĩnh viễn. Chỉ xóa được tài khoản chưa phát sinh đặt phòng/hóa đơn.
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

export default CustomerPage;
