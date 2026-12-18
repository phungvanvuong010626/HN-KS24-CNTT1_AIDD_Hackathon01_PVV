import { useEffect, useRef, useState } from "react";
import { extendRental, fetchExtensionHistory, returnRental } from "../api/rentalsApi";
import { STATUS_LABELS, money } from "../format";

const EXTENDABLE = ["RESERVED", "PICKED_UP"];

export default function RentalDetailPanel({ rentalId, onChanged, onClose }) {
  const [rental, setRental] = useState(null);
  const [history, setHistory] = useState([]);
  const [newEndDate, setNewEndDate] = useState("");
  const [damageInput, setDamageInput] = useState("");
  const [message, setMessage] = useState(null);
  const panelRef = useRef(null);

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
    panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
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

  async function handleReturn(event) {
    event.preventDefault();
    const raw = damageInput.trim();
    // Empty -> not sent (backend uses 0). Digits -> number. Anything else is sent as typed so the backend rejects it (400).
    const damageFee = raw === "" ? undefined : /^-?\d+$/.test(raw) ? Number(raw) : raw;
    try {
      const data = await returnRental(rentalId, damageFee);
      setRental(data.rental);
      const r = data.rental;
      setMessage({
        type: "ok",
        text: `Đã trả máy. Phí trễ ${money(r.lateFee)}, phí hư hỏng ${money(r.damageFee)}, hoàn cọc ${money(r.refundAmount)}, thu thêm ${money(r.extraCharge)}`,
      });
      setDamageInput("");
      onChanged();
    } catch (err) {
      setMessage({ type: "err", text: err.message });
    }
  }

  if (!rental) {
    return (
      <div className="card" ref={panelRef}>
        {message ? <div className={`banner ${message.type}`}>{message.text}</div> : "Đang tải..."}
      </div>
    );
  }

  return (
    <div className="card" ref={panelRef}>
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
        {rental.status === "RETURNED" && (
          <>
            <div><span>Ngày trả</span>{rental.returnedDate}</div>
            <div><span>Phí trễ</span>{money(rental.lateFee)}</div>
            <div><span>Phí hư hỏng</span>{money(rental.damageFee)}</div>
            <div><span>Hoàn cọc</span>{money(rental.refundAmount)}</div>
            <div><span>Thu thêm</span>{money(rental.extraCharge)}</div>
          </>
        )}
      </div>

      {EXTENDABLE.includes(rental.status) && (
        <form className="inline-form" onSubmit={handleExtend}>
          <label>
            Ngày trả mới <input type="date" value={newEndDate} onChange={(e) => setNewEndDate(e.target.value)} />
          </label>
          <button type="submit">Gia hạn</button>
        </form>
      )}

      {rental.status === "PICKED_UP" && (
        <form className="inline-form" onSubmit={handleReturn}>
          <label>
            Phí hư hỏng (VND){" "}
            <input placeholder="Để trống = 0" value={damageInput} onChange={(e) => setDamageInput(e.target.value)} />
          </label>
          <button type="submit">Trả máy</button>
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
