import { Button } from './Button';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  itemLabel?: string;
}

export function Pagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  itemLabel = 'bản ghi',
}: PaginationProps) {
  const start = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, totalItems);
  const safeTotalPages = Math.max(1, totalPages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-outline-subtle">
      <p className="font-body text-body-sm text-on-surface-muted tabular-nums">
        Hiển thị <strong className="text-on-surface">{start}</strong> –{' '}
        <strong className="text-on-surface">{end}</strong> trong tổng số{' '}
        <strong className="text-on-surface">{totalItems}</strong> {itemLabel}
      </p>
      <div className="flex items-center gap-1.5">
        <Button
          variant="secondary"
          size="sm"
          icon="chevron_left"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          Trước
        </Button>
        {Array.from({ length: safeTotalPages }, (_, idx) => idx + 1)
          .slice(Math.max(0, currentPage - 3), Math.min(safeTotalPages, currentPage + 2))
          .map((page) => (
            <button
              key={page}
              type="button"
              onClick={() => onPageChange(page)}
              className={`min-w-[32px] h-8 px-2 rounded-md font-label text-label-md tabular-nums transition-colors ${
                page === currentPage
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-card text-on-surface border border-outline-subtle hover:bg-surface-subtle'
              }`}
            >
              {page}
            </button>
          ))}
        <Button
          variant="secondary"
          size="sm"
          iconRight="chevron_right"
          disabled={currentPage >= safeTotalPages}
          onClick={() => onPageChange(currentPage + 1)}
        >
          Sau
        </Button>
      </div>
    </div>
  );
}
