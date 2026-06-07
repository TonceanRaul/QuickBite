import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { ordersApi } from '../api/orders';
import { RESTAURANTS } from '../data/restaurants';
import type { MenuItem, Restaurant } from '../types';

interface CartItem {
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

const MAX_PAYMENT = 200;

export default function CreateOrderPage() {
  const navigate = useNavigate();
  const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurant | null>(null);
  const [cart, setCart] = useState<Map<string, CartItem>>(new Map());

  const total = Array.from(cart.values()).reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0,
  );
  const willFail = total > MAX_PAYMENT;

  const mutation = useMutation({
    mutationFn: ordersApi.create,
    onSuccess: (order) => navigate(`/orders/${order.id}`),
  });

  function addItem(item: MenuItem) {
    setCart((prev) => {
      const next = new Map(prev);
      const existing = next.get(item.menuItemId);
      if (existing) {
        next.set(item.menuItemId, { ...existing, quantity: existing.quantity + 1 });
      } else {
        next.set(item.menuItemId, {
          menuItemId: item.menuItemId,
          name: item.name,
          quantity: 1,
          unitPrice: item.price,
        });
      }
      return next;
    });
  }

  function removeItem(menuItemId: string) {
    setCart((prev) => {
      const next = new Map(prev);
      const existing = next.get(menuItemId);
      if (!existing) return prev;
      if (existing.quantity <= 1) {
        next.delete(menuItemId);
      } else {
        next.set(menuItemId, { ...existing, quantity: existing.quantity - 1 });
      }
      return next;
    });
  }

  function submit() {
    if (!selectedRestaurant || cart.size === 0) return;
    mutation.mutate({
      restaurantId: selectedRestaurant.id,
      items: Array.from(cart.values()),
    });
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex items-center gap-3">
        <button onClick={() => navigate('/orders')} className="btn-secondary py-1.5 px-3 text-xs">
          ← Back
        </button>
        <h1 className="text-2xl font-bold text-gray-900">New Order</h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left — restaurant & menu */}
        <div className="lg:col-span-2 space-y-5">
          {/* Restaurant picker */}
          <div className="card p-5">
            <h2 className="mb-4 font-semibold text-gray-900">Choose a restaurant</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {RESTAURANTS.map((r) => (
                <button
                  key={r.id}
                  onClick={() => {
                    setSelectedRestaurant(r);
                    setCart(new Map());
                  }}
                  className={`flex items-start gap-3 rounded-xl border-2 p-4 text-left transition ${
                    selectedRestaurant?.id === r.id
                      ? 'border-brand-500 bg-brand-50'
                      : 'border-gray-100 hover:border-gray-200'
                  }`}
                >
                  <span className="text-3xl">{r.emoji}</span>
                  <div>
                    <p className="font-semibold text-gray-900">{r.name}</p>
                    <p className="text-xs text-gray-500">
                      {r.cuisine} · ⭐ {r.rating} · 🕐 {r.deliveryTime} min
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Menu */}
          {selectedRestaurant && (
            <div className="card p-5">
              <h2 className="mb-4 font-semibold text-gray-900">
                {selectedRestaurant.name} menu
              </h2>
              <div className="space-y-3">
                {selectedRestaurant.items.map((item) => {
                  const qty = cart.get(item.menuItemId)?.quantity ?? 0;
                  return (
                    <div key={item.menuItemId} className="flex items-center justify-between gap-4 rounded-xl border border-gray-100 p-3">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{item.emoji}</span>
                        <div>
                          <p className="font-medium text-gray-900">{item.name}</p>
                          <p className="text-xs text-gray-500">{item.description}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm font-semibold text-gray-700">
                          €{item.price.toFixed(2)}
                        </span>
                        {qty > 0 ? (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => removeItem(item.menuItemId)}
                              className="flex h-7 w-7 items-center justify-center rounded-full border border-gray-200 text-gray-600 hover:bg-gray-100"
                            >
                              −
                            </button>
                            <span className="w-4 text-center text-sm font-semibold">{qty}</span>
                            <button
                              onClick={() => addItem(item)}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-500 text-white hover:bg-brand-600"
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => addItem(item)}
                            className="flex h-7 w-7 items-center justify-center rounded-full border border-brand-500 text-brand-500 hover:bg-brand-50"
                          >
                            +
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right — cart */}
        <div className="lg:col-span-1">
          <div className="card sticky top-20 p-5">
            <h2 className="font-semibold text-gray-900">Your order</h2>

            {cart.size === 0 ? (
              <p className="mt-4 text-sm text-gray-400 text-center py-6">
                Add items from the menu
              </p>
            ) : (
              <div className="mt-4 space-y-2">
                {Array.from(cart.values()).map((item) => (
                  <div key={item.menuItemId} className="flex justify-between text-sm">
                    <span className="text-gray-700">
                      {item.quantity}× {item.name}
                    </span>
                    <span className="font-medium text-gray-900">
                      €{(item.quantity * item.unitPrice).toFixed(2)}
                    </span>
                  </div>
                ))}

                <div className="border-t border-gray-100 pt-3 mt-3">
                  <div className="flex justify-between font-semibold">
                    <span>Total</span>
                    <span className={willFail ? 'text-red-600' : 'text-gray-900'}>
                      €{total.toFixed(2)}
                    </span>
                  </div>
                </div>

                {willFail && (
                  <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700">
                    ⚠️ Orders over €{MAX_PAYMENT} will be automatically declined by the payment service.
                  </div>
                )}

                {mutation.error && (
                  <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700">
                    Failed to place order. Try again.
                  </div>
                )}

                <button
                  onClick={submit}
                  disabled={mutation.isPending || !selectedRestaurant}
                  className="btn-primary mt-2 w-full justify-center"
                >
                  {mutation.isPending ? 'Placing…' : 'Place order'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
