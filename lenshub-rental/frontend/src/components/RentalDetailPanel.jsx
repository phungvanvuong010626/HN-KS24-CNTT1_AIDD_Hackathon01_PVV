import { useEffect, useState } from "react";
import { extendRental, fetchExtensionHistory } from "../api/rentalsApi";
import { STATUS_LABELS, money } from "../format";

const EXTENDABLE = ["RESERVED", "PICKED_UP"];

export default function RentalDetailPanel({ rentalId, onChanged, onClose }) {
  const [rental, setRental] = useState(null);
  const [history, setHistory] = useState([]);
  const [newEndDate, setNewEndDate] = useState("");
  const [message, setMessage] = useState(null);

  async function load() {
    try {
      const data = await fetchExtensionHistory(rentalId);
      setRental(data.rental);
      setHistory(data.history);
    } catch (err) {
      setMessage({ type: "err", text: err.message });
    }
  }

  useEffect(() => {
    setMessage(null);
    setNewEndDate("");
    load();
  }, [rentalId]);

  async function handleExtend(event) {
    event.preventDefault();
    try {
      const data = await extendRental(rentalId, newEndDate);
      setRental(data.rental);
      setHistory(data.history);
      setMessage({ type: "ok", text: `Đã gia hạn đến ${data.rental.endDate}, phí lần này ${money(data.fee)}` });
      setNewEndDate("");
      onChanged();
    } catch (err) {
      setMessage({ type: "err", text: err.message });
    }
  }

  if (!rental) {
    return (
      <div className="card">
        {message ? <div className={`banner ${message.type}`}>{message.text}</div> : "Đang tải..."}
      </div>
    );
  }

  return (
    <div className="card">
      <div className="panel-head">
        <h3>
          Đơn #{rental.id} · {rental.device?.name} · {rental.customerName}
        </h3>
        <button type="button" className="secondary small" onClick={onClose}>Đóng</button>
      </div>

      {message && <div className={`banner ${message.type}`}>{message.text}</div>}

      <div className="facts">
        <div><span>Trạng thái</span>{STATUS_LABELS[rental.status] || rental.status}</div>
        <div><span>Kỳ thuê</span>{rental.startDate} → {rental.endDate}</div>
        <div><span>Tiền thuê</span>{money(rental.rentalFee)}</div>
        <div><span>Tiền cọc</span>{money(rental.deposit)}</div>
        <div><span>Số lần gia hạn</span>{rental.extensionCount}</div>
        <div><span>Phí gia hạn</span>{money(rental.extensionFee)}</div>
      </div>

      {EXTENDABLE.includes(rental.status) && (
        <form className="inline-form" onSubmit={handleExtend}>
          <label>
            Ngày trả mới <input type="date" value={newEndDate} onChange={(e) => setNewEndDate(e.target.value)} />
          </label>
          <button type="submit">Gia hạn</button>
        </form>
      )}

      <h4>Lịch sử gia hạn</h4>
      {history.length === 0 ? (
        <div className="meta">Chưa có lần gia hạn nào được ghi nhận.</div>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Lần</th><th>Ngày kết thúc cũ</th><th>Ngày kết thúc mới</th><th>Số ngày thêm</th><th>Phí</th><th>Ngày thực hiện</th>
            </tr>
          </thead>
          <tbody>
            {history.map((item, index) => (
              <tr key={item.id}>
                <td>{index + 1}</td>
                <td>{item.oldEndDate}</td>
                <td>{item.newEndDate}</td>
                <td>{item.addedDays}</td>
                <td>{money(item.fee)}</td>
                <td>{item.createdDate}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
