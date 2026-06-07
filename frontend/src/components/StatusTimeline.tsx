import type { Order, OrderStatus } from '../types';

interface Step {
  status: OrderStatus;
  label: string;
  emoji: string;
  description: (order: Order) => string;
}

const HAPPY_PATH: Step[] = [
  {
    status: 'PENDING',
    label: 'Order Placed',
    emoji: '📋',
    description: () => 'Waiting for payment to be processed',
  },
  {
    status: 'CONFIRMED',
    label: 'Payment Confirmed',
    emoji: '💳',
    description: () => 'Payment accepted — finding a driver',
  },
  {
    status: 'OUT_FOR_DELIVERY',
    label: 'Out for Delivery',
    emoji: '🛵',
    description: (o) =>
      o.driverName ? `${o.driverName} is on the way — ETA ${o.etaMinutes} min` : 'Driver is on the way',
  },
];

const STATUS_RANK: Record<OrderStatus, number> = {
  PENDING: 0,
  CONFIRMED: 1,
  OUT_FOR_DELIVERY: 2,
  CANCELLED: -1,
};

interface Props {
  order: Order;
}

export default function StatusTimeline({ order }: Props) {
  const isCancelled = order.status === 'CANCELLED';
  const currentRank = STATUS_RANK[order.status];

  return (
    <div className="space-y-0">
      {HAPPY_PATH.map((step, i) => {
        const stepRank = STATUS_RANK[step.status];
        const isPast = !isCancelled && currentRank > stepRank;
        const isCurrent = !isCancelled && currentRank === stepRank;
        const isFuture = isCancelled || currentRank < stepRank;

        return (
          <div key={step.status} className="flex gap-4">
            {/* Connector */}
            <div className="flex flex-col items-center">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-lg transition-all ${
                  isPast
                    ? 'border-green-500 bg-green-500 text-white'
                    : isCurrent
                    ? 'border-brand-500 bg-brand-50 text-brand-600'
                    : 'border-gray-200 bg-gray-50 text-gray-300'
                }`}
              >
                {isPast ? '✓' : step.emoji}
              </div>
              {i < HAPPY_PATH.length - 1 && (
                <div
                  className={`mt-1 w-0.5 flex-1 min-h-[2rem] ${isPast ? 'bg-green-400' : 'bg-gray-200'}`}
                />
              )}
            </div>

            {/* Content */}
            <div className={`pb-6 pt-1 ${isFuture ? 'opacity-40' : ''}`}>
              <p className={`font-semibold ${isCurrent ? 'text-brand-600' : isPast ? 'text-gray-700' : 'text-gray-400'}`}>
                {step.label}
              </p>
              {(isPast || isCurrent) && (
                <p className="mt-0.5 text-sm text-gray-500">{step.description(order)}</p>
              )}
              {isCurrent && (
                <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-brand-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-500 animate-pulse" />
                  In progress
                </span>
              )}
            </div>
          </div>
        );
      })}

      {/* Cancelled state */}
      {isCancelled && (
        <div className="flex gap-4">
          <div className="flex flex-col items-center">
            <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-red-400 bg-red-50 text-lg">
              ✗
            </div>
          </div>
          <div className="pt-1">
            <p className="font-semibold text-red-600">Order Cancelled</p>
            {order.cancelReason && (
              <p className="mt-0.5 text-sm text-gray-500">{order.cancelReason}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
