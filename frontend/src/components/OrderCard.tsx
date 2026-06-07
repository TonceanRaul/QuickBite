import { Link } from 'react-router-dom';
import type { Order } from '../types';
import StatusBadge from './StatusBadge';
import { getRestaurant } from '../data/restaurants';

interface Props {
  order: Order;
}

export default function OrderCard({ order }: Props) {
  const restaurant = getRestaurant(order.restaurantId);
  const date = new Date(order.createdAt).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <Link to={`/orders/${order.id}`} className="card block p-5 transition hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-3xl">{restaurant?.emoji ?? '🍽️'}</span>
          <div>
            <p className="font-semibold text-gray-900">{restaurant?.name ?? order.restaurantId}</p>
            <p className="mt-0.5 text-sm text-gray-500">{date}</p>
          </div>
        </div>
        <StatusBadge status={order.status} size="sm" />
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-gray-50 pt-4">
        <div className="flex flex-wrap gap-1.5">
          {order.items.slice(0, 3).map((item) => (
            <span key={item.menuItemId} className="rounded-lg bg-gray-100 px-2.5 py-1 text-xs text-gray-600">
              {item.quantity}× {item.name}
            </span>
          ))}
          {order.items.length > 3 && (
            <span className="rounded-lg bg-gray-100 px-2.5 py-1 text-xs text-gray-500">
              +{order.items.length - 3} more
            </span>
          )}
        </div>
        <p className="shrink-0 font-semibold text-gray-900">
          {order.totalAmount.toFixed(2)} {order.currency}
        </p>
      </div>

      {order.status === 'OUT_FOR_DELIVERY' && order.driverName && (
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-green-50 px-3 py-2 text-sm text-green-700">
          <span>🛵</span>
          <span>
            <strong>{order.driverName}</strong> is on the way — ETA {order.etaMinutes} min
          </span>
        </div>
      )}
    </Link>
  );
}
