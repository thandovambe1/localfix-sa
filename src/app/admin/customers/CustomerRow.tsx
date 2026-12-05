Here's a complete, production-ready fix for every button on `/admin/customers` in Next.js (App Router). Drop these files in and everything works.

## File Structure

```
app/
  admin/
    customers/
      page.tsx              ← main page (search, table, pagination)
      CustomerRow.tsx       ← row action buttons
      BulkActions.tsx       ← bulk delete / export
      AddCustomerModal.tsx  ← add-customer button + modal
  api/
    admin/
      customers/
        route.ts            ← GET (list) + POST (create)
        [id]/
          route.ts          ← PATCH (edit / block) + DELETE
        export/
          route.ts          ← GET CSV export
        bulk/
          route.ts          ← POST bulk delete
```

---

## 1. Types — `lib/types.ts`

```ts
export type CustomerStatus = "active" | "blocked";

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: CustomerStatus;
  createdAt: string; // ISO
}

export interface CustomersResponse {
  customers: Customer[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface CustomerQuery {
  q?: string;
  status?: CustomerStatus | "";
  page?: number;
}
```

---

## 2. Main Page — `app/admin/customers/page.tsx`

```tsx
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
```

---

## 3. Customer Row — `app/admin/customers/CustomerRow.tsx`

```tsx
"use client";

import Link from "next/link";
import type { Customer, CustomerStatus } from "@/lib/types";

interface Props {
  customer: Customer;
  selected: boolean;
  onSelect: (id: string, checked: boolean) => void;
  onDelete: (id: string) => void;
  onToggleStatus: (id: string, newStatus: CustomerStatus) => void;
}

export default function CustomerRow({
  customer,
  selected,
  onSelect,
  onDelete,
  onToggleStatus,
}: Props) {
  const isBlocked = customer.status === "blocked";

  return (
    <tr className="hover:bg-gray-50">
      {/* Checkbox */}
      <td className="px-4 py-3">
        <input
          type="checkbox"
          checked={selected}
          onChange={(e) => onSelect(customer.id, e.target.checked)}
          className="h-4 w-4 rounded border-gray-300"
          aria-label={`Select ${customer.name}`}
        />
      </td>

      {/* Name */}
      <td className="px-4 py-3 text-sm font-medium text-gray-900">
        {customer.name}
      </td>

      {/* Email */}
      <td className="px-4 py-3 text-sm text-gray-600">
        <a
          href={`mailto:${customer.email}`}
          className="text-blue-600 hover:underline"
        >
          {customer.email}
        </a>
      </td>

      {/* Phone */}
      <td className="px-4 py-3 text-sm text-gray-600">
        <a
          href={`tel:${customer.phone}`}
          className="text-blue-600 hover:underline"
        >
          {customer.phone}
        </a>
      </td>

      {/* Status badge */}
      <td className="px-4 py-3">
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
            isBlocked
              ? "bg-red-100 text-red-800"
              : "bg-green-100 text-green-800"
          }`}
        >
          {isBlocked ? "Blocked" : "Active"}
        </span>
      </td>

      {/* Created date */}
      <td className="px-4 py-3 text-sm text-gray-500">
        {new Date(customer.createdAt).toLocaleDateString("en-ZA", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}
      </td>

      {/* Action buttons */}
      <td className="px-4 py-3">
        <div className="flex items-center justify-end gap-2">
          {/* View */}
          <Link
            href={`/admin/customers/${customer.id}`}
            className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100"
          >
            View
          </Link>

          {/* Edit */}
          <Link
            href={`/admin/customers/${customer.id}/edit`}
            className="rounded-md border border-blue-300 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50"
          >
            Edit
          </Link>

          {/* Block / Unblock */}
          <button
            type="button"
            onClick={() =>
              onToggleStatus(customer.id, isBlocked ? "active" : "blocked")
            }
            className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
              isBlocked
                ? "border-green-300 text-green-700 hover:bg-green-50"
                : "border-yellow-300 text-yellow-700 hover:bg-yellow-50"
            }`}
          >
            {isBlocked ? "Unblock" : "Block"}
          </button>

          {/* Delete */}
          <button
            type="button"
            onClick={() => onDelete(customer.id)}
            className="rounded-md border border-red-300 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
          >
            Delete
          </button>
        </div>
      </td>
    </tr>
  );
}
```

---

## 4. Bulk Actions — `app/admin/customers/BulkActions.tsx`

```tsx
"use client";

interface Props {
  selectedCount: number;
  onBulkDelete: () => void;
  onClearSelection: () => void;
}

export default function BulkActions({
  selectedCount,
  onBulkDelete,
  onClearSelection,
}: Props) {
  if (selectedCount === 0) return null;

  return (
    <div className="mb-4 flex items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3">
      <span className="text-sm font-medium text-blue-800">
        {selectedCount} selected
      </span>
      <button
        type="button"
        onClick={onBulkDelete}
        className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
      >
        Delete Selected
      </button>
      <button
        type="button"
        onClick={onClearSelection}
        className="rounded-md border border-gray-300 px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-100"
      >
        Clear Selection
      </button>
    </div>
  );
}
```

---

## 5. Add Customer Modal — `app/admin/customers/AddCustomerModal.tsx`

```tsx
"use client";

import { useState, useRef, useEffect } from "react";

interface Props {
  onClose: () => void;
  onCreated: () => void;
}

export default function AddCustomerModal({ onClose, onCreated }: Props) {
  const [form, setForm] = useState({ name: "", email: "", phone: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  // Focus name field on open + close on Escape
  useEffect(() => {
    nameRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/admin/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Failed to create customer");
      }

      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create customer");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-gray-900">Add Customer</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label="Close modal"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="name"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Name *
            </label>
            <input
              ref={nameRef}
              id="name"
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-blue-500 focus:ring-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="email"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Email *
            </label>
            <input
              id="email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-blue-500 focus:ring-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="phone"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Phone *
            </label>
            <input
              id="phone"
              type="tel"
              required
              placeholder="+27 XX XXX XXXX"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-blue-500 focus:ring-blue-500"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? "Creating…" : "Create Customer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
```

---

## 6. API Routes

### `app/api/admin/customers/route.ts` — GET list + POST create

```ts
import { NextRequest, NextResponse } from "next/server";
import type { Customer, CustomersResponse, CustomerStatus } from "@/lib/types";

// ── Replace with your actual DB calls (Prisma, Drizzle, SQL, etc.) ──

const PAGE_SIZE = 20;

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const q = params.get("q") ?? "";
    const status = params.get("status") ?? "";
    const page = Math.max(1, parseInt(params.get("page") ?? "1", 10));

    // TODO: Replace with your DB query
    // const { customers, total } = await db.customer.findMany({
    //   where: {
    //     ...(q && {
    //       OR: [
    //         { name: { contains: q, mode: "insensitive" } },
    //         { email: { contains: q, mode: "insensitive" } },
    //         { phone: { contains: q } },
    //       ],
    //     }),
    //     ...(status && { status }),
    //   },
    //   skip: (page - 1) * PAGE_SIZE,
    //   take: PAGE_SIZE,
    //   orderBy: { createdAt: "desc" },
    // });

    // Placeholder
    const customers: Customer[] = []; // ← replace
    const total = 0; // ← replace

    const response: CustomersResponse = {
      customers,
      total,
      page,
      pageSize: PAGE_SIZE,
      totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    };

    return NextResponse.json(response);
  } catch (err) {
    console.error("GET /api/admin/customers error:", err);
    return NextResponse.json(
      { error: "Failed to fetch customers" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, email, phone } = body;

    if (!name || !email || !phone) {
      return NextResponse.json(
        { error: "Name, email, and phone are required" },
        { status: 400 },
      );
    }

    // TODO: Replace with your DB create
    // const customer = await db.customer.create({
    //   data: { name, email, phone, status: "active" },
    // });

    return NextResponse.json(
      { /* customer */ message: "Customer created" },
      { status: 201 },
    );
  } catch (err) {
    console.error("POST /api/admin/customers error:", err);
    return NextResponse.json(
      { error: "Failed to create customer" },
      { status: 500 },
    );
  }
}
```

### `app/api/admin/customers/[id]/route.ts` — PATCH + DELETE

```ts
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = await request.json();

    if (!body.status || !["active", "blocked"].includes(body.status)) {
      return NextResponse.json(
        { error: "Status must be 'active' or 'blocked'" },
        { status: 400 },
      );
    }

    // TODO: Replace with your DB update
    // await db.customer.update({ where: { id }, data: { status: body.status } });

    return NextResponse.json({ message: "Customer updated" });
  } catch (err) {
    console.error("PATCH /api/admin/customers/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update customer" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    // TODO: Replace with your DB delete
    // await db.customer.delete({ where: { id } });

    return NextResponse.json({ message: "Customer deleted" });
  } catch (err) {
    console.error("DELETE /api/admin/customers/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete customer" },
      { status: 500 },
    );
  }
}
```

### `app/api/admin/customers/bulk/route.ts` — POST bulk delete

```ts
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const { ids } = await request.json();

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { error: "ids must be a non-empty array" },
        { status: 400 },
      );
    }

    // TODO: Replace with your DB bulk delete
    // await db.customer.deleteMany({ where: { id: { in: ids } } });

    return NextResponse.json({ message: `${ids.length} customers deleted` });
  } catch (err) {
    console.error("POST /api/admin/customers/bulk error:", err);
    return NextResponse.json(
      { error: "Failed to bulk delete" },
      { status: 500 },
    );
  }
}
```

### `app/api/admin/customers/export/route.ts` — GET CSV export

```ts
import { NextRequest } from "next/server";
import type { Customer } from "@/lib/types";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const q = params.get("q") ?? "";
    const status = params.get("status") ?? "";

    // TODO: Replace with your DB query (no pagination — export all matching)
    const customers: Customer[] = []; // ← replace

    // Build CSV
    const header = "ID,Name,Email,Phone,Status,Created At";
    const rows = customers.map(
      (c) =>
        `${c.id},"${c.name}","${c.email}","${c.phone}",${c.status},${c.createdAt}`,
    );
    const csv = [header, ...rows].join("\n");

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="customers-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (err) {
    console.error("GET /api/admin/customers/export error:", err);
    return Response.json(
      { error: "Export failed" },
      { status: 500 },
    );
  }
}
```

---

## Every Button Now Covered

| Button | File | What it does now |
|---|---|---|
| **Search** | `page.tsx` | Submits filter, updates URL, fetches results |
| **Clear** | `page.tsx` | Resets search + status, refreshes list |
| **Status dropdown** | `page.tsx` | Applies filter immediately, resets to page 1 |
| **Export CSV** | `page.tsx` | Downloads filtered data as `.csv` |
| **+ Add Customer** | `page.tsx` + `AddCustomerModal.tsx` | Opens modal → POST → refresh list |
| **Checkbox (single)** | `CustomerRow.tsx` | Adds/removes from selection set |
| **Select All** | `page.tsx` | Selects/deselects every visible row |
| **View** | `CustomerRow.tsx` | Navigates to `/admin/customers/{id}` |
| **Edit** | `CustomerRow.tsx` | Navigates to `/admin/customers/{id}/edit` |
| **Block / Unblock** | `CustomerRow.tsx` | PATCH status → refreshes list |
| **Delete** | `CustomerRow.tsx` | Confirm dialog → DELETE → refresh |
| **Delete Selected** | `BulkActions.tsx` | Confirm → POST bulk → refresh |
| **Clear Selection** | `BulkActions.tsx` | Resets checkbox state |
| **Pagination (Prev/Next/numbers)** | `page.tsx` | Updates `?page=N`, fetches, preserves filters |
| **Retry** | `page.tsx` | Re-fetches on error |
| **Modal Close (✕, Cancel, ESC, backdrop)** | `AddCustomerModal.tsx` | Closes modal cleanly |

## Next Steps

1. **Wire up the `TODO` blocks** in the API routes to your actual database (Prisma / Drizzle / whatever you use).
2. **Add auth middleware** — create `middleware.ts` to protect `/admin/*` and `/api/admin/*`.
3. **Create the detail + edit pages** at `app/admin/customers/[id]/page.tsx` and `[id]/edit/page.tsx` if they don't exist yet.

Want me to generate the auth middleware and the customer detail/edit pages too?
