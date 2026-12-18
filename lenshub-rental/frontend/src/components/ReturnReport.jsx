import { useState } from "react";
import { fetchReturnReport } from "../api/rentalsApi";
import { money } from "../format";

export default function ReturnReport({ today }) {
  const [range, setRange] = useState({ from: "", to: "" });
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    try {
      setReport(await fetchReturnReport(range.from, range.to));
      setError(null);
    } catch (err) {
      setReport(null);
      setError(err.message);
    }
  }

  return (
    <div className="card">
      <h3>Báo cáo trả máy</h3>
      <form className="inline-form" onSubmit={handleSubmit}>
        <label>
          Từ ngày <input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
        </label>
        <label>
          Đến ngày <input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
        </label>
        <button type="submit">Xem báo cáo</button>
        {today && <span className="meta">Ngày hệ thống: {today}</span>}
      </form>
      {error && <div className="banner err">{error}</div>}
      {report && (
        <>
          <div className="facts">
            <div><span>Số đơn đã trả</span>{report.returnedCount}</div>
            <div><span>Số đơn trả trễ</span>{report.lateCount}</div>
            <div><span>Tỷ lệ trả trễ</span>{report.lateRate}%</div>
            <div><span>Doanh thu</span>{money(report.revenue)}</div>
            <div><span>Khoảng ngày</span>{report.from} → {report.to}</div>
          </div>
          {report.rentals.length > 0 && (
            <table>
              <thead>
                <tr>
                  <th>ID</th><th>Thiết bị</th><th>Kỳ thuê</th><th>Ngày trả</th><th>Tiền thuê</th><th>Gia hạn</th><th>Phí trễ</th><th>Hư hỏng</th>
                </tr>
              </thead>
              <tbody>
                {report.rentals.map((r) => (
                  <tr key={r.id}>
                    <td>{r.id}</td>
                    <td>{r.device?.name}</td>
                    <td>{r.startDate} → {r.endDate}</td>
                    <td>{r.returnedDate}</td>
                    <td>{money(r.rentalFee)}</td>
                    <td>{money(r.extensionFee)}</td>
                    <td>{money(r.lateFee)}</td>
                    <td>{money(r.damageFee)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  );
}
