"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { GripVertical, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

import { SafeRemoteImage } from "@/components/shared/SafeRemoteImage";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  Category,
  CategoryVisibility,
} from "@/features/cms/types/category.types";
import { cn } from "@/lib/utils";

interface CategoryTableProps {
  categories: Category[];
  isReordering?: boolean;
  onDelete: (category: Category) => void;
  onReorder?: (next: Category[]) => void;
}

const columnHelper = createColumnHelper<Category>();

const VISIBILITY_LABELS: Record<CategoryVisibility, string> = {
  VISIBLE: "Visible",
  NOT_VISIBLE: "Not Visible",
};

function getVisibility(isVisible: boolean): CategoryVisibility {
  return isVisible ? "VISIBLE" : "NOT_VISIBLE";
}

function formatDisplayOrder(order: number): string {
  return order.toString().padStart(2, "0");
}

function SortableCategoryRow({
  category,
  children,
  disabled,
}: {
  category: Category;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: category.id, disabled });

  return (
    <TableRow
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn(
        "border-b border-gray-100 hover:bg-gray-50",
        isDragging && "relative z-10 bg-white shadow-md",
      )}
      data-dragging={isDragging ? "true" : undefined}
    >
      <TableCell className="w-10 py-4">
        <button
          type="button"
          className="cursor-grab touch-none text-gray-300 hover:text-gray-500 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
          aria-label={`Drag to reorder ${category.name}`}
          disabled={disabled}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-4" />
        </button>
      </TableCell>
      {children}
    </TableRow>
  );
}

export function CategoryTable({
  categories,
  isReordering = false,
  onDelete,
  onReorder,
}: CategoryTableProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const categoryIds = useMemo(
    () => categories.map((category) => category.id),
    [categories],
  );

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: "category",
        header: "CATEGORY",
        cell: ({ row }) => {
          const category = row.original;

          return (
            <div className="flex items-center gap-3">
              <div className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-gray-100">
                <SafeRemoteImage
                  src={category.thumbnailUrl}
                  alt={category.name}
                  fill
                  className="object-cover"
                  sizes="40px"
                />
              </div>
              <p className="font-semibold text-[#1A1A1A]">{category.name}</p>
            </div>
          );
        },
      }),
      columnHelper.accessor("displayOrder", {
        header: "DISPLAY ORDER",
        cell: (info) => (
          <span className="text-sm font-medium text-[#1A1A1A]">
            {formatDisplayOrder(info.getValue())}
          </span>
        ),
      }),
      columnHelper.accessor("productCount", {
        header: "PRODUCTS",
        cell: (info) => (
          <span className="text-sm text-[#64748B]">{info.getValue()}</span>
        ),
      }),
      columnHelper.accessor("isVisible", {
        header: "VISIBILITY",
        cell: (info) => {
          const visibility = getVisibility(info.getValue());

          return (
            <StatusBadge
              status={visibility}
              label={VISIBILITY_LABELS[visibility]}
            />
          );
        },
      }),
      columnHelper.accessor("lastUpdated", {
        header: "LAST UPDATED",
        cell: (info) => (
          <span className="text-sm text-[#64748B]">{info.getValue()}</span>
        ),
      }),
      columnHelper.display({
        id: "actions",
        header: "ACTIONS",
        cell: ({ row }) => {
          const category = row.original;

          return (
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon-sm"
                className="size-8 text-gray-400 hover:text-[#1A1A1A]"
                render={
                  <Link
                    href={`/customer-app-cms/categories/${category.id}/edit`}
                  />
                }
              >
                <Pencil className="size-4" />
                <span className="sr-only">Edit {category.name}</span>
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                className="size-8 text-gray-400 hover:text-red-600"
                onClick={() => onDelete(category)}
              >
                <Trash2 className="size-4" />
                <span className="sr-only">Delete {category.name}</span>
              </Button>
            </div>
          );
        },
      }),
    ],
    [onDelete],
  );

  const table = useReactTable({
    data: categories,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.id,
  });

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !onReorder) return;
    const oldIndex = categories.findIndex(
      (category) => category.id === active.id,
    );
    const newIndex = categories.findIndex(
      (category) => category.id === over.id,
    );
    if (oldIndex < 0 || newIndex < 0) return;
    onReorder(arrayMove(categories, oldIndex, newIndex));
  };

  return (
    <div className="overflow-x-auto">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow
                key={headerGroup.id}
                className="border-gray-100 bg-gray-50 hover:bg-gray-50"
              >
                <TableHead className="w-10 text-xs font-medium tracking-wide text-gray-500 uppercase" />
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    className="text-xs font-medium tracking-wide text-gray-500 uppercase"
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <SortableContext
            items={categoryIds}
            strategy={verticalListSortingStrategy}
          >
            <TableBody>
              {table.getRowModel().rows.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell
                    colSpan={columns.length + 1}
                    className="py-10 text-center text-sm text-[#64748B]"
                  >
                    No categories match this filter.
                  </TableCell>
                </TableRow>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <SortableCategoryRow
                    key={row.id}
                    category={row.original}
                    disabled={isReordering || !onReorder}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id} className="py-4">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </TableCell>
                    ))}
                  </SortableCategoryRow>
                ))
              )}
            </TableBody>
          </SortableContext>
        </Table>
      </DndContext>
    </div>
  );
}
