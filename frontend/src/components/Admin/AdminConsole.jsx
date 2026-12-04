import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { gql, useQuery } from "@apollo/client";
import {
  FiCheckCircle,
  FiChevronsLeft,
  FiChevronsRight,
  FiFlag,
  FiGrid,
  FiHome,
  FiLayers,
  FiLayout,
  FiList,
  FiLogOut,
  FiPieChart,
  FiPlusCircle,
  FiShoppingCart,
  FiSun,
  FiUserPlus,
  FiUsers,
} from "react-icons/fi";
import { CATEGORIES } from "../../lib/categories";
import { listingTypeLabel, statusLabel } from "../../lib/listing";
import "./AdminConsole.css";

// Trang admin kiểu console: sidebar trái thu gọn được + thẻ số liệu +
// biểu đồ tròn trạng thái + bảng danh mục/bài đăng + cột hoạt động gần đây.
// Số liệu thật qua GraphQL adminStats (giống trang /admin, trình bày lại).

const CONSOLE_QUERY = gql`
  query ReuseHubAdminConsole {
    adminStats {
      totalUsers
      totalProducts
      availableProducts
      completedTransactions
      pendingRequests
      reportedProducts
      statusCounts {
        available
        reserved
        completed
        hidden
        pending
      }
      popularCategories {
        category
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
          status
          createdAt
        }
        reports {
          _id
          title
          reportsCount
          createdAt
        }
      }
    }
  }
`;

const STATUS_META = [
  { key: "available", label: "Đang có sẵn", color: "#0bbfa5" },
  { key: "reserved", label: "Đã đặt trước", color: "#4a7dff" },
  { key: "completed", label: "Đã hoàn tất", color: "#6c4cf1" },
  { key: "pending", label: "Chờ kiểm duyệt", color: "#f5b921" },
  { key: "hidden", label: "Đã ẩn", color: "#f0564f" },
];

const NAV_ITEMS = [
  { to: "/admin-dashboard", icon: FiHome, label: "Tổng quan", active: true },
  { to: "/admin/productlist", icon: FiList, label: "Bài đăng" },
  { to: "/admin/userlist", icon: FiUsers, label: "Người dùng" },
  { to: "/admin/orderlist", icon: FiShoppingCart, label: "Đơn hàng" },
  { to: "/sustainability", icon: FiPieChart, label: "Tác động tái sử dụng" },
  { to: "/dashboard", icon: FiGrid, label: "Dashboard của tôi" },
  { to: "/admin", icon: FiLayout, label: "Tổng quan (bản cũ)" },
];

const categoryName = (id) =>
  CATEGORIES.find((c) => c.id === Number(id))?.name || `Danh mục ${id}`;

const timeAgo = (isoString) => {
  if (!isoString) return "";
  const diff = Date.now() - new Date(isoString).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "vừa xong";
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} ngày trước`;
  return new Date(isoString).toLocaleDateString("vi-VN");
};

const STATUS_BADGE = {
  AVAILABLE: "#0bbfa5",
  active: "#0bbfa5",
  RESERVED: "#4a7dff",
  COMPLETED: "#6c4cf1",
  archived: "#6c4cf1",
  HIDDEN: "#f0564f",
  deleted: "#f0564f",
  REJECTED: "#f0564f",
};

// Biểu đồ tròn (donut) bằng SVG thuần — không thêm thư viện chart.
const Donut = ({ segments }) => {
  const total = segments.reduce((sum, s) => sum + s.count, 0);
  const R = 70;
  const C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="ac-donut-wrap">
      <svg viewBox="0 0 180 180" className="ac-donut">
        <circle cx="90" cy="90" r={R} fill="none" stroke="#eef0f4" strokeWidth="26" />
        {total > 0 &&
          segments
            .filter((s) => s.count > 0)
            .map((s) => {
              const frac = s.count / total;
              const dash = frac * C;
              const offset = -acc * C;
              acc += frac;
              return (
                <circle
                  key={s.key}
                  cx="90"
                  cy="90"
                  r={R}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="26"
                  strokeDasharray={`${dash} ${C - dash}`}
                  strokeDashoffset={offset}
                  transform="rotate(-90 90 90)"
                />
              );
            })}
      </svg>
      <div className="ac-donut-center">
        <span className="ac-donut-total">{total}</span>
        <span className="ac-donut-label">bài đăng</span>
      </div>
    </div>
  );
};

const AdminConsole = () => {
  const { userInfo } = useSelector((state) => state.userLogin);
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem("ac_sidebar_collapsed") === "1"
  );
  const { data, loading, error } = useQuery(CONSOLE_QUERY, {
    skip: !userInfo || !userInfo.isAdmin,
  });

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      localStorage.setItem("ac_sidebar_collapsed", prev ? "0" : "1");
      return !prev;
    });
  };

  const activity = useMemo(() => {
    const acts = data?.adminStats?.recentActivities;
    if (!acts) return [];
    const items = [
      ...acts.newUsers.map((u) => ({
        id: `u-${u._id}`,
        icon: FiUserPlus,
        color: "#0bbfa5",
        title: "Người dùng mới đăng ký",
        sub: `${u.username} · ${u.role}`,
        at: u.createdAt,
      })),
      ...acts.newPosts.map((p) => ({
        id: `p-${p._id}`,
        icon: FiPlusCircle,
        color: "#4a7dff",
        title: "Bài đăng mới",
        sub: p.title,
        at: p.createdAt,
      })),
      ...acts.reports.map((p) => ({
        id: `r-${p._id}`,
        icon: FiFlag,
        color: "#f0564f",
        title: "Bài đăng bị báo cáo",
        sub: `${p.title} · ${p.reportsCount} lượt báo cáo`,
        at: p.createdAt,
      })),
    ];
    return items
      .sort((a, b) => new Date(b.at) - new Date(a.at))
      .slice(0, 8);
  }, [data]);

  const stats = data?.adminStats;
  const segments = STATUS_META.map((m) => ({
    ...m,
    count: stats?.statusCounts?.[m.key] || 0,
  }));
  const maxCategory = Math.max(
    ...(stats?.popularCategories || []).map((c) => c.count),
    1
  );
  const todayLabel = new Date().toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return (
    <div className="ac-shell">
      <aside className={`ac-side${collapsed ? " ac-side-collapsed" : ""}`}>
        <div className="ac-logo">
          <span className="ac-logo-mark">R</span>
          {!collapsed && <span className="ac-logo-text">ReUseHub</span>}
        </div>

        <nav className="ac-nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to + item.label}
                to={item.to}
                className={`ac-nav-item${item.active ? " ac-nav-active" : ""}`}
                title={collapsed ? item.label : undefined}
              >
                <Icon className="ac-nav-icon" />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="ac-side-bottom">
          <Link to="/" className="ac-nav-item" title={collapsed ? "Về trang chủ" : undefined}>
            <FiLogOut className="ac-nav-icon" />
            {!collapsed && <span>Về trang chủ</span>}
          </Link>
          <button
            type="button"
            className="ac-collapse-btn"
            onClick={toggleCollapsed}
            title={collapsed ? "Mở rộng sidebar" : "Thu gọn sidebar"}
          >
            {collapsed ? <FiChevronsRight /> : <FiChevronsLeft />}
            {!collapsed && <span>Thu gọn</span>}
          </button>
        </div>
      </aside>

      <main className="ac-main">
        {!userInfo ? (
          <div className="ac-notice">
            <h2>Vui lòng đăng nhập</h2>
            <p>Trang quản trị chỉ dành cho tài khoản admin đã đăng nhập.</p>
            <Link to="/login" className="ac-notice-btn">
              Đăng nhập
            </Link>
          </div>
        ) : !userInfo.isAdmin || error ? (
          <div className="ac-notice">
            <h2>Chỉ dành cho admin</h2>
            <p>Tài khoản của bạn không có quyền xem trang quản trị này.</p>
            <Link to="/" className="ac-notice-btn">
              Về trang chủ
            </Link>
          </div>
        ) : loading || !stats ? (
          <div className="ac-notice">
            <p>Đang tải dữ liệu...</p>
          </div>
        ) : (
          <>
            <div className="ac-topbar">
              <div>
                <h1 className="ac-greeting">Xin chào, {userInfo.name}</h1>
                <p className="ac-date">
                  <FiSun /> <em>{todayLabel}</em>
                </p>
              </div>
              <div className="ac-user-chip">
                <span className="ac-avatar">
                  {(userInfo.name || "A").charAt(0).toUpperCase()}
                </span>
                <span className="ac-user-meta">
                  <strong>{userInfo.name}</strong>
                  <small>Admin</small>
                </span>
              </div>
            </div>

            <div className="ac-content">
              <div className="ac-center">
                <div className="ac-cards">
                  <div className="ac-card ac-card-primary">
                    <div className="ac-card-text">
                      <span className="ac-card-label">Tổng bài đăng</span>
                      <span className="ac-card-value">{stats.totalProducts}</span>
                      <span className="ac-card-sub">
                        {stats.availableProducts} đang có sẵn
                      </span>
                    </div>
                    <FiLayers className="ac-card-watermark" />
                  </div>
                  <div className="ac-card">
                    <div className="ac-card-text">
                      <span className="ac-card-label">Tổng người dùng</span>
                      <span className="ac-card-value ac-value-purple">
                        {stats.totalUsers}
                      </span>
                      <span className="ac-card-sub">
                        {stats.pendingRequests} bài chờ kiểm duyệt
                      </span>
                    </div>
                    <FiUsers className="ac-card-watermark ac-watermark-light" />
                  </div>
                  <div className="ac-card">
                    <div className="ac-card-text">
                      <span className="ac-card-label">Giao dịch hoàn tất</span>
                      <span className="ac-card-value ac-value-purple">
                        {stats.completedTransactions}
                      </span>
                      <span className="ac-card-sub">
                        {stats.reportedProducts} bài bị báo cáo
                      </span>
                    </div>
                    <FiCheckCircle className="ac-card-watermark ac-watermark-light" />
                  </div>
                </div>

                <div className="ac-row">
                  <section className="ac-panel ac-panel-donut">
                    <h3 className="ac-panel-title">Bài đăng theo trạng thái</h3>
                    <Donut segments={segments} />
                    <div className="ac-legend">
                      {segments.map((s) => (
                        <div key={s.key} className="ac-legend-item">
                          <span
                            className="ac-legend-dot"
                            style={{ backgroundColor: s.color }}
                          />
                          <span className="ac-legend-label">{s.label}</span>
                          <strong>{s.count}</strong>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="ac-panel ac-panel-grow">
                    <h3 className="ac-panel-title">Danh mục phổ biến</h3>
                    {stats.popularCategories.length === 0 ? (
                      <p className="ac-empty">Chưa có bài đăng nào.</p>
                    ) : (
                      <table className="ac-table">
                        <thead>
                          <tr>
                            <th>Tên danh mục</th>
                            <th>Số bài</th>
                            <th>Tỉ trọng</th>
                          </tr>
                        </thead>
                        <tbody>
                          {stats.popularCategories.map((c) => (
                            <tr key={c.category}>
                              <td className="ac-cell-strong">
                                {categoryName(c.category)}
                              </td>
                              <td>{c.count}</td>
                              <td>
                                <div className="ac-bar">
                                  <div
                                    className="ac-bar-fill"
                                    style={{
                                      width: `${(c.count / maxCategory) * 100}%`,
                                    }}
                                  />
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </section>
                </div>

                <section className="ac-panel">
                  <div className="ac-panel-head">
                    <h3 className="ac-panel-title">Bài đăng mới nhất</h3>
                    <Link to="/admin/productlist" className="ac-view-all">
                      xem tất cả
                    </Link>
                  </div>
                  {stats.recentActivities.newPosts.length === 0 ? (
                    <p className="ac-empty">Chưa có bài đăng nào.</p>
                  ) : (
                    <table className="ac-table">
                      <thead>
                        <tr>
                          <th>Tiêu đề</th>
                          <th>Hình thức</th>
                          <th>Trạng thái</th>
                          <th>Ngày đăng</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stats.recentActivities.newPosts.map((p) => (
                          <tr key={p._id}>
                            <td className="ac-cell-strong">{p.title}</td>
                            <td>{listingTypeLabel(p.listingType)}</td>
                            <td>
                              <span
                                className="ac-badge"
                                style={{
                                  backgroundColor:
                                    STATUS_BADGE[p.status] || "#6c757d",
                                }}
                              >
                                {statusLabel(p.status)}
                              </span>
                            </td>
                            <td>
                              {new Date(p.createdAt).toLocaleDateString("vi-VN")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </section>
              </div>

              <aside className="ac-rail">
                <div className="ac-panel-head">
                  <h3 className="ac-panel-title">Hoạt động gần đây</h3>
                  <Link to="/admin" className="ac-view-all">
                    xem tất cả
                  </Link>
                </div>
                {activity.length === 0 ? (
                  <p className="ac-empty">Chưa có hoạt động nào.</p>
                ) : (
                  <ul className="ac-feed">
                    {activity.map((item) => {
                      const Icon = item.icon;
                      return (
                        <li key={item.id} className="ac-feed-item">
                          <span
                            className="ac-feed-icon"
                            style={{ color: item.color }}
                          >
                            <Icon />
                          </span>
                          <div className="ac-feed-body">
                            <div className="ac-feed-top">
                              <strong>{item.title}</strong>
                              <span className="ac-feed-time">
                                {timeAgo(item.at)}
                              </span>
                            </div>
                            <span className="ac-feed-sub">{item.sub}</span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default AdminConsole;
