import { useEffect, useState } from "react";
import { createRental, fetchDevices, fetchHealth, fetchRentals, pickUpRental } from "./api/rentalsApi";
import RentalDetailPanel from "./components/RentalDetailPanel";
import ReturnReport from "./components/ReturnReport";
import { CATEGORY_LABELS, STATUS_LABELS, money } from "./format";

const INITIAL_FORM = {
  deviceId: "1",
  customerName: "",
  startDate: "2026-12-24",
  endDate: "2026-12-25",
};

export default function App() {
  const [today, setToday] = useState("...");
  const [devices, setDevices] = useState([]);
  const [rentals, setRentals] = useState([]);
  const [form, setForm] = useState(INITIAL_FORM);
  const [filters, setFilters] = useState({ status: "", category: "", date: "" });
  const [banner, setBanner] = useState(null);
  const [selectedId, setSelectedId] = useState(null);

  async function refreshList(nextFilters = filters) {
    try {
      const [healthData, rentalsData] = await Promise.all([fetchHealth(), fetchRentals(nextFilters)]);
      setToday(healthData.today);
      setRentals(rentalsData.rentals);
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  useEffect(() => {
    refreshList();
    fetchDevices()
      .then((data) => setDevices(data.devices))
      .catch((err) => setBanner({ type: "err", text: err.message }));
  }, []);

  async function handleCreate(event) {
    event.preventDefault();
    try {
      const data = await createRental({ ...form, deviceId: Number(form.deviceId) });
      setBanner({ type: "ok", text: `Đã tạo đơn #${data.rental.id}` });
      setForm(INITIAL_FORM);
      await refreshList();
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  async function handlePickUp(rental) {
    try {
      await pickUpRental(rental.id);
      setBanner({ type: "ok", text: `Đã nhận máy đơn #${rental.id}` });
      await refreshList();
    } catch (err) {
      setBanner({ type: "err", text: `Đơn #${rental.id}: ${err.message}` });
    }
  }

  function changeFilter(field, value) {
    const next = { ...filters, [field]: value };
    setFilters(next);
    refreshList(next);
  }

  return (
    <div>
      <h1>LensHub</h1>
      <div className="meta">Quản lý thuê thiết bị chụp ảnh · Ngày hệ thống: {today}</div>

      {banner && (
        <div className={`banner sticky ${banner.type}`} onClick={() => setBanner(null)} title="Bấm để ẩn">
          {banner.text}
        </div>
      )}

      <div className="card">
        <h3>Tạo đơn thuê</h3>
        <form className="form-grid" onSubmit={handleCreate}>
          <select value={form.deviceId} onChange={(e) => setForm({ ...form, deviceId: e.target.value })}>
            {devices.map((device) => (
              <option key={device.id} value={device.id}>
                {device.name} ({money(device.dailyRate)}/ngày)
              </option>
            ))}
          </select>
          <input
            placeholder="Tên khách"
            value={form.customerName}
            onChange={(e) => setForm({ ...form, customerName: e.target.value })}
          />
          <span />
          <label>
            Từ ngày <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
          </label>
          <label>
            Đến ngày <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
          </label>
          <button type="submit">Tạo đơn</button>
        </form>
      </div>

      {selectedId && (
        <RentalDetailPanel
          key={selectedId}
          rentalId={selectedId}
          onChanged={() => refreshList()}
          onClose={() => setSelectedId(null)}
        />
      )}

      <div className="card">
        <div className="filter-row">
          <select value={filters.status} onChange={(e) => changeFilter("status", e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <select value={filters.category} onChange={(e) => changeFilter("category", e.target.value)}>
            <option value="">Tất cả loại thiết bị</option>
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <label>
            Đang thuê vào ngày <input type="date" value={filters.date} onChange={(e) => changeFilter("date", e.target.value)} />
          </label>
        </div>
        <table>
          <thead>
            <tr>
              <th>ID</th><th>Thiết bị</th><th>Khách</th><th>Thời gian</th><th>Tiền thuê + gia hạn</th><th>Cọc</th><th>Gia hạn</th><th>Trạng thái</th><th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {rentals.map((rental) => (
              <tr key={rental.id}>
                <td>{rental.id}</td>
                <td>{rental.device?.name}</td>
                <td>{rental.customerName}</td>
                <td>{rental.startDate} → {rental.endDate}</td>
                <td>{money(rental.rentalFee + rental.extensionFee)}</td>
                <td>{money(rental.deposit)}</td>
                <td>{rental.extensionCount} lần</td>
                <td>{STATUS_LABELS[rental.status] || rental.status}</td>
                <td>
                  {rental.status === "RESERVED" && (
                    <button type="button" className="small" onClick={() => handlePickUp(rental)}>Nhận máy</button>
                  )}
                  {(rental.status === "RESERVED" || rental.status === "PICKED_UP") && (
                    <button type="button" className="small" onClick={() => setSelectedId(rental.id)}>Gia hạn</button>
                  )}
                  {rental.status === "PICKED_UP" && (
                    <button type="button" className="small" onClick={() => setSelectedId(rental.id)}>Trả máy</button>
                  )}
                  <button type="button" className="small secondary" onClick={() => setSelectedId(rental.id)}>Lịch sử</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ReturnReport today={today} />
    </div>
  );
}
