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
