import React, { useEffect, useState } from "react";
import { axiosInstance } from "../../lib/axios";
import { CATEGORIES } from "../../store/userPostStore";
import {
  DistributionBars,
  EmptyState,
  ErrorState,
  LoadingState,
  MonthlyBars,
  NEUTRAL,
  PRIMARY,
  Section,
  StatCard,
} from "./widgets";

const categoryName = (id) =>
  CATEGORIES.find((c) => c.id === Number(id))?.name || `Danh mục ${id}`;

// Sustainability Dashboard — chỉ số tác động lấy thật từ GET /api/stats/sustainability.
// Không tự ước tính CO2/rác thải vì chưa có hệ số tham chiếu được xác thực.
const SustainabilityDashboard = () => {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    axiosInstance
      .get("/stats/sustainability")
      .then((res) => setStats(res.data.data))
      .catch((err) =>
        setError(err.response?.data?.message || "Không tải được dữ liệu.")
      );
  }, []);

  if (error) return <ErrorState message={error} />;
  if (!stats) return <LoadingState />;

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-800">
        Tác động tái sử dụng
      </h2>
      <p className="text-gray-500 text-sm mt-1">
        Mỗi món đồ được dùng lại là một món đồ không trở thành rác. Số liệu
        dưới đây đếm trực tiếp từ các bài đăng đã hoàn tất trên ReUseHub.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        <StatCard
          label="Món đồ đã được tái sử dụng"
          value={stats.totalReusedItems}
        />
        <StatCard label="Món đồ đã tặng" value={stats.totalGivenItems} />
        <StatCard
          label="Món đồ đã trao đổi"
          value={stats.totalExchangedItems}
        />
        <StatCard
          label="Người tham gia đăng đồ"
          value={stats.totalParticipants}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Section title="Danh mục được tái sử dụng nhiều nhất">
          {stats.topReusedCategories?.length ? (
            <DistributionBars
              data={stats.topReusedCategories.map((c, i) => ({
                label: categoryName(c.category),
                count: c.count,
                color: i === 0 ? PRIMARY : NEUTRAL,
              }))}
            />
          ) : (
            <EmptyState message="Chưa có món đồ nào hoàn tất tái sử dụng." />
          )}
        </Section>

        <Section title="Đồ tái sử dụng theo tháng (6 tháng)">
          <MonthlyBars data={stats.reuseTrend} />
        </Section>
      </div>
    </div>
  );
};

export default SustainabilityDashboard;
