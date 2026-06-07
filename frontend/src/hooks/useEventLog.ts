import { useEffect, useRef, useState } from 'react';
import type { Order, OrderStatus } from '../types';
import { getRestaurant } from '../data/restaurants';

export interface SagaEvent {
  id: string;
  orderId: string;
  shortId: string;
  restaurantName: string;
  from: OrderStatus | null;
  to: OrderStatus;
  timestamp: Date;
  detail: string;
  emoji: string;
  kafkaTopic: string;
}

function resolveKafkaTopic(from: OrderStatus | null, to: OrderStatus): string {
  if (!from) return '(HTTP POST /orders)';
  if (to === 'CONFIRMED') return 'payment.settled';
  if (to === 'OUT_FOR_DELIVERY') return 'driver.assigned';
  if (to === 'CANCELLED') return 'payment.failed';
  return 'unknown';
}

function resolveEmoji(from: OrderStatus | null, to: OrderStatus): string {
  if (!from) return '📋';
  if (to === 'CONFIRMED') return '💳';
  if (to === 'OUT_FOR_DELIVERY') return '🛵';
  if (to === 'CANCELLED') return '❌';
  return '📌';
}

function resolveDetail(from: OrderStatus | null, to: OrderStatus, order: Order): string {
  if (!from) return `Placed at ${getRestaurant(order.restaurantId)?.name ?? order.restaurantId} — €${order.totalAmount.toFixed(2)}`;
  if (to === 'CONFIRMED') return 'Payment settled → order confirmed by payment-service';
  if (to === 'OUT_FOR_DELIVERY') return order.driverName
    ? `Driver assigned: ${order.driverName}, ETA ${order.etaMinutes} min`
    : 'Driver assigned by delivery-service';
  if (to === 'CANCELLED') return order.cancelReason
    ? `Cancelled: ${order.cancelReason}`
    : 'Payment declined by payment-service (amount > €200)';
  return `${from} → ${to}`;
}

export function useEventLog(orders: Order[] | undefined) {
  const [events, setEvents] = useState<SagaEvent[]>([]);
  const prevStatusMap = useRef<Map<string, OrderStatus>>(new Map());
  const initialized = useRef(false);

  useEffect(() => {
    if (!orders) return;

    // On first load: snapshot current state without logging — we only want live changes
    if (!initialized.current) {
      orders.forEach((o) => prevStatusMap.current.set(o.id, o.status));
      initialized.current = true;
      return;
    }

    const newEvents: SagaEvent[] = [];
    const now = new Date();

    orders.forEach((order) => {
      const prev = prevStatusMap.current.get(order.id) ?? null;

      if (prev === null || prev !== order.status) {
        newEvents.push({
          id: `${order.id}-${order.status}-${now.getTime()}`,
          orderId: order.id,
          shortId: order.id.slice(0, 8),
          restaurantName: getRestaurant(order.restaurantId)?.name ?? order.restaurantId,
          from: prev,
          to: order.status,
          timestamp: now,
          detail: resolveDetail(prev, order.status, order),
          emoji: resolveEmoji(prev, order.status),
          kafkaTopic: resolveKafkaTopic(prev, order.status),
        });
        prevStatusMap.current.set(order.id, order.status);
      }
    });

    if (newEvents.length > 0) {
      setEvents((prev) => [...newEvents, ...prev].slice(0, 100));
    }
  }, [orders]);

  return { events, clear: () => setEvents([]) };
}
