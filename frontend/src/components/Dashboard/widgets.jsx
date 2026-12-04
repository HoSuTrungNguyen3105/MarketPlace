import React from "react";
import "./dashboard.css";

// Widget dùng chung cho các Dashboard (Admin / User / Sustainability).
// Chỉ dùng màu & phong cách sẵn có của site: primary #007bff (hover #0056b3),
// nền trắng, viền xám, bo góc lg, shadow-sm — không thêm palette mới.

export const PRIMARY = "#007bff";
export const PRIMARY_DARK = "#0056b3";
export const NEUTRAL = "#6c757d";
export const NEUTRAL_LIGHT = "#adb5bd";

export const StatCard = ({ label, value, sub }) => (
  <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-5">
    <p className="text-sm text-gray-500">{label}</p>
    <p className="text-3xl font-bold text-gray-800 mt-1">
      {value === null || value === undefined ? "—" : value}
    </p>
    {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
  </div>
);

export const Section = ({ title, children, action }) => (
  <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-5 mt-6">
    <div className="flex items-center justify-between mb-4">
      <h3 className="text-lg font-semibold text-gray-800">{title}</h3>
      {action}
    </div>
    {children}
  </div>
);

export const EmptyState = ({ message }) => (
  <p className="text-gray-500 text-sm py-6 text-center">{message}</p>
);

export const ErrorState = ({ message }) => (
  <p className="text-red-500 text-sm py-6 text-center">
    {message || "Không tải được dữ liệu. Vui lòng thử lại sau."}
  </p>
);

export const LoadingState = () => (
  <p className="text-gray-500 text-sm py-6 text-center">Đang tải dữ liệu...</p>
);

// Biểu đồ cột đơn giản bằng CSS thuần cho chuỗi theo tháng [{month, count}]
export const MonthlyBars = ({ data, color = PRIMARY }) => {
  if (!data || data.length === 0) {
    return <EmptyState message="Chưa có dữ liệu theo thời gian." />;
  }
  const max = Math.max(...data.map((d) => d.count), 1);
  return (
    <div>
      <div className="flex items-end gap-2 h-40">
        {data.map((d) => (
          <div
            key={d.month}
            className="flex-1 flex flex-col items-center justify-end h-full"
          >
            <span className="text-xs text-gray-600 mb-1">{d.count}</span>
            <div
              className="w-full rounded-t"
              style={{
                backgroundColor: color,
                height: `${Math.max(2, (d.count / max) * 100)}%`,
              }}
              title={`${d.month}: ${d.count}`}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-2 mt-2">
        {data.map((d) => (
          <div
            key={d.month}
            className="flex-1 text-center text-[11px] text-gray-400 truncate"
          >
            {d.month.slice(5)}/{d.month.slice(0, 4)}
          </div>
        ))}
      </div>
    </div>
  );
};

// Thanh ngang tỉ lệ cho phân bố (distribution) [{label, count, color}]
export const DistributionBars = ({ data }) => {
  const total = data.reduce((sum, d) => sum + d.count, 0);
  if (total === 0) {
    return <EmptyState message="Chưa có dữ liệu phân bố." />;
  }
  return (
    <div className="space-y-3">
      {data.map((d) => (
        <div key={d.label}>
          <div className="flex justify-between text-sm text-gray-600 mb-1">
            <span>{d.label}</span>
            <span>
              {d.count} ({Math.round((d.count / total) * 100)}%)
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded h-3">
            <div
              className="h-3 rounded"
              style={{
                width: `${(d.count / total) * 100}%`,
                backgroundColor: d.color,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};
