import axios from 'axios';
import keycloak from '../auth/keycloak';
import type { CreateOrderRequest, Order } from '../types';

const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use(async (config) => {
  if (keycloak.isTokenExpired(30)) {
    await keycloak.updateToken(30);
  }
  if (keycloak.token) {
    config.headers.Authorization = `Bearer ${keycloak.token}`;
  }
  return config;
});

export const ordersApi = {
  create: (req: CreateOrderRequest): Promise<Order> =>
    api.post<Order>('/orders', req).then((r) => r.data),

  getById: (id: string): Promise<Order> =>
    api.get<Order>(`/orders/${id}`).then((r) => r.data),

  listMine: (): Promise<Order[]> =>
    api.get<Order[]>('/orders/mine').then((r) => r.data),
};
