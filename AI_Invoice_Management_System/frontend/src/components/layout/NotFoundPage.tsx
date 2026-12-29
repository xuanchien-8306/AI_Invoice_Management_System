import { Link } from 'react-router-dom';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';

export function NotFoundPage() {
  return (
    <div className="bg-surface-card border border-outline-subtle rounded-lg p-12 flex flex-col items-center justify-center text-center gap-4 my-8">
      <div className="w-16 h-16 rounded-full bg-primary-soft text-primary flex items-center justify-center">
        <Icon name="search_off" className="text-[32px]" />
      </div>
      <div className="flex flex-col gap-1 max-w-md">
        <h2 className="font-headline text-headline-md text-on-surface">
          Không tìm thấy trang yêu cầu (404)
        </h2>
        <p className="font-body text-body-md text-on-surface-muted">
          Đường dẫn bạn truy cập không tồn tại hoặc đã được chuyển sang mục khác trong hệ thống
          SmartBill AI.
        </p>
      </div>
      <Link to="/">
        <Button icon="dashboard">Quay về Tổng quan</Button>
      </Link>
    </div>
  );
}
