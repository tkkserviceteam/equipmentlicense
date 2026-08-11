"use client";

import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";

import { createClient } from "@/lib/supabase";

// =========================================================
// Types
// =========================================================

type LicenseStatus =
  | "active"
  | "expiring"
  | "expired"
  | "permanent";

type PageType =
  | "dashboard"
  | "pending"
  | "licenses";

type License = {
  id: number;
  customer: string;
  userName: string;
  equipment: string;
  model: string;
  startDate: string;
  expireDate: string | null;
  updateDate: string | null;
  acceptanceDate: string | null;
  permanentDate: string | null;
  remark: string;
};

type LicenseHistory = {
  id: number;
  licenseId: number;
  updateDate: string;
  oldExpireDate: string | null;
  newExpireDate: string;
  operator: string;
  remark: string;
};

type LicenseForm = {
  customer: string;
  userName: string;
  equipment: string;
  model: string;
  startDate: string;
  expireDate: string;
  updateDate: string;
  remark: string;
};

// =========================================================
// Supabase
// =========================================================

const supabase = createClient();

// =========================================================
// Helpers
// =========================================================

function getTodayString(): string {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getDaysRemaining(
  expireDate: string | null
): number | null {
  if (!expireDate) {
    return null;
  }

  const today = new Date();
  const expire = new Date(expireDate);

  today.setHours(0, 0, 0, 0);
  expire.setHours(0, 0, 0, 0);

  const difference =
    expire.getTime() - today.getTime();

  return Math.ceil(
    difference / (1000 * 60 * 60 * 24)
  );
}

function getStatus(
  license: License
): LicenseStatus {
  if (license.permanentDate) {
    return "permanent";
  }

  const days = getDaysRemaining(
    license.expireDate
  );

  if (days === null) {
    return "active";
  }

  if (days < 0) {
    return "expired";
  }

  if (days <= 30) {
    return "expiring";
  }

  return "active";
}

function getStatusText(
  status: LicenseStatus
): string {
  switch (status) {
    case "permanent":
      return "永久授權";

    case "expired":
      return "已過期";

    case "expiring":
      return "即將到期";

    default:
      return "授權中";
  }
}

function getStatusStyle(
  status: LicenseStatus
): CSSProperties {
  switch (status) {
    case "permanent":
      return {
        background: "#dcfce7",
        color: "#166534",
      };

    case "expired":
      return {
        background: "#fee2e2",
        color: "#b91c1c",
      };

    case "expiring":
      return {
        background: "#fef3c7",
        color: "#92400e",
      };

    default:
      return {
        background: "#dbeafe",
        color: "#1d4ed8",
      };
  }
}

function formatDate(
  date: string | null
): string {
  if (!date) {
    return "-";
  }

  const parts = date.split("-");

  if (parts.length !== 3) {
    return date;
  }

  return `${parts[0]}/${parts[1]}/${parts[2]}`;
}

function mapLicense(
  row: any
): License {
  return {
    id: row.id,
    customer: row.customer ?? "",
    userName: row.user_name ?? "",
    equipment: row.equipment ?? "",
    model: row.model ?? "",
    startDate: row.start_date ?? "",
    expireDate: row.expire_date ?? null,
    updateDate: row.update_date ?? null,
    acceptanceDate:
      row.acceptance_date ?? null,
    permanentDate:
      row.permanent_date ?? null,
    remark: row.remark ?? "",
  };
}

function mapHistory(
  row: any
): LicenseHistory {
  return {
    id: row.id,
    licenseId: row.license_id,
    updateDate:
      row.update_date ?? "",
    oldExpireDate:
      row.old_expire_date ?? null,
    newExpireDate:
      row.new_expire_date ?? "",
    operator:
      row.operator ?? "",
    remark:
      row.remark ?? "",
  };
}

// =========================================================
// Initial Form
// =========================================================

const emptyForm: LicenseForm = {
  customer: "",
  userName: "",
  equipment: "",
  model: "",
  startDate: "",
  expireDate: "",
  updateDate: "",
  remark: "",
};

// =========================================================
// Main
// =========================================================

export default function Home() {
  const [licenses, setLicenses] =
    useState<License[]>([]);

  const [history, setHistory] =
    useState<LicenseHistory[]>([]);

  const [page, setPage] =
    useState<PageType>("dashboard");

  const [search, setSearch] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState<LicenseStatus | "all">("all");

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [errorMessage, setErrorMessage] =
    useState("");

  // -------------------------------------------------------
  // Add / Edit
  // -------------------------------------------------------

  const [showFormModal, setShowFormModal] =
    useState(false);

  const [editingLicense, setEditingLicense] =
    useState<License | null>(null);

  const [form, setForm] =
    useState<LicenseForm>(emptyForm);

  // -------------------------------------------------------
  // Update License
  // -------------------------------------------------------

  const [showUpdateModal, setShowUpdateModal] =
    useState(false);

  const [updatingLicense, setUpdatingLicense] =
    useState<License | null>(null);

  const [newExpireDate, setNewExpireDate] =
    useState("");

  const [updateRemark, setUpdateRemark] =
    useState("");

  // -------------------------------------------------------
  // History
  // -------------------------------------------------------

  const [showHistoryModal, setShowHistoryModal] =
    useState(false);

  const [historyLicense, setHistoryLicense] =
    useState<License | null>(null);

  // =======================================================
  // Load Data
  // =======================================================

  async function loadData() {
    setLoading(true);
    setErrorMessage("");

    const [
      licensesResult,
      historyResult,
    ] = await Promise.all([
      supabase
        .from("licenses")
        .select("*")
        .order("id", {
          ascending: false,
        }),

      supabase
        .from("license_history")
        .select("*")
        .order("update_date", {
          ascending: false,
        }),
    ]);

    if (licensesResult.error) {
      console.error(
        licensesResult.error
      );

      setErrorMessage(
        `讀取 License 資料失敗：${licensesResult.error.message}`
      );

      setLoading(false);
      return;
    }

    if (historyResult.error) {
      console.error(
        historyResult.error
      );

      setErrorMessage(
        `讀取 License 更新歷程失敗：${historyResult.error.message}`
      );

      setLoading(false);
      return;
    }

    setLicenses(
      (licensesResult.data ?? []).map(
        mapLicense
      )
    );

    setHistory(
      (historyResult.data ?? []).map(
        mapHistory
      )
    );

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  // =======================================================
  // Statistics
  // =======================================================

  const statistics = useMemo(() => {
    let active = 0;
    let expiring = 0;
    let expired = 0;
    let permanent = 0;

    for (const license of licenses) {
      const status =
        getStatus(license);

      if (status === "active") {
        active++;
      }

      if (status === "expiring") {
        expiring++;
      }

      if (status === "expired") {
        expired++;
      }

      if (status === "permanent") {
        permanent++;
      }
    }

    return {
      total: licenses.length,
      active,
      expiring,
      expired,
      permanent,
    };
  }, [licenses]);

  // =======================================================
  // Pending
  // =======================================================

  const pendingLicenses = useMemo(() => {
    return licenses.filter(
      (license) =>
        getStatus(license) !== "permanent"
    );
  }, [licenses]);

  // =======================================================
  // Filter
  // =======================================================

  const filteredLicenses = useMemo(() => {
    const keyword =
      search.trim().toLowerCase();

    return licenses.filter(
      (license) => {
        const status =
          getStatus(license);

        const matchSearch =
          keyword === "" ||
          license.customer
            .toLowerCase()
            .includes(keyword) ||
          license.userName
            .toLowerCase()
            .includes(keyword) ||
          license.equipment
            .toLowerCase()
            .includes(keyword) ||
          license.model
            .toLowerCase()
            .includes(keyword);

        const matchStatus =
          statusFilter === "all" ||
          status === statusFilter;

        return (
          matchSearch &&
          matchStatus
        );
      }
    );
  }, [
    licenses,
    search,
    statusFilter,
  ]);

  // =======================================================
  // Pending Filter
  // =======================================================

  const filteredPendingLicenses =
    useMemo(() => {
      const keyword =
        search.trim().toLowerCase();

      return pendingLicenses.filter(
        (license) => {
          if (!keyword) {
            return true;
          }

          return (
            license.customer
              .toLowerCase()
              .includes(keyword) ||
            license.userName
              .toLowerCase()
              .includes(keyword) ||
            license.equipment
              .toLowerCase()
              .includes(keyword) ||
            license.model
              .toLowerCase()
              .includes(keyword)
          );
        }
      );
    }, [
      pendingLicenses,
      search,
    ]);

  // =======================================================
  // Selected History
  // =======================================================

  const selectedHistory =
    useMemo(() => {
      if (!historyLicense) {
        return [];
      }

      return history
        .filter(
          (item) =>
            item.licenseId ===
            historyLicense.id
        )
        .sort(
          (a, b) =>
            b.updateDate.localeCompare(
              a.updateDate
            )
        );
    }, [
      history,
      historyLicense,
    ]);

  // =======================================================
  // Form
  // =======================================================

  function resetForm() {
    setForm({
      ...emptyForm,
    });
  }

  function openAddModal() {
    setEditingLicense(null);
    resetForm();
    setShowFormModal(true);
  }

  function openEditModal(
    license: License
  ) {
    setEditingLicense(license);

    setForm({
      customer: license.customer,
      userName: license.userName,
      equipment: license.equipment,
      model: license.model,
      startDate: license.startDate,
      expireDate:
        license.expireDate ?? "",
      updateDate:
        license.updateDate ?? "",
      remark: license.remark,
    });

    setShowFormModal(true);
  }

  function closeFormModal() {
    if (saving) {
      return;
    }

    setShowFormModal(false);
    setEditingLicense(null);
    resetForm();
  }

  // =======================================================
  // Save License
  // =======================================================

  async function saveLicense() {
    if (
      !form.customer.trim() ||
      !form.userName.trim() ||
      !form.equipment.trim() ||
      !form.model.trim() ||
      !form.startDate
    ) {
      alert(
        "請填寫客戶名稱、授權用戶名、設備銘牌、機型及開始日期。"
      );
      return;
    }

    setSaving(true);

    try {
      if (editingLicense) {
        const {
          data,
          error,
        } = await supabase
          .from("licenses")
          .update({
            customer:
              form.customer.trim(),
            user_name:
              form.userName.trim(),
            equipment:
              form.equipment.trim(),
            model:
              form.model.trim(),
            start_date:
              form.startDate,
            expire_date:
              form.expireDate ||
              null,
            update_date:
              form.updateDate ||
              null,
            remark:
              form.remark.trim(),
          })
          .eq(
            "id",
            editingLicense.id
          )
          .select()
          .single();

        if (error) {
          throw error;
        }

        setLicenses(
          (current) =>
            current.map(
              (license) =>
                license.id ===
                editingLicense.id
                  ? mapLicense(data)
                  : license
            )
        );
      } else {
        const {
          data,
          error,
        } = await supabase
          .from("licenses")
          .insert({
            customer:
              form.customer.trim(),
            user_name:
              form.userName.trim(),
            equipment:
              form.equipment.trim(),
            model:
              form.model.trim(),
            start_date:
              form.startDate,
            expire_date:
              form.expireDate ||
              null,
            update_date:
              form.updateDate ||
              null,
            acceptance_date:
              null,
            permanent_date:
              null,
            remark:
              form.remark.trim(),
          })
          .select()
          .single();

        if (error) {
          throw error;
        }

        setLicenses(
          (current) => [
            mapLicense(data),
            ...current,
          ]
        );
      }

      closeFormModal();
    } catch (error: any) {
      console.error(error);

      alert(
        `儲存 License 失敗：\n${error.message}`
      );
    } finally {
      setSaving(false);
    }
  }

  // =======================================================
  // Complete Acceptance
  // =======================================================

  async function completeAcceptance(
    license: License
  ) {
    const confirmed =
      window.confirm(
        `確定設備 ${license.equipment} 已完成驗收，並轉為永久授權嗎？`
      );

    if (!confirmed) {
      return;
    }

    setSaving(true);

    const today =
      getTodayString();

    try {
      const {
        data,
        error,
      } = await supabase
        .from("licenses")
        .update({
          acceptance_date:
            today,
          permanent_date:
            today,
          expire_date:
            null,
        })
        .eq(
          "id",
          license.id
        )
        .select()
        .single();

      if (error) {
        throw error;
      }

      setLicenses(
        (current) =>
          current.map(
            (item) =>
              item.id ===
              license.id
                ? mapLicense(data)
                : item
          )
      );
    } catch (error: any) {
      console.error(error);

      alert(
        `完成驗收失敗：\n${error.message}`
      );
    } finally {
      setSaving(false);
    }
  }

  // =======================================================
  // Update Modal
  // =======================================================

  function openUpdateLicenseModal(
    license: License
  ) {
    setUpdatingLicense(license);

    setNewExpireDate(
      license.expireDate ?? ""
    );

    setUpdateRemark("");

    setShowUpdateModal(true);
  }

  function closeUpdateModal() {
    if (saving) {
      return;
    }

    setShowUpdateModal(false);
    setUpdatingLicense(null);
    setNewExpireDate("");
    setUpdateRemark("");
  }

  // =======================================================
  // Update License
  // =======================================================

  async function confirmUpdateLicense() {
    if (!updatingLicense) {
      return;
    }

    if (!newExpireDate) {
      alert(
        "請選擇新的 License 到期日。"
      );
      return;
    }

    const oldExpireDate =
      updatingLicense.expireDate;

    if (
      oldExpireDate ===
      newExpireDate
    ) {
      alert(
        "新的到期日與目前到期日相同，無需更新。"
      );
      return;
    }

    const today =
      getTodayString();

    setSaving(true);

    try {
      const {
        data: updatedLicense,
        error: licenseError,
      } = await supabase
        .from("licenses")
        .update({
          expire_date:
            newExpireDate,
          update_date:
            today,
        })
        .eq(
          "id",
          updatingLicense.id
        )
        .select()
        .single();

      if (licenseError) {
        throw licenseError;
      }

      const {
        data: newHistory,
        error: historyError,
      } = await supabase
        .from("license_history")
        .insert({
          license_id:
            updatingLicense.id,
          update_date:
            today,
          old_expire_date:
            oldExpireDate,
          new_expire_date:
            newExpireDate,
          operator: "Eric",
          remark:
            updateRemark.trim(),
        })
        .select()
        .single();

      if (historyError) {
        throw historyError;
      }

      setLicenses(
        (current) =>
          current.map(
            (item) =>
              item.id ===
              updatingLicense.id
                ? mapLicense(
                    updatedLicense
                  )
                : item
          )
      );

      setHistory(
        (current) => [
          mapHistory(
            newHistory
          ),
          ...current,
        ]
      );

      closeUpdateModal();
    } catch (error: any) {
      console.error(error);

      alert(
        `更新 License 失敗：\n${error.message}`
      );
    } finally {
      setSaving(false);
    }
  }

  // =======================================================
  // History
  // =======================================================

  function openHistoryModal(
    license: License
  ) {
    setHistoryLicense(license);
    setShowHistoryModal(true);
  }

  function closeHistoryModal() {
    setShowHistoryModal(false);
    setHistoryLicense(null);
  }

  // =======================================================
  // Delete
  // =======================================================

  async function deleteLicense(
    license: License
  ) {
    const confirmed =
      window.confirm(
        `確定要刪除設備 ${license.equipment} 嗎？\n\n刪除後相關 License 更新歷程也會一併刪除。`
      );

    if (!confirmed) {
      return;
    }

    setSaving(true);

    try {
      const {
        error: historyDeleteError,
      } = await supabase
        .from("license_history")
        .delete()
        .eq(
          "license_id",
          license.id
        );

      if (historyDeleteError) {
        throw historyDeleteError;
      }

      const {
        error: licenseDeleteError,
      } = await supabase
        .from("licenses")
        .delete()
        .eq(
          "id",
          license.id
        );

      if (licenseDeleteError) {
        throw licenseDeleteError;
      }

      setLicenses(
        (current) =>
          current.filter(
            (item) =>
              item.id !==
              license.id
          )
      );

      setHistory(
        (current) =>
          current.filter(
            (item) =>
              item.licenseId !==
              license.id
          )
      );
    } catch (error: any) {
      console.error(error);

      alert(
        `刪除 License 失敗：\n${error.message}`
      );
    } finally {
      setSaving(false);
    }
  }

  // =======================================================
  // Navigate
  // =======================================================

  function navigate(
    target: PageType
  ) {
    setPage(target);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // =======================================================
  // Loading
  // =======================================================

  if (loading) {
    return (
      <>
        <style jsx global>{`
          * {
            box-sizing: border-box;
          }

          html,
          body {
            margin: 0;
            padding: 0;
          }

          body {
            background: #f5f7fb;
            font-family:
              Arial,
              "Microsoft JhengHei",
              "PingFang TC",
              sans-serif;
          }
        `}</style>

        <main
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#f5f7fb",
            padding: 20,
          }}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: 16,
              padding: "32px 40px",
              textAlign: "center",
              boxShadow:
                "0 10px 35px rgba(15,23,42,.08)",
            }}
          >
            <div
              style={{
                fontSize: 32,
                marginBottom: 12,
              }}
            >
              ⟳
            </div>

            <div
              style={{
                fontWeight: 800,
                fontSize: 16,
              }}
            >
              正在載入 License 資料...
            </div>

            <div
              style={{
                marginTop: 6,
                color: "#64748b",
                fontSize: 13,
              }}
            >
              正在連線 Supabase
            </div>
          </div>
        </main>
      </>
    );
  }

  // =======================================================
  // Main
  // =======================================================

  return (
    <>
      <style jsx global>{`
        * {
          box-sizing: border-box;
        }

        html,
        body {
          margin: 0;
          padding: 0;
        }

        body {
          background: #f5f7fb;
          font-family:
            Arial,
            "Microsoft JhengHei",
            "PingFang TC",
            sans-serif;
          color: #172033;
        }

        button,
        input,
        textarea,
        select {
          font-family: inherit;
        }

        button {
          -webkit-tap-highlight-color: transparent;
        }

        input,
        textarea,
        select {
          outline: none;
        }

        input:focus,
        textarea:focus,
        select:focus {
          border-color: #2563eb !important;
          box-shadow:
            0 0 0 3px
            rgba(37, 99, 235, 0.1);
        }

        .desktop-only {
          display: block;
        }

        .mobile-only {
          display: none;
        }

        .responsive-main {
          display: flex;
          max-width: 1500px;
          margin: 0 auto;
          min-height:
            calc(100vh - 73px);
        }

        .sidebar {
          width: 220px;
          flex-shrink: 0;
          background: #ffffff;
          border-right:
            1px solid #e5e7eb;
          padding: 24px 14px;
        }

        .content-area {
          flex: 1;
          min-width: 0;
        }

        .content-inner {
          padding: 28px 24px 50px;
        }

        .desktop-table {
          display: block;
        }

        .mobile-cards {
          display: none;
        }

        .dashboard-stats {
          display: grid;
          grid-template-columns:
            repeat(
              auto-fit,
              minmax(190px, 1fr)
            );
          gap: 16px;
        }

        .dashboard-panels {
          display: grid;
          grid-template-columns:
            repeat(
              auto-fit,
              minmax(300px, 1fr)
            );
          gap: 18px;
        }

        .form-grid {
          display: grid;
          grid-template-columns:
            repeat(2, minmax(0, 1fr));
          gap: 16px;
        }

        .history-summary {
          display: grid;
          grid-template-columns:
            repeat(3, 1fr);
          gap: 12px;
        }

        .history-info-grid {
          display: grid;
          grid-template-columns:
            repeat(3, 1fr);
          gap: 12px;
        }

        .mobile-bottom-nav {
          display: none;
        }

        @media (max-width: 900px) {
          .desktop-only {
            display: none !important;
          }

          .mobile-only {
            display: block;
          }

          .responsive-main {
            display: block;
            min-height:
              calc(100vh - 65px);
          }

          .sidebar {
            display: none;
          }

          .content-inner {
            padding:
              20px 16px 90px;
          }

          .mobile-bottom-nav {
            display: flex;
            position: fixed;
            left: 0;
            right: 0;
            bottom: 0;
            height: 68px;
            background: rgba(
              255,
              255,
              255,
              0.96
            );
            backdrop-filter:
              blur(12px);
            border-top:
              1px solid #e5e7eb;
            z-index: 100;
            padding:
              7px 8px;
            gap: 5px;
          }

          .mobile-bottom-button {
            flex: 1;
            border: none;
            background:
              transparent;
            border-radius: 10px;
            color: #64748b;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 2px;
            font-size: 11px;
            font-weight: 700;
            cursor: pointer;
          }

          .mobile-bottom-button.active {
            background: #eff6ff;
            color: #1d4ed8;
          }

          .mobile-bottom-icon {
            font-size: 19px;
            line-height: 20px;
          }

          .dashboard-stats {
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
            gap: 10px;
          }

          .dashboard-panels {
            grid-template-columns: 1fr;
          }

          .desktop-table {
            display: none;
          }

          .mobile-cards {
            display: block;
          }

          .form-grid {
            grid-template-columns: 1fr;
          }

          .history-summary {
            grid-template-columns:
              repeat(3, 1fr);
          }

          .history-info-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 480px) {
          .content-inner {
            padding:
              16px 12px 88px;
          }

          .dashboard-stats {
            gap: 8px;
          }

          .history-summary {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <main
        style={{
          minHeight: "100vh",
          background: "#f5f7fb",
        }}
      >
        {/* =================================================
            Error
        ================================================= */}

        {errorMessage && (
          <div
            style={{
              maxWidth: 1500,
              margin:
                "14px auto 0",
              padding:
                "0 16px",
            }}
          >
            <div
              style={{
                padding:
                  "12px 14px",
                borderRadius: 10,
                background:
                  "#fee2e2",
                color: "#b91c1c",
                border:
                  "1px solid #fecaca",
                fontSize: 13,
                display: "flex",
                alignItems:
                  "center",
                justifyContent:
                  "space-between",
                gap: 10,
                flexWrap:
                  "wrap",
              }}
            >
              <span>
                {errorMessage}
              </span>

              <button
                onClick={
                  loadData
                }
                style={{
                  border: "none",
                  background:
                    "transparent",
                  color:
                    "#991b1b",
                  fontWeight: 800,
                  cursor:
                    "pointer",
                  padding: 4,
                }}
              >
                重新載入
              </button>
            </div>
          </div>
        )}

        {/* =================================================
            Main Layout
        ================================================= */}

        <div
          className="responsive-main"
        >
          {/* =================================================
              Sidebar Desktop
          ================================================= */}

          <aside
            className="sidebar"
          >
            <div
              style={{
                color: "#94a3b8",
                fontSize: 11,
                fontWeight: 800,
                padding:
                  "0 12px 10px",
                letterSpacing: 1,
              }}
            >
              MENU
            </div>

            <NavButton
              active={
                page ===
                "dashboard"
              }
              onClick={() =>
                navigate(
                  "dashboard"
                )
              }
              icon="▦"
              text="Dashboard"
            />

            <NavButton
              active={
                page ===
                "pending"
              }
              onClick={() =>
                navigate(
                  "pending"
                )
              }
              icon="!"
              text="待授權清單"
              badge={
                pendingLicenses.length
              }
            />

            <NavButton
              active={
                page ===
                "licenses"
              }
              onClick={() =>
                navigate(
                  "licenses"
                )
              }
              icon="▣"
              text="GKG License 管理"
            />
          </aside>

          {/* =================================================
              Content
          ================================================= */}

          <section
            className="content-area"
          >
            <div
              className="content-inner"
            >
              {/* =================================================
                  Dashboard
              ================================================= */}

              {page ===
                "dashboard" && (
                <>
                  <div
                    style={{
                      marginBottom: 22,
                    }}
                  >
                    <h1
                      style={{
                        margin: 0,
                        fontSize: 28,
                        fontWeight: 900,
                      }}
                    >
                      License Dashboard
                    </h1>

                    <p
                      style={{
                        margin:
                          "7px 0 0",
                        color:
                          "#64748b",
                        fontSize: 14,
                      }}
                    >
                      即時掌握設備 License 授權狀態與驗收進度
                    </p>
                  </div>

                  <div
                    className="dashboard-stats"
                    style={{
                      marginBottom: 24,
                    }}
                  >
                    <StatCard
                      title="全部設備"
                      value={
                        statistics.total
                      }
                      description="License 設備總數"
                      icon="▣"
                    />

                    <StatCard
                      title="授權中"
                      value={
                        statistics.active
                      }
                      description="正常授權設備"
                      icon="✓"
                    />

                    <StatCard
                      title="即將到期"
                      value={
                        statistics.expiring
                      }
                      description="30 天內到期"
                      icon="!"
                    />

                    <StatCard
                      title="已過期"
                      value={
                        statistics.expired
                      }
                      description="需要更新授權"
                      icon="×"
                    />

                    <StatCard
                      title="永久授權"
                      value={
                        statistics.permanent
                      }
                      description="已完成驗收"
                      icon="★"
                    />
                  </div>

                  <div className="dashboard-panels">
                    <DashboardCard
                      title="待授權設備"
                      value={
                        pendingLicenses.length
                      }
                      description="尚未完成驗收的設備"
                      buttonText="查看待授權清單"
                      onClick={() =>
                        navigate(
                          "pending"
                        )
                      }
                    />

                    <DashboardCard
                      title="已完成永久授權"
                      value={
                        statistics.permanent
                      }
                      description="已完成驗收並取得永久授權"
                      buttonText="查看 License"
                      onClick={() =>
                        navigate(
                          "licenses"
                        )
                      }
                    />
                  </div>
                </>
              )}

              {/* =================================================
                  Pending
              ================================================= */}

              {page ===
                "pending" && (
                <>
                  <PageHeader
                    title="待授權清單"
                    description="尚未完成驗收並取得永久授權的設備"
                    count={
                      filteredPendingLicenses.length
                    }
                  />

                  <section
                    style={
                      cardStyle
                    }
                  >
                    <div
                      style={{
                        padding: 16,
                        borderBottom:
                          "1px solid #e5e7eb",
                      }}
                    >
                      <input
                        value={
                          search
                        }
                        onChange={(
                          event
                        ) =>
                          setSearch(
                            event
                              .target
                              .value
                          )
                        }
                        placeholder="搜尋客戶、授權用戶名、設備銘牌、機型..."
                        style={
                          searchInputStyle
                        }
                      />
                    </div>

                    <div className="desktop-table">
                      <LicenseTable
                        data={
                          filteredPendingLicenses
                        }
                        history={
                          history
                        }
                        showPendingActions={
                          true
                        }
                        onComplete={
                          completeAcceptance
                        }
                        onUpdate={
                          openUpdateLicenseModal
                        }
                        onEdit={
                          openEditModal
                        }
                        onDelete={
                          deleteLicense
                        }
                        onHistory={
                          openHistoryModal
                        }
                      />
                    </div>

                    <div className="mobile-cards">
                      <LicenseCards
                        data={
                          filteredPendingLicenses
                        }
                        history={
                          history
                        }
                        showPendingActions={
                          true
                        }
                        onComplete={
                          completeAcceptance
                        }
                        onUpdate={
                          openUpdateLicenseModal
                        }
                        onEdit={
                          openEditModal
                        }
                        onDelete={
                          deleteLicense
                        }
                        onHistory={
                          openHistoryModal
                        }
                      />
                    </div>
                  </section>
                </>
              )}

              {/* =================================================
                  Licenses
              ================================================= */}

              {page ===
                "licenses" && (
                <>
                  <PageHeader
                    title="GKG License 管理"
                    description="管理所有設備 License 與授權資料"
                    count={
                      filteredLicenses.length
                    }
                  />

                  <section
                    style={
                      cardStyle
                    }
                  >
                    <div
                      style={{
                        padding: 16,
                        borderBottom:
                          "1px solid #e5e7eb",
                        display:
                          "flex",
                        gap: 10,
                        flexWrap:
                          "wrap",
                      }}
                    >
                      <input
                        value={
                          search
                        }
                        onChange={(
                          event
                        ) =>
                          setSearch(
                            event
                              .target
                              .value
                          )
                        }
                        placeholder="搜尋客戶、授權用戶名、設備銘牌、機型..."
                        style={{
                          ...searchInputStyle,
                          flex: 1,
                          minWidth: 220,
                        }}
                      />

                      <select
                        value={
                          statusFilter
                        }
                        onChange={(
                          event
                        ) =>
                          setStatusFilter(
                            event
                              .target
                              .value as
                              | LicenseStatus
                              | "all"
                          )
                        }
                        style={
                          selectStyle
                        }
                      >
                        <option value="all">
                          全部狀態
                        </option>

                        <option value="active">
                          授權中
                        </option>

                        <option value="expiring">
                          即將到期
                        </option>

                        <option value="expired">
                          已過期
                        </option>

                        <option value="permanent">
                          永久授權
                        </option>
                      </select>
                    </div>

                    <div className="desktop-table">
                      <LicenseTable
                        data={
                          filteredLicenses
                        }
                        history={
                          history
                        }
                        showPendingActions={
                          true
                        }
                        onComplete={
                          completeAcceptance
                        }
                        onUpdate={
                          openUpdateLicenseModal
                        }
                        onEdit={
                          openEditModal
                        }
                        onDelete={
                          deleteLicense
                        }
                        onHistory={
                          openHistoryModal
                        }
                      />
                    </div>

                    <div className="mobile-cards">
                      <LicenseCards
                        data={
                          filteredLicenses
                        }
                        history={
                          history
                        }
                        showPendingActions={
                          true
                        }
                        onComplete={
                          completeAcceptance
                        }
                        onUpdate={
                          openUpdateLicenseModal
                        }
                        onEdit={
                          openEditModal
                        }
                        onDelete={
                          deleteLicense
                        }
                        onHistory={
                          openHistoryModal
                        }
                      />
                    </div>
                  </section>
                </>
              )}
            </div>
          </section>
        </div>

        {/* =================================================
            Mobile Bottom Navigation
        ================================================= */}

        <nav className="mobile-bottom-nav">
          <MobileNavButton
            active={
              page === "dashboard"
            }
            icon="▦"
            text="首頁"
            onClick={() =>
              navigate(
                "dashboard"
              )
            }
          />

          <MobileNavButton
            active={
              page === "pending"
            }
            icon="!"
            text="待授權"
            badge={
              pendingLicenses.length
            }
            onClick={() =>
              navigate(
                "pending"
              )
            }
          />

          <MobileNavButton
            active={
              page === "licenses"
            }
            icon="▣"
            text="License"
            onClick={() =>
              navigate(
                "licenses"
              )
            }
          />

          <MobileNavButton
            active={false}
            icon="＋"
            text="新增"
            onClick={
              openAddModal
            }
          />
        </nav>

        {/* =================================================
            Add / Edit Modal
        ================================================= */}

        {showFormModal && (
          <FormModal
            editingLicense={
              editingLicense
            }
            form={form}
            setForm={setForm}
            onClose={
              closeFormModal
            }
            onSave={
              saveLicense
            }
            saving={saving}
          />
        )}

        {/* =================================================
            Update Modal
        ================================================= */}

        {showUpdateModal &&
          updatingLicense && (
            <UpdateLicenseModal
              license={
                updatingLicense
              }
              date={
                newExpireDate
              }
              setDate={
                setNewExpireDate
              }
              remark={
                updateRemark
              }
              setRemark={
                setUpdateRemark
              }
              onClose={
                closeUpdateModal
              }
              onConfirm={
                confirmUpdateLicense
              }
              saving={saving}
            />
          )}

        {/* =================================================
            History Modal
        ================================================= */}

        {showHistoryModal &&
          historyLicense && (
            <HistoryModal
              license={
                historyLicense
              }
              history={
                selectedHistory
              }
              onClose={
                closeHistoryModal
              }
            />
          )}
      </main>
    </>
  );
}

// =========================================================
// License Desktop Table
// =========================================================

function LicenseTable({
  data,
  history,
  showPendingActions,
  onComplete,
  onUpdate,
  onEdit,
  onDelete,
  onHistory,
}: {
  data: License[];
  history: LicenseHistory[];
  showPendingActions: boolean;
  onComplete: (
    license: License
  ) => void;
  onUpdate: (
    license: License
  ) => void;
  onEdit: (
    license: License
  ) => void;
  onDelete: (
    license: License
  ) => void;
  onHistory: (
    license: License
  ) => void;
}) {
  return (
    <div
      style={{
        overflowX: "auto",
      }}
    >
      <table
        style={{
          width: "100%",
          minWidth: 1450,
          borderCollapse:
            "collapse",
        }}
      >
        <thead>
          <tr
            style={{
              background:
                "#f8fafc",
              textAlign:
                "left",
            }}
          >
            <th style={thStyle}>
              客戶名稱
            </th>

            <th style={thStyle}>
              授權用戶名
            </th>

            <th style={thStyle}>
              設備銘牌
            </th>

            <th style={thStyle}>
              機型
            </th>

            <th style={thStyle}>
              到期日
            </th>

            <th style={thStyle}>
              剩餘天數
            </th>

            <th style={thStyle}>
              更新授權日期
            </th>

            <th style={thStyle}>
              狀態
            </th>

            <th style={thStyle}>
              驗收日期
            </th>

            <th style={thStyle}>
              更新歷程
            </th>

            <th style={thStyle}>
              操作
            </th>
          </tr>
        </thead>

        <tbody>
          {data.map(
            (license) => {
              const status =
                getStatus(
                  license
                );

              const days =
                getDaysRemaining(
                  license.expireDate
                );

              const colors =
                getStatusStyle(
                  status
                );

              const historyCount =
                history.filter(
                  (item) =>
                    item.licenseId ===
                    license.id
                ).length;

              return (
                <tr
                  key={
                    license.id
                  }
                  style={{
                    borderBottom:
                      "1px solid #f1f5f9",
                  }}
                >
                  <td
                    style={
                      tdStyle
                    }
                  >
                    <strong>
                      {
                        license.customer
                      }
                    </strong>
                  </td>

                  <td
                    style={
                      tdStyle
                    }
                  >
                    {
                      license.userName
                    }
                  </td>

                  <td
                    style={{
                      ...tdStyle,
                      fontFamily:
                        "monospace",
                      fontWeight: 700,
                    }}
                  >
                    {
                      license.equipment
                    }
                  </td>

                  <td
                    style={
                      tdStyle
                    }
                  >
                    {
                      license.model
                    }
                  </td>

                  <td
                    style={
                      tdStyle
                    }
                  >
                    {license.permanentDate
                      ? "永久"
                      : formatDate(
                          license.expireDate
                        )}
                  </td>

                  <td
                    style={
                      tdStyle
                    }
                  >
                    <RemainingDays
                      status={
                        status
                      }
                      days={
                        days
                      }
                    />
                  </td>

                  <td
                    style={
                      tdStyle
                    }
                  >
                    {formatDate(
                      license.updateDate
                    )}
                  </td>

                  <td
                    style={
                      tdStyle
                    }
                  >
                    <StatusBadge
                      status={
                        status
                      }
                      colors={
                        colors
                      }
                    />
                  </td>

                  <td
                    style={
                      tdStyle
                    }
                  >
                    {formatDate(
                      license.acceptanceDate
                    )}
                  </td>

                  <td
                    style={
                      tdStyle
                    }
                  >
                    <button
                      onClick={() =>
                        onHistory(
                          license
                        )
                      }
                      style={{
                        ...actionButton,
                        border:
                          "1px solid #c7d2fe",
                        background:
                          "#eef2ff",
                        color:
                          "#4338ca",
                      }}
                    >
                      ↺ 歷程
                      {historyCount >
                        0 &&
                        ` (${historyCount})`}
                    </button>
                  </td>

                  <td
                    style={
                      tdStyle
                    }
                  >
                    <ActionButtons
                      license={
                        license
                      }
                      status={
                        status
                      }
                      showPendingActions={
                        showPendingActions
                      }
                      onComplete={
                        onComplete
                      }
                      onUpdate={
                        onUpdate
                      }
                      onEdit={
                        onEdit
                      }
                      onDelete={
                        onDelete
                      }
                    />
                  </td>
                </tr>
              );
            }
          )}
        </tbody>
      </table>

      {data.length === 0 && (
        <EmptyState />
      )}
    </div>
  );
}

// =========================================================
// Mobile Cards
// =========================================================

function LicenseCards({
  data,
  history,
  showPendingActions,
  onComplete,
  onUpdate,
  onEdit,
  onDelete,
  onHistory,
}: {
  data: License[];
  history: LicenseHistory[];
  showPendingActions: boolean;
  onComplete: (
    license: License
  ) => void;
  onUpdate: (
    license: License
  ) => void;
  onEdit: (
    license: License
  ) => void;
  onDelete: (
    license: License
  ) => void;
  onHistory: (
    license: License
  ) => void;
}) {
  if (data.length === 0) {
    return <EmptyState />;
  }

  return (
    <div
      style={{
        padding: 12,
        display: "grid",
        gap: 12,
      }}
    >
      {data.map(
        (license) => {
          const status =
            getStatus(
              license
            );

          const days =
            getDaysRemaining(
              license.expireDate
            );

          const colors =
            getStatusStyle(
              status
            );

          const historyCount =
            history.filter(
              (item) =>
                item.licenseId ===
                license.id
            ).length;

          return (
            <div
              key={
                license.id
              }
              style={{
                background:
                  "#ffffff",
                border:
                  "1px solid #e2e8f0",
                borderRadius:
                  14,
                overflow:
                  "hidden",
              }}
            >
              {/* Card Header */}

              <div
                style={{
                  padding:
                    "14px 14px 12px",
                  background:
                    "#f8fafc",
                  borderBottom:
                    "1px solid #e5e7eb",
                }}
              >
                <div
                  style={{
                    display:
                      "flex",
                    justifyContent:
                      "space-between",
                    alignItems:
                      "flex-start",
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      minWidth: 0,
                    }}
                  >
                    <div
                      style={{
                        fontSize:
                          16,
                        fontWeight:
                          900,
                        color:
                          "#172033",
                      }}
                    >
                      {
                        license.customer
                      }
                    </div>

                    <div
                      style={{
                        marginTop:
                          4,
                        fontSize:
                          13,
                        color:
                          "#64748b",
                      }}
                    >
                      {
                        license.userName
                      }
                    </div>
                  </div>

                  <StatusBadge
                    status={
                      status
                    }
                    colors={
                      colors
                    }
                  />
                </div>
              </div>

              {/* Main Info */}

              <div
                style={{
                  padding: 14,
                }}
              >
                <MobileInfoGrid>
                  <MobileInfo
                    label="設備銘牌"
                    value={
                      license.equipment
                    }
                    mono
                  />

                  <MobileInfo
                    label="機型"
                    value={
                      license.model
                    }
                  />

                  <MobileInfo
                    label="開始日期"
                    value={formatDate(
                      license.startDate
                    )}
                  />

                  <MobileInfo
                    label="到期日"
                    value={
                      license.permanentDate
                        ? "永久授權"
                        : formatDate(
                            license.expireDate
                          )
                    }
                  />

                  <MobileInfo
                    label="剩餘天數"
                    value={
                      <RemainingDays
                        status={
                          status
                        }
                        days={
                          days
                        }
                      />
                    }
                  />

                  <MobileInfo
                    label="更新日期"
                    value={formatDate(
                      license.updateDate
                    )}
                  />

                  <MobileInfo
                    label="驗收日期"
                    value={formatDate(
                      license.acceptanceDate
                    )}
                  />
                </MobileInfoGrid>

                {license.remark && (
                  <div
                    style={{
                      marginTop:
                        14,
                      padding:
                        "10px 12px",
                      background:
                        "#f8fafc",
                      borderRadius:
                        9,
                      color:
                        "#475569",
                      fontSize:
                        12,
                      lineHeight:
                        1.6,
                    }}
                  >
                    <strong>
                      備註：
                    </strong>{" "}
                    {
                      license.remark
                    }
                  </div>
                )}

                {/* History */}

                <button
                  onClick={() =>
                    onHistory(
                      license
                    )
                  }
                  style={{
                    width:
                      "100%",
                    marginTop:
                      14,
                    padding:
                      "10px 12px",
                    border:
                      "1px solid #c7d2fe",
                    background:
                      "#eef2ff",
                    color:
                      "#4338ca",
                    borderRadius:
                      9,
                    fontWeight:
                      800,
                    cursor:
                      "pointer",
                  }}
                >
                  ↺ 查看更新歷程
                  {historyCount >
                    0 &&
                    ` (${historyCount})`}
                </button>

                {/* Actions */}

                <div
                  style={{
                    marginTop:
                      10,
                  }}
                >
                  <ActionButtons
                    license={
                      license
                    }
                    status={
                      status
                    }
                    showPendingActions={
                      showPendingActions
                    }
                    mobile
                    onComplete={
                      onComplete
                    }
                    onUpdate={
                      onUpdate
                    }
                    onEdit={
                      onEdit
                    }
                    onDelete={
                      onDelete
                    }
                  />
                </div>
              </div>
            </div>
          );
        }
      )}
    </div>
  );
}

// =========================================================
// Action Buttons
// =========================================================

function ActionButtons({
  license,
  status,
  showPendingActions,
  mobile = false,
  onComplete,
  onUpdate,
  onEdit,
  onDelete,
}: {
  license: License;
  status: LicenseStatus;
  showPendingActions: boolean;
  mobile?: boolean;
  onComplete: (
    license: License
  ) => void;
  onUpdate: (
    license: License
  ) => void;
  onEdit: (
    license: License
  ) => void;
  onDelete: (
    license: License
  ) => void;
}) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns:
          mobile
            ? "repeat(2, minmax(0, 1fr))"
            : "none",
        gap: 7,
      }}
    >
      {showPendingActions &&
        status !==
          "permanent" && (
          <>
            <button
              onClick={() =>
                onComplete(
                  license
                )
              }
              style={{
                ...actionButton,
                border:
                  "1px solid #16a34a",
                background:
                  "#f0fdf4",
                color:
                  "#15803d",
                minHeight:
                  mobile
                    ? 42
                    : undefined,
              }}
            >
              ✓ 完成驗收
            </button>

            <button
              onClick={() =>
                onUpdate(
                  license
                )
              }
              style={{
                ...actionButton,
                border:
                  "1px solid #2563eb",
                background:
                  "#eff6ff",
                color:
                  "#1d4ed8",
                minHeight:
                  mobile
                    ? 42
                    : undefined,
              }}
            >
              ↻ 更新 License
            </button>
          </>
        )}

      <button
        onClick={() =>
          onEdit(license)
        }
        style={{
          ...actionButton,
          minHeight:
            mobile
              ? 42
              : undefined,
        }}
      >
        ✎ 編輯
      </button>

      <button
        onClick={() =>
          onDelete(
            license
          )
        }
        style={{
          ...actionButton,
          border:
            "1px solid #fecaca",
          background:
            "#fffafa",
          color:
            "#dc2626",
          minHeight:
            mobile
              ? 42
              : undefined,
        }}
      >
        × 刪除
      </button>
    </div>
  );
}

// =========================================================
// Mobile Info
// =========================================================

function MobileInfoGrid({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns:
          "repeat(2, minmax(0, 1fr))",
        gap: 10,
      }}
    >
      {children}
    </div>
  );
}

function MobileInfo({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div
      style={{
        background:
          "#f8fafc",
        border:
          "1px solid #e2e8f0",
        borderRadius: 9,
        padding:
          "9px 10px",
        minWidth: 0,
      }}
    >
      <div
        style={{
          color:
            "#64748b",
          fontSize: 10,
          fontWeight: 700,
          marginBottom: 4,
        }}
      >
        {label}
      </div>

      <div
        style={{
          color:
            "#334155",
          fontSize: 13,
          fontWeight: 800,
          overflowWrap:
            "anywhere",
          fontFamily:
            mono
              ? "monospace"
              : undefined,
        }}
      >
        {value}
      </div>
    </div>
  );
}

// =========================================================
// Remaining Days
// =========================================================

function RemainingDays({
  status,
  days,
}: {
  status: LicenseStatus;
  days: number | null;
}) {
  if (
    status ===
    "permanent"
  ) {
    return (
      <strong
        style={{
          color:
            "#16a34a",
        }}
      >
        ∞ 永久
      </strong>
    );
  }

  if (days === null) {
    return <span>-</span>;
  }

  if (days < 0) {
    return (
      <strong
        style={{
          color:
            "#dc2626",
        }}
      >
        已過期{" "}
        {Math.abs(days)} 天
      </strong>
    );
  }

  if (days <= 30) {
    return (
      <strong
        style={{
          color:
            "#d97706",
        }}
      >
        {days} 天
      </strong>
    );
  }

  return (
    <strong
      style={{
        color:
          "#2563eb",
      }}
    >
      {days} 天
    </strong>
  );
}

// =========================================================
// Status Badge
// =========================================================

function StatusBadge({
  status,
  colors,
}: {
  status: LicenseStatus;
  colors: CSSProperties;
}) {
  return (
    <span
      style={{
        ...colors,
        display:
          "inline-flex",
        alignItems:
          "center",
        justifyContent:
          "center",
        padding:
          "5px 9px",
        borderRadius:
          999,
        fontSize: 11,
        fontWeight: 800,
        whiteSpace:
          "nowrap",
      }}
    >
      {getStatusText(
        status
      )}
    </span>
  );
}

// =========================================================
// Empty State
// =========================================================

function EmptyState() {
  return (
    <div
      style={{
        padding:
          "55px 20px",
        textAlign:
          "center",
        color:
          "#64748b",
      }}
    >
      <div
        style={{
          fontSize: 36,
          marginBottom: 10,
        }}
      >
        ▣
      </div>

      <div
        style={{
          fontWeight: 800,
          color:
            "#475569",
        }}
      >
        目前沒有符合條件的設備
      </div>

      <div
        style={{
          marginTop: 5,
          fontSize: 12,
        }}
      >
        可以調整搜尋條件或新增 License。
      </div>
    </div>
  );
}

// =========================================================
// Form Modal
// =========================================================

function FormModal({
  editingLicense,
  form,
  setForm,
  onClose,
  onSave,
  saving,
}: {
  editingLicense:
    | License
    | null;
  form: LicenseForm;
  setForm: React.Dispatch<
    React.SetStateAction<LicenseForm>
  >;
  onClose: () => void;
  onSave: () => void;
  saving: boolean;
}) {
  function updateField(
    field: keyof LicenseForm,
    value: string
  ) {
    setForm(
      (current) => ({
        ...current,
        [field]: value,
      })
    );
  }

  return (
    <ModalOverlay
      onClose={
        saving
          ? undefined
          : onClose
      }
      zIndex={60}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 680,
          maxHeight:
            "92vh",
          overflowY:
            "auto",
          background:
            "#ffffff",
          borderRadius:
            16,
          boxShadow:
            "0 20px 60px rgba(15,23,42,.25)",
        }}
      >
        {/* Header */}

        <div
          style={{
            padding:
              "18px 20px",
            borderBottom:
              "1px solid #e5e7eb",
            display:
              "flex",
            justifyContent:
              "space-between",
            alignItems:
              "center",
            gap: 12,
            position:
              "sticky",
            top: 0,
            background:
              "#ffffff",
            zIndex: 2,
          }}
        >
          <div>
            <h2
              style={{
                margin: 0,
                fontSize: 20,
                fontWeight:
                  900,
              }}
            >
              {editingLicense
                ? "編輯 License"
                : "新增 License"}
            </h2>

            <p
              style={{
                margin:
                  "4px 0 0",
                color:
                  "#64748b",
                fontSize: 12,
              }}
            >
              設備授權基本資料
            </p>
          </div>

          <button
            onClick={
              onClose
            }
            disabled={
              saving
            }
            style={
              closeButton
            }
          >
            ×
          </button>
        </div>

        {/* Body */}

        <div
          style={{
            padding: 20,
          }}
        >
          <div className="form-grid">
            <FormField
              label="客戶名稱 *"
              value={
                form.customer
              }
              placeholder="例如：台積電"
              onChange={(
                value
              ) =>
                updateField(
                  "customer",
                  value
                )
              }
            />

            <FormField
              label="授權用戶名 *"
              value={
                form.userName
              }
              placeholder="例如：王小明"
              onChange={(
                value
              ) =>
                updateField(
                  "userName",
                  value
                )
              }
            />

            <FormField
              label="設備銘牌 *"
              value={
                form.equipment
              }
              placeholder="例如：EQ-2026-001"
              onChange={(
                value
              ) =>
                updateField(
                  "equipment",
                  value
                )
              }
            />

            <FormField
              label="機型 *"
              value={
                form.model
              }
              placeholder="例如：HPA-500"
              onChange={(
                value
              ) =>
                updateField(
                  "model",
                  value
                )
              }
            />

            <FormField
              label="License 開始日期 *"
              value={
                form.startDate
              }
              type="date"
              onChange={(
                value
              ) =>
                updateField(
                  "startDate",
                  value
                )
              }
            />

            <FormField
              label="License 到期日"
              value={
                form.expireDate
              }
              type="date"
              onChange={(
                value
              ) =>
                updateField(
                  "expireDate",
                  value
                )
              }
            />

            <FormField
              label="更新授權日期"
              value={
                form.updateDate
              }
              type="date"
              onChange={(
                value
              ) =>
                updateField(
                  "updateDate",
                  value
                )
              }
            />

            <div />

            <div
              style={{
                gridColumn:
                  "1 / -1",
              }}
            >
              <label
                style={
                  formLabelStyle
                }
              >
                備註
              </label>

              <textarea
                value={
                  form.remark
                }
                onChange={(
                  event
                ) =>
                  updateField(
                    "remark",
                    event
                      .target
                      .value
                  )
                }
                rows={4}
                placeholder="輸入設備或授權備註..."
                style={{
                  ...textareaStyle,
                  marginTop: 7,
                }}
              />
            </div>
          </div>
        </div>

        {/* Footer */}

        <div
          style={{
            padding:
              "14px 20px",
            background:
              "#f8fafc",
            borderTop:
              "1px solid #e5e7eb",
            display:
              "flex",
            justifyContent:
              "flex-end",
            gap: 9,
            position:
              "sticky",
            bottom: 0,
          }}
        >
          <button
            onClick={
              onClose
            }
            disabled={
              saving
            }
            style={
              secondaryButton
            }
          >
            取消
          </button>

          <button
            onClick={
              onSave
            }
            disabled={
              saving
            }
            style={{
              ...primaryButton,
              opacity:
                saving
                  ? 0.6
                  : 1,
            }}
          >
            {saving
              ? "儲存中..."
              : "儲存"}
          </button>
        </div>
      </div>
    </ModalOverlay>
  );
}

// =========================================================
// Form Field
// =========================================================

function FormField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (
    value: string
  ) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label
      style={{
        display:
          "block",
      }}
    >
      <span
        style={
          formLabelStyle
        }
      >
        {label}
      </span>

      <input
        type={type}
        value={value}
        placeholder={
          placeholder
        }
        onChange={(
          event
        ) =>
          onChange(
            event.target
              .value
          )
        }
        style={{
          ...inputStyle,
          marginTop: 7,
        }}
      />
    </label>
  );
}

// =========================================================
// Update License Modal
// =========================================================

function UpdateLicenseModal({
  license,
  date,
  setDate,
  remark,
  setRemark,
  onClose,
  onConfirm,
  saving,
}: {
  license: License;
  date: string;
  setDate: (
    value: string
  ) => void;
  remark: string;
  setRemark: (
    value: string
  ) => void;
  onClose: () => void;
  onConfirm: () => void;
  saving: boolean;
}) {
  return (
    <ModalOverlay
      onClose={
        saving
          ? undefined
          : onClose
      }
      zIndex={70}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 520,
          maxHeight:
            "92vh",
          overflowY:
            "auto",
          background:
            "#ffffff",
          borderRadius:
            16,
          boxShadow:
            "0 20px 60px rgba(15,23,42,.25)",
        }}
      >
        <div
          style={{
            padding:
              "18px 20px",
            borderBottom:
              "1px solid #e5e7eb",
            display:
              "flex",
            justifyContent:
              "space-between",
            alignItems:
              "center",
            gap: 12,
          }}
        >
          <div>
            <h2
              style={{
                margin: 0,
                fontSize: 20,
                fontWeight:
                  900,
              }}
            >
              更新 License
            </h2>

            <p
              style={{
                margin:
                  "4px 0 0",
                color:
                  "#64748b",
                fontSize: 12,
              }}
            >
              更新設備的 License 到期日期
            </p>
          </div>

          <button
            onClick={
              onClose
            }
            disabled={
              saving
            }
            style={
              closeButton
            }
          >
            ×
          </button>
        </div>

        <div
          style={{
            padding: 20,
          }}
        >
          <div
            style={{
              background:
                "#f8fafc",
              border:
                "1px solid #e2e8f0",
              borderRadius:
                10,
              padding: 14,
              marginBottom:
                18,
            }}
          >
            <div
              style={{
                color:
                  "#64748b",
                fontSize: 11,
                marginBottom:
                  5,
              }}
            >
              設備資訊
            </div>

            <div
              style={{
                fontSize: 17,
                fontWeight:
                  900,
              }}
            >
              {
                license.equipment
              }
            </div>

            <div
              style={{
                marginTop: 5,
                color:
                  "#475569",
                fontSize: 13,
                lineHeight:
                  1.6,
              }}
            >
              {
                license.customer
              }
              {" / "}
              {
                license.userName
              }
              {" / "}
              {
                license.model
              }
            </div>
          </div>

          <div
            style={{
              marginBottom:
                16,
            }}
          >
            <label
              style={
                formLabelStyle
              }
            >
              目前 License 到期日
            </label>

            <div
              style={{
                marginTop: 7,
                padding:
                  "10px 12px",
                background:
                  "#f1f5f9",
                borderRadius: 8,
                color:
                  "#475569",
                fontSize: 14,
              }}
            >
              {formatDate(
                license.expireDate
              )}
            </div>
          </div>

          <div
            style={{
              marginBottom:
                16,
            }}
          >
            <label
              style={
                formLabelStyle
              }
            >
              新的 License 到期日 *
            </label>

            <input
              type="date"
              value={date}
              onChange={(
                event
              ) =>
                setDate(
                  event
                    .target
                    .value
                )
              }
              style={{
                ...inputStyle,
                marginTop: 7,
              }}
            />
          </div>

          <div
            style={{
              marginBottom:
                16,
            }}
          >
            <label
              style={
                formLabelStyle
              }
            >
              更新備註
            </label>

            <textarea
              value={remark}
              onChange={(
                event
              ) =>
                setRemark(
                  event
                    .target
                    .value
                )
              }
              rows={3}
              placeholder="例如：客戶要求展延、等待驗收..."
              style={{
                ...textareaStyle,
                marginTop: 7,
              }}
            />
          </div>

          <div
            style={{
              padding:
                "10px 12px",
              borderRadius: 8,
              background:
                "#eff6ff",
              color:
                "#1d4ed8",
              fontSize: 12,
            }}
          >
            操作者：Eric
          </div>
        </div>

        <div
          style={{
            padding:
              "14px 20px",
            background:
              "#f8fafc",
            borderTop:
              "1px solid #e5e7eb",
            display:
              "flex",
            justifyContent:
              "flex-end",
            gap: 9,
          }}
        >
          <button
            onClick={
              onClose
            }
            disabled={
              saving
            }
            style={
              secondaryButton
            }
          >
            取消
          </button>

          <button
            onClick={
              onConfirm
            }
            disabled={
              saving
            }
            style={{
              ...primaryButton,
              opacity:
                saving
                  ? 0.6
                  : 1,
            }}
          >
            {saving
              ? "更新中..."
              : "確認更新"}
          </button>
        </div>
      </div>
    </ModalOverlay>
  );
}

// =========================================================
// History Modal
// =========================================================

function HistoryModal({
  license,
  history,
  onClose,
}: {
  license: License;
  history: LicenseHistory[];
  onClose: () => void;
}) {
  return (
    <ModalOverlay
      onClose={onClose}
      zIndex={80}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 850,
          maxHeight:
            "92vh",
          overflow:
            "hidden",
          background:
            "#ffffff",
          borderRadius:
            16,
          boxShadow:
            "0 20px 60px rgba(15,23,42,.25)",
          display:
            "flex",
          flexDirection:
            "column",
        }}
      >
        {/* Header */}

        <div
          style={{
            padding:
              "18px 20px",
            borderBottom:
              "1px solid #e5e7eb",
            display:
              "flex",
            justifyContent:
              "space-between",
            alignItems:
              "center",
            gap: 12,
          }}
        >
          <div
            style={{
              minWidth: 0,
            }}
          >
            <h2
              style={{
                margin: 0,
                fontSize: 20,
                fontWeight:
                  900,
              }}
            >
              License 更新歷程
            </h2>

            <div
              style={{
                marginTop: 5,
                color:
                  "#64748b",
                fontSize: 12,
                overflowWrap:
                  "anywhere",
              }}
            >
              {
                license.customer
              }
              {" / "}
              {
                license.equipment
              }
              {" / "}
              {
                license.model
              }
            </div>
          </div>

          <button
            onClick={
              onClose
            }
            style={
              closeButton
            }
          >
            ×
          </button>
        </div>

        {/* Summary */}

        <div
          style={{
            padding:
              "14px 20px",
            background:
              "#f8fafc",
            borderBottom:
              "1px solid #e5e7eb",
          }}
        >
          <div className="history-summary">
            <HistorySummary
              label="目前到期日"
              value={
                license.permanentDate
                  ? "永久授權"
                  : formatDate(
                      license.expireDate
                    )
              }
            />

            <HistorySummary
              label="最後更新日期"
              value={formatDate(
                license.updateDate
              )}
            />

            <HistorySummary
              label="更新次數"
              value={`${history.length} 次`}
            />
          </div>
        </div>

        {/* Content */}

        <div
          style={{
            overflowY:
              "auto",
            padding: 20,
          }}
        >
          {history.length ===
          0 ? (
            <div
              style={{
                padding:
                  "50px 20px",
                textAlign:
                  "center",
                color:
                  "#64748b",
              }}
            >
              <div
                style={{
                  fontSize: 34,
                  marginBottom: 10,
                }}
              >
                ↺
              </div>

              <div
                style={{
                  fontWeight:
                    800,
                  color:
                    "#475569",
                }}
              >
                尚無 License 更新歷程
              </div>

              <div
                style={{
                  marginTop: 5,
                  fontSize: 12,
                }}
              >
                當設備第一次更新 License 後，更新紀錄會顯示在這裡。
              </div>
            </div>
          ) : (
            <div
              style={{
                display:
                  "grid",
                gap: 14,
              }}
            >
              {history.map(
                (item) => (
                  <div
                    key={
                      item.id
                    }
                    style={{
                      border:
                        "1px solid #e2e8f0",
                      borderRadius:
                        12,
                      padding: 15,
                      background:
                        "#ffffff",
                    }}
                  >
                    <div
                      style={{
                        display:
                          "flex",
                        justifyContent:
                          "space-between",
                        alignItems:
                          "center",
                        gap: 10,
                        marginBottom:
                          13,
                      }}
                    >
                      <div
                        style={{
                          fontWeight:
                            900,
                          fontSize:
                            15,
                        }}
                      >
                        License 更新
                      </div>

                      <div
                        style={{
                          color:
                            "#64748b",
                          fontSize:
                            12,
                          fontWeight:
                            700,
                        }}
                      >
                        {formatDate(
                          item.updateDate
                        )}
                      </div>
                    </div>

                    <div className="history-info-grid">
                      <HistoryInfo
                        label="原到期日"
                        value={formatDate(
                          item.oldExpireDate
                        )}
                      />

                      <HistoryInfo
                        label="新到期日"
                        value={formatDate(
                          item.newExpireDate
                        )}
                        highlight
                      />

                      <HistoryInfo
                        label="操作者"
                        value={
                          item.operator
                        }
                      />
                    </div>

                    {item.remark && (
                      <div
                        style={{
                          marginTop:
                            12,
                          padding:
                            "10px 12px",
                          background:
                            "#f8fafc",
                          borderRadius:
                            8,
                          color:
                            "#475569",
                          fontSize:
                            12,
                          lineHeight:
                            1.6,
                        }}
                      >
                        <strong>
                          備註：
                        </strong>{" "}
                        {
                          item.remark
                        }
                      </div>
                    )}
                  </div>
                )
              )}
            </div>
          )}
        </div>

        {/* Footer */}

        <div
          style={{
            padding:
              "12px 20px",
            background:
              "#f8fafc",
            borderTop:
              "1px solid #e5e7eb",
            display:
              "flex",
            justifyContent:
              "flex-end",
          }}
        >
          <button
            onClick={
              onClose
            }
            style={
              primaryButton
            }
          >
            關閉
          </button>
        </div>
      </div>
    </ModalOverlay>
  );
}

// =========================================================
// History Summary
// =========================================================

function HistorySummary({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <div
        style={{
          color:
            "#64748b",
          fontSize: 10,
        }}
      >
        {label}
      </div>

      <div
        style={{
          marginTop: 4,
          fontWeight:
            900,
          fontSize: 13,
        }}
      >
        {value}
      </div>
    </div>
  );
}

// =========================================================
// History Info
// =========================================================

function HistoryInfo({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      style={{
        background:
          highlight
            ? "#eff6ff"
            : "#f8fafc",
        border:
          highlight
            ? "1px solid #bfdbfe"
            : "1px solid #e2e8f0",
        borderRadius: 8,
        padding:
          "10px 12px",
      }}
    >
      <div
        style={{
          color:
            "#64748b",
          fontSize: 10,
          marginBottom: 4,
        }}
      >
        {label}
      </div>

      <div
        style={{
          color:
            highlight
              ? "#1d4ed8"
              : "#334155",
          fontWeight:
            900,
          fontSize: 13,
          overflowWrap:
            "anywhere",
        }}
      >
        {value}
      </div>
    </div>
  );
}

// =========================================================
// Modal Overlay
// =========================================================

function ModalOverlay({
  children,
  onClose,
  zIndex,
}: {
  children: React.ReactNode;
  onClose?: () => void;
  zIndex: number;
}) {
  return (
    <div
      onClick={
        onClose
      }
      style={{
        position: "fixed",
        inset: 0,
        background:
          "rgba(15,23,42,.5)",
        display: "flex",
        alignItems:
          "center",
        justifyContent:
          "center",
        padding: 12,
        zIndex,
      }}
    >
      <div
        onClick={(event) =>
          event.stopPropagation()
        }
        style={{
          width: "100%",
          display: "flex",
          justifyContent:
            "center",
        }}
      >
        {children}
      </div>
    </div>
  );
}

// =========================================================
// Dashboard Components
// =========================================================

function StatCard({
  title,
  value,
  description,
  icon,
}: {
  title: string;
  value: number;
  description: string;
  icon: string;
}) {
  return (
    <div
      style={{
        background:
          "#ffffff",
        border:
          "1px solid #e5e7eb",
        borderRadius: 14,
        padding: 17,
        display: "flex",
        alignItems:
          "center",
        gap: 12,
        minWidth: 0,
      }}
    >
      <div
        style={{
          width: 42,
          height: 42,
          flexShrink: 0,
          borderRadius: 11,
          background:
            "#eff6ff",
          color:
            "#2563eb",
          display: "flex",
          alignItems:
            "center",
          justifyContent:
            "center",
          fontWeight: 900,
          fontSize: 18,
        }}
      >
        {icon}
      </div>

      <div
        style={{
          minWidth: 0,
        }}
      >
        <div
          style={{
            color:
              "#64748b",
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          {title}
        </div>

        <div
          style={{
            fontSize: 25,
            fontWeight: 900,
            marginTop: 1,
          }}
        >
          {value}
        </div>

        <div
          style={{
            color:
              "#94a3b8",
            fontSize: 10,
            marginTop: 2,
            whiteSpace:
              "nowrap",
            overflow:
              "hidden",
            textOverflow:
              "ellipsis",
          }}
        >
          {description}
        </div>
      </div>
    </div>
  );
}

function DashboardCard({
  title,
  value,
  description,
  buttonText,
  onClick,
}: {
  title: string;
  value: number;
  description: string;
  buttonText: string;
  onClick: () => void;
}) {
  return (
    <div
      style={{
        background:
          "#ffffff",
        border:
          "1px solid #e5e7eb",
        borderRadius: 14,
        padding: 21,
      }}
    >
      <div
        style={{
          color:
            "#64748b",
          fontSize: 13,
          fontWeight: 700,
        }}
      >
        {title}
      </div>

      <div
        style={{
          marginTop: 7,
          fontSize: 34,
          fontWeight: 900,
        }}
      >
        {value}
      </div>

      <div
        style={{
          color:
            "#64748b",
          fontSize: 13,
          marginTop: 3,
        }}
      >
        {description}
      </div>

      <button
        onClick={
          onClick
        }
        style={{
          marginTop: 17,
          border:
            "1px solid #2563eb",
          background:
            "#eff6ff",
          color:
            "#1d4ed8",
          borderRadius: 8,
          padding:
            "9px 13px",
          fontWeight: 800,
          cursor:
            "pointer",
        }}
      >
        {buttonText} →
      </button>
    </div>
  );
}

// =========================================================
// Page Header
// =========================================================

function PageHeader({
  title,
  description,
  count,
}: {
  title: string;
  description: string;
  count: number;
}) {
  return (
    <div
      style={{
        marginBottom: 18,
        display: "flex",
        justifyContent:
          "space-between",
        alignItems:
          "flex-end",
        gap: 12,
      }}
    >
      <div
        style={{
          minWidth: 0,
        }}
      >
        <h1
          style={{
            margin: 0,
            fontSize: 27,
            fontWeight: 900,
          }}
        >
          {title}
        </h1>

        <p
          style={{
            margin:
              "6px 0 0",
            color:
              "#64748b",
            fontSize: 13,
          }}
        >
          {description}
        </p>
      </div>

      <div
        style={{
          flexShrink: 0,
          background:
            "#ffffff",
          border:
            "1px solid #e5e7eb",
          borderRadius: 10,
          padding:
            "8px 12px",
          color:
            "#475569",
          fontSize: 12,
          fontWeight: 800,
        }}
      >
        {count} 筆
      </div>
    </div>
  );
}

// =========================================================
// Navigation
// =========================================================

function NavButton({
  active,
  onClick,
  icon,
  text,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  icon: string;
  text: string;
  badge?: number;
}) {
  return (
    <button
      onClick={
        onClick
      }
      style={{
        width: "100%",
        border: "none",
        borderRadius: 9,
        background:
          active
            ? "#eff6ff"
            : "transparent",
        color:
          active
            ? "#1d4ed8"
            : "#475569",
        padding:
          "11px 12px",
        display: "flex",
        alignItems:
          "center",
        gap: 10,
        cursor:
          "pointer",
        fontWeight:
          active
            ? 800
            : 600,
        marginBottom: 5,
        textAlign:
          "left",
      }}
    >
      <span
        style={{
          width: 22,
          textAlign:
            "center",
          fontWeight: 900,
        }}
      >
        {icon}
      </span>

      <span
        style={{
          flex: 1,
        }}
      >
        {text}
      </span>

      {badge !==
        undefined &&
        badge > 0 && (
          <span
            style={{
              minWidth: 22,
              height: 22,
              padding:
                "0 6px",
              borderRadius:
                999,
              background:
                "#dc2626",
              color:
                "#ffffff",
              fontSize: 11,
              display: "flex",
              alignItems:
                "center",
              justifyContent:
                "center",
              fontWeight: 900,
            }}
          >
            {badge}
          </span>
        )}
    </button>
  );
}

function MobileNavButton({
  active,
  icon,
  text,
  badge,
  onClick,
}: {
  active: boolean;
  icon: string;
  text: string;
  badge?: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={
        onClick
      }
      className={
        "mobile-bottom-button" +
        (active
          ? " active"
          : "")
      }
    >
      <span
        className="mobile-bottom-icon"
        style={{
          position:
            "relative",
        }}
      >
        {icon}

        {badge !==
          undefined &&
          badge > 0 && (
            <span
              style={{
                position:
                  "absolute",
                top: -5,
                right: -12,
                minWidth: 15,
                height: 15,
                padding:
                  "0 3px",
                borderRadius:
                  999,
                background:
                  "#dc2626",
                color:
                  "#ffffff",
                fontSize: 9,
                display:
                  "flex",
                alignItems:
                  "center",
                justifyContent:
                  "center",
              }}
            >
              {badge}
            </span>
          )}
      </span>

      <span>
        {text}
      </span>
    </button>
  );
}

// =========================================================
// Styles
// =========================================================

const primaryButton: CSSProperties =
  {
    border: "none",
    borderRadius: 9,
    padding:
      "10px 16px",
    background:
      "#2563eb",
    color:
      "#ffffff",
    fontWeight: 800,
    cursor: "pointer",
    minHeight: 40,
  };

const secondaryButton: CSSProperties =
  {
    border:
      "1px solid #cbd5e1",
    background:
      "#ffffff",
    color:
      "#334155",
    borderRadius: 8,
    padding:
      "9px 15px",
    fontWeight: 800,
    cursor: "pointer",
    minHeight: 40,
  };

const cardStyle: CSSProperties =
  {
    background:
      "#ffffff",
    border:
      "1px solid #e5e7eb",
    borderRadius: 16,
    overflow:
      "hidden",
    boxShadow:
      "0 2px 8px rgba(15,23,42,.04)",
  };

const thStyle: CSSProperties =
  {
    padding:
      "13px 14px",
    fontSize: 12,
    fontWeight: 800,
    color:
      "#64748b",
    borderBottom:
      "1px solid #e5e7eb",
    whiteSpace:
      "nowrap",
  };

const tdStyle: CSSProperties =
  {
    padding:
      "14px",
    fontSize: 13,
    whiteSpace:
      "nowrap",
  };

const actionButton: CSSProperties =
  {
    border:
      "1px solid #cbd5e1",
    background:
      "#ffffff",
    color:
      "#334155",
    borderRadius: 7,
    padding:
      "7px 9px",
    fontSize: 11,
    fontWeight: 800,
    cursor:
      "pointer",
  };

const searchInputStyle: CSSProperties =
  {
    width: "100%",
    boxSizing:
      "border-box",
    padding:
      "11px 13px",
    border:
      "1px solid #d1d5db",
    borderRadius: 9,
    fontSize: 14,
    background:
      "#ffffff",
  };

const selectStyle: CSSProperties =
  {
    padding:
      "10px 13px",
    border:
      "1px solid #d1d5db",
    borderRadius: 9,
    background:
      "#ffffff",
    fontSize: 14,
    minHeight: 42,
  };

const inputStyle: CSSProperties =
  {
    width: "100%",
    boxSizing:
      "border-box",
    padding:
      "11px 12px",
    border:
      "1px solid #d1d5db",
    borderRadius: 8,
    fontSize: 14,
    background:
      "#ffffff",
  };

const textareaStyle: CSSProperties =
  {
    width: "100%",
    boxSizing:
      "border-box",
    padding:
      "11px 12px",
    border:
      "1px solid #d1d5db",
    borderRadius: 8,
    fontSize: 14,
    resize:
      "vertical",
    background:
      "#ffffff",
  };

const formLabelStyle: CSSProperties =
  {
    display: "block",
    color:
      "#334155",
    fontSize: 13,
    fontWeight: 800,
  };

const closeButton: CSSProperties =
  {
    width: 38,
    height: 38,
    flexShrink: 0,
    border: "none",
    background:
      "#f1f5f9",
    color:
      "#64748b",
    borderRadius: 9,
    fontSize: 24,
    lineHeight: 1,
    cursor:
      "pointer",
  };