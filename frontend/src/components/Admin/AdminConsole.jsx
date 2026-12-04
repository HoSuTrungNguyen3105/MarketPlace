import React, { useState } from "react";
import { Link, NavLink, Redirect, Route, Switch, useRouteMatch } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  FiCheckSquare,
  FiChevronsLeft,
  FiChevronsRight,
  FiGrid,
  FiHome,
  FiInbox,
  FiLayout,
  FiList,
  FiLogOut,
  FiPackage,
  FiPieChart,
  FiPlusCircle,
  FiShoppingCart,
  FiUsers,
} from "react-icons/fi";
import AdminOverview from "./AdminOverview";
import AdminPostsPage from "./AdminPostsPage";
import AdminPostCreatePage from "./AdminPostCreatePage";
import AdminModerationPage from "./AdminModerationPage";
import AdminRequestsPage from "./AdminRequestsPage";
import AdminUsersPage from "./AdminUsersPage";
import "./AdminConsole.css";

// Admin Console: khung sidebar trái (thu gọn được) + các trang quản lý
// lồng bên trong. Màu chủ đạo theo theme web hiện tại (xám đậm #343a40
// của thanh điều hướng chính).

const NAV_ITEMS = [
  { to: "", icon: FiHome, label: "Tổng quan", exact: true },
  { to: "/posts/new", icon: FiPlusCircle, label: "Tạo bài đăng" },
  { to: "/posts", icon: FiList, label: "Quản lý bài đăng" },
  { to: "/moderation", icon: FiCheckSquare, label: "Kiểm duyệt" },
  { to: "/requests", icon: FiInbox, label: "Yêu cầu trao đổi" },
  { to: "/users", icon: FiUsers, label: "Người dùng" },
];

const EXTERNAL_ITEMS = [
  { to: "/admin/productlist", icon: FiPackage, label: "Sản phẩm shop" },
  { to: "/admin/orderlist", icon: FiShoppingCart, label: "Đơn hàng shop" },
  { to: "/sustainability", icon: FiPieChart, label: "Tác động tái sử dụng" },
  { to: "/dashboard", icon: FiGrid, label: "Dashboard của tôi" },
  { to: "/admin", icon: FiLayout, label: "Tổng quan (bản cũ)" },
];

const AdminConsole = () => {
  const { userInfo } = useSelector((state) => state.userLogin);
  const { path, url } = useRouteMatch();
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem("ac_sidebar_collapsed") === "1"
  );

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      localStorage.setItem("ac_sidebar_collapsed", prev ? "0" : "1");
      return !prev;
    });
  };

  if (!userInfo || !userInfo.isAdmin) {
    return (
      <div className="ac-shell">
        <main className="ac-main">
          <div className="ac-notice">
            <h2>{userInfo ? "Chỉ dành cho admin" : "Vui lòng đăng nhập"}</h2>
            <p>
              {userInfo
                ? "Tài khoản của bạn không có quyền xem trang quản trị này."
                : "Trang quản trị chỉ dành cho tài khoản admin đã đăng nhập."}
            </p>
            <Link to={userInfo ? "/" : "/login"} className="ac-notice-btn">
              {userInfo ? "Về trang chủ" : "Đăng nhập"}
            </Link>
          </div>
        </main>
      </div>
    );
  }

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
              <NavLink
                key={item.label}
                to={`${url}${item.to}`}
                exact={!!item.exact}
                className="ac-nav-item"
                activeClassName="ac-nav-active"
                title={collapsed ? item.label : undefined}
              >
                <Icon className="ac-nav-icon" />
                {!collapsed && <span>{item.label}</span>}
              </NavLink>
            );
          })}

          {!collapsed && <div className="ac-nav-group">Trang ngoài</div>}
          {EXTERNAL_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to + item.label}
                to={item.to}
                className="ac-nav-item"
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
        <Switch>
          <Route exact path={path} component={AdminOverview} />
          <Route path={`${path}/posts/new`} component={AdminPostCreatePage} />
          <Route path={`${path}/posts`} component={AdminPostsPage} />
          <Route path={`${path}/moderation`} component={AdminModerationPage} />
          <Route path={`${path}/requests`} component={AdminRequestsPage} />
          <Route path={`${path}/users`} component={AdminUsersPage} />
          <Redirect to={path} />
        </Switch>
      </main>
    </div>
  );
};

export default AdminConsole;
