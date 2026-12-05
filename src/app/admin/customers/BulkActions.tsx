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
