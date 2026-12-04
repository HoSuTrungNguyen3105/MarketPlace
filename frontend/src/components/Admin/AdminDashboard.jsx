import React from "react";
import { Link } from "react-router-dom";
import { gql, useQuery } from "@apollo/client";
import { CATEGORIES } from "../../lib/categories";
import {
  DistributionBars,
  EmptyState,
  ErrorState,
  LoadingState,
  MonthlyBars,
  NEUTRAL,
  NEUTRAL_LIGHT,
  PRIMARY,
  Section,
  StatCard,
} from "../Dashboard/widgets";

const categoryName = (id) =>
  CATEGORIES.find((c) => c.id === Number(id))?.name || `Danh mục ${id}`;

// Admin Dashboard — số liệu thật qua GraphQL: adminStats
// (trước đây là REST /api/stats/admin, đã chuyển sang GraphQL).
const ADMIN_STATS_QUERY = gql`
  query ReuseHubAdminStats {
    adminStats {
      totalUsers
      totalProducts
      availableProducts
      completedTransactions
      pendingRequests
      reportedProducts
      listingDistribution {
        GIVE
        SWAP
        SELL
      }
      popularCategories {
        category
        count
      }
      userGrowth {
        month
        count
      }
      productListings {
        month
        count
      }
      recentActivities {
        newUsers {
          _id
          username
          role
          createdAt
        }
        newPosts {
          _id
          title
          listingType
          createdAt
        }
        reports {
          _id
          title
          reportsCount
        }
      }
    }
  }
`;

const AdminDashboard = () => {
  const { data, loading, error } = useQuery(ADMIN_STATS_QUERY);

  if (error) return <ErrorState message={error.message} />;
  if (loading || !data) return <LoadingState />;

  const stats = data.adminStats;
  const dist = stats.listingDistribution || {};

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-800">Tổng quan quản trị</h2>
      <p className="text-gray-500 text-sm mt-1">
        Số liệu trực tiếp từ cơ sở dữ liệu ReUseHub.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
        <StatCard label="Tổng người dùng" value={stats.totalUsers} />
        <StatCard label="Tổng bài đăng" value={stats.totalProducts} />
        <StatCard
          label="Bài đang có sẵn"
          value={stats.availableProducts}
        />
        <StatCard
          label="Giao dịch hoàn tất"
          value={stats.completedTransactions}
        />
        <StatCard
          label="Bài chờ kiểm duyệt"
          value={stats.pendingRequests}
        />
        <StatCard
          label="Bài bị báo cáo"
          value={stats.reportedProducts}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Section title="Phân bố GIVE / SWAP / SELL">
          <DistributionBars
            data={[
              { label: "Tặng (GIVE)", count: dist.GIVE || 0, color: PRIMARY },
              { label: "Trao đổi (SWAP)", count: dist.SWAP || 0, color: NEUTRAL },
              { label: "Bán (SELL)", count: dist.SELL || 0, color: NEUTRAL_LIGHT },
            ]}
          />
        </Section>

        <Section title="Danh mục phổ biến">
          {stats.popularCategories?.length ? (
            <DistributionBars
              data={stats.popularCategories.map((c, i) => ({
                label: categoryName(c.category),
                count: c.count,
                color: i === 0 ? PRIMARY : NEUTRAL,
              }))}
            />
          ) : (
            <EmptyState message="Chưa có bài đăng nào." />
          )}
        </Section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Section title="Tăng trưởng người dùng (6 tháng)">
          <MonthlyBars data={stats.userGrowth} />
        </Section>
        <Section title="Bài đăng theo tháng (6 tháng)">
          <MonthlyBars data={stats.productListings} color={NEUTRAL} />
        </Section>
      </div>

      <Section title="Hoạt động gần đây">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div>
            <h4 className="font-semibold text-gray-700 mb-2">Người dùng mới</h4>
            {stats.recentActivities?.newUsers?.length ? (
              <ul className="text-sm text-gray-600 space-y-1">
                {stats.recentActivities.newUsers.map((u) => (
                  <li key={u._id}>
                    {u.username} · {u.role} ·{" "}
                    {new Date(u.createdAt).toLocaleDateString("vi-VN")}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState message="Chưa có người dùng nào." />
            )}
          </div>
          <div>
            <h4 className="font-semibold text-gray-700 mb-2">Bài đăng mới</h4>
            {stats.recentActivities?.newPosts?.length ? (
              <ul className="text-sm text-gray-600 space-y-1">
                {stats.recentActivities.newPosts.map((p) => (
                  <li key={p._id}>
                    {p.title} · {p.listingType} ·{" "}
                    {new Date(p.createdAt).toLocaleDateString("vi-VN")}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState message="Chưa có bài đăng nào." />
            )}
          </div>
          <div>
            <h4 className="font-semibold text-gray-700 mb-2">Báo cáo mới</h4>
            {stats.recentActivities?.reports?.length ? (
              <ul className="text-sm text-gray-600 space-y-1">
                {stats.recentActivities.reports.map((p) => (
                  <li key={p._id}>
                    {p.title} · {p.reportsCount} lượt báo cáo
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState message="Chưa có báo cáo nào." />
            )}
          </div>
        </div>
      </Section>

      <Section title="Thao tác nhanh">
        <div className="flex flex-wrap gap-3">
          <Link
            to="/admin/users"
            className="text-white px-4 py-2 rounded text-sm"
            style={{ backgroundColor: PRIMARY }}
          >
            Quản lý người dùng
          </Link>
          <Link
            to="/admin/posts"
            className="text-white px-4 py-2 rounded text-sm"
            style={{ backgroundColor: PRIMARY }}
          >
            Quản lý bài đăng
          </Link>
          <Link
            to="/create-post"
            className="border border-gray-300 text-gray-700 px-4 py-2 rounded text-sm"
          >
            Thêm danh mục / đăng bài
          </Link>
        </div>
      </Section>
    </div>
  );
};

export default AdminDashboard;
