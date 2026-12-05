"use client";

import { useCallback, useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import type { Customer, CustomersResponse, CustomerStatus } from "@/lib/types";
import CustomerRow from "./CustomerRow";
import BulkActions from "./BulkActions";
import AddCustomerModal from "./AddCustomerModal";

function CustomersContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // ── query state ──────────────────────────────────────────────
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [status, setStatus] = useState<CustomerStatus | "">(
    (searchParams.get("status") as CustomerStatus | "") ?? "",
  );
  const page = parseInt(searchParams.get("page") ?? "1", 10);

  // ── data state ───────────────────────────────────────────────
  const [data, setData] = useState<CustomersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ── selection for bulk actions ───────────────────────────────
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // ── add-modal ────────────────────────────────────────────────
  const [showAddModal, setShowAddModal] = useState(false);

  // ── build query string ───────────────────────────────────────
  const buildQuery = useCallback(
    (overrides: Partial<{ q: string; status: string; page: number }> = {}) => {
      const params = new URLSearchParams();
      const q = overrides.q ?? search;
      const s = overrides.status ?? status;
      const p = overrides.page ?? page;

      if (q) params.set("q", q);
      if (s) params.set("status", s);
      if (p > 1) params.set("page", String(p));
      return params.toString();
    },
    [search, status, page],
  );

  // ── sync URL when filters change ─────────────────────────────
  const applyFilters = useCallback(
    (overrides: Parameters<typeof buildQuery>[0] = {}) => {
      const qs = buildQuery(overrides);
      router.push(qs ? `${pathname}?${qs}` : pathname);
    },
    [buildQuery, router, pathname],
  );

  // ── fetch customers ──────────────────────────────────────────
  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSelectedIds(new Set());

    try {
      const qs = buildQuery();
      const res = await fetch(`/api/admin/customers${qs ? `?${qs}` : ""}`);

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `HTTP ${res.status}`);
      }

      setData(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load customers");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [buildQuery]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  // ── handlers ─────────────────────────────────────────────────

  // Search submit
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    applyFilters({ q: search, page: 1 });
  };

  // Status filter change
  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value as CustomerStatus | "";
    setStatus(val);
    applyFilters({ status: val, page: 1 });
  };

  // Single delete
  const handleDelete = async (id: string) => {
    const customer = data?.customers.find((c) => c.id === id);
    if (
      !window.confirm(
        `Delete ${customer?.name ?? "this customer"}? This cannot be undone.`,
      )
    )
      return;

    try {
      const res = await fetch(`/api/admin/customers/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      fetchCustomers();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed");
    }
  };

  // Block / Unblock
  const handleToggleStatus = async (id: string, newStatus: CustomerStatus) => {
    try {
      const res = await fetch(`/api/admin/customers/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error("Status update failed");
      fetchCustomers();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Status update failed");
    }
  };

  // Bulk delete
  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (
      !window.confirm(
        `Delete ${selectedIds.size} selected customer(s)? This cannot be undone.`,
      )
    )
      return;

    try {
      const res = await fetch("/api/admin/customers/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [...selectedIds] }),
      });
      if (!res.ok) throw new Error("Bulk delete failed");
      fetchCustomers();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Bulk delete failed");
    }
  };

  // Export CSV
  const handleExport = async () => {
    try {
      const qs = buildQuery();
      const res = await fetch(`/api/admin/customers/export${qs ? `?${qs}` : ""}`);
      if (!res.ok) throw new Error("Export failed");

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `customers-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Export failed");
    }
  };

  // Select-all checkbox
  const handleSelectAll = (checked: boolean) => {
    setSelectedIds(
      checked ? new Set(data?.customers.map((c) => c.id) ?? []) : new Set(),
    );
  };

  // Single checkbox
  const handleSelectOne = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  // Pagination
  const goToPage = (p: number) => {
    applyFilters({ page: p });
  };

  // Add customer created
  const handleCustomerCreated = () => {
    setShowAddModal(false);
    fetchCustomers();
  };

  // ── render ───────────────────────────────────────────────────

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      {/* ── Header ──────────────────────────────────────────── */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Customers</h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            + Add Customer
          </button>
        </div>
      </div>

      {/* ── Search + Filter ─────────────────────────────────── */}
      <form
        onSubmit={handleSearchSubmit}
        className="mb-4 flex flex-col gap-2 sm:flex-row"
      >
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, phone…"
          className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-blue-500 focus:ring-blue-500"
        />
        <select
          value={status}
          onChange={handleStatusChange}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="blocked">Blocked</option>
        </select>
        <button
          type="submit"
          className="rounded-lg bg-gray-900 px-6 py-2 text-sm font-medium text-white hover:bg-gray-800"
        >
          Search
        </button>
        {(search || status) && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setStatus("");
              applyFilters({ q: "", status: "", page: 1 });
            }}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50"
          >
            Clear
          </button>
        )}
      </form>

      {/* ── Bulk Actions ────────────────────────────────────── */}
      <BulkActions
        selectedCount={selectedIds.size}
        onBulkDelete={handleBulkDelete}
        onClearSelection={() => setSelectedIds(new Set())}
      />

      {/* ── Table ───────────────────────────────────────────── */}
      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center text-red-700">
          <p className="font-medium">{error}</p>
          <button
            type="button"
            onClick={fetchCustomers}
            className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-14 animate-pulse rounded-lg bg-gray-200"
            />
          ))}
        </div>
      ) : !data || data.customers.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-gray-50 p-12 text-center">
          <p className="text-lg text-gray-500">No customers found.</p>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="mt-4 rounded-lg bg-blue-600 px-6 py-2 text-sm text-white hover:bg-blue-700"
          >
            + Add your first customer
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3">
                  <input
                    type="checkbox"
                    checked={
                      data.customers.length > 0 &&
                      selectedIds.size === data.customers.length
                    }
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300"
                    aria-label="Select all"
                  />
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
                  Name
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
                  Email
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
                  Phone
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
                  Created
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {data.customers.map((customer) => (
                <CustomerRow
                  key={customer.id}
                  customer={customer}
                  selected={selectedIds.has(customer.id)}
                  onSelect={handleSelectOne}
                  onDelete={handleDelete}
                  onToggleStatus={handleToggleStatus}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Pagination ──────────────────────────────────────── */}
      {data && data.totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between">
          <p className="text-sm text-gray-500">
            Showing {(data.page - 1) * data.pageSize + 1}–
            {Math.min(data.page * data.pageSize, data.total)} of {data.total}
          </p>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => goToPage(data.page - 1)}
              disabled={data.page <= 1}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:opacity-40"
            >
              ← Prev
            </button>
            {Array.from({ length: data.totalPages }, (_, i) => i + 1)
              .filter(
                (p) =>
                  p === 1 ||
                  p === data.totalPages ||
                  Math.abs(p - data.page) <= 2,
              )
              .map((p, idx, arr) => (
                <span key={p} className="flex items-center gap-1">
                  {idx > 0 && arr[idx - 1] !== p - 1 && (
                    <span className="px-1 text-gray-400">…</span>
                  )}
                  <button
                    type="button"
                    onClick={() => goToPage(p)}
                    className={`rounded-lg px-3 py-2 text-sm ${
                      p === data.page
                        ? "bg-blue-600 text-white"
                        : "border border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    {p}
                  </button>
                </span>
              ))}
            <button
              type="button"
              onClick={() => goToPage(data.page + 1)}
              disabled={data.page >= data.totalPages}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:opacity-40"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {/* ── Add Customer Modal ──────────────────────────────── */}
      {showAddModal && (
        <AddCustomerModal
          onClose={() => setShowAddModal(false)}
          onCreated={handleCustomerCreated}
        />
      )}
    </div>
  );
}

// Wrap in Suspense for useSearchParams (Next.js 14+ requirement)
export default function CustomersPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-8">
          <div className="mb-6 h-8 w-48 animate-pulse rounded bg-gray-200" />
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-14 animate-pulse rounded-lg bg-gray-200" />
            ))}
          </div>
        </div>
      }
    >
      <CustomersContent />
    </Suspense>
  );
}
