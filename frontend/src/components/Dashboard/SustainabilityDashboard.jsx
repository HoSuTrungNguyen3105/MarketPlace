import React from "react";
import { gql, useQuery } from "@apollo/client";
import { CATEGORIES } from "../../lib/categories";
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

// Sustainability Dashboard — chỉ số tác động lấy thật qua GraphQL:
// sustainabilityStats (trước đây là REST /api/stats/sustainability).
// Không tự ước tính CO2/rác thải vì chưa có hệ số tham chiếu được xác thực.
const SUSTAINABILITY_QUERY = gql`
  query ReuseHubSustainability {
    sustainabilityStats {
      totalReusedItems
      totalGivenItems
      totalExchangedItems
      totalParticipants
      topReusedCategories {
        category
        count
      }
      reuseTrend {
        month
        count
      }
    }
  }
`;

const SustainabilityDashboard = () => {
  const { data, loading, error } = useQuery(SUSTAINABILITY_QUERY);

  if (error) return <ErrorState message={error.message} />;
  if (loading || !data) return <LoadingState />;

  const stats = data.sustainabilityStats;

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
