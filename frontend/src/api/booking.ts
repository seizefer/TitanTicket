// frontend/src/api/booking.ts
// API 客户端

import axios from 'axios';
import { LockSeatRequest, LockSeatResponse, OrderStatus, Seat } from '../types';

// 创建 axios 实例
const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// 请求拦截器 - 添加认证 token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * 锁定座位
 * 调用 Go 网关
 */
export async function lockSeat(request: LockSeatRequest): Promise<LockSeatResponse> {
  const response = await api.post<LockSeatResponse>('/lock_seat', request);
  return response.data;
}

/**
 * 获取订单状态
 * 调用 Java 服务
 */
export async function getOrderStatus(
  userId: number,
  eventId: number,
  row: number,
  col: number
): Promise<OrderStatus> {
  const response = await api.get<OrderStatus>('/order/status', {
    params: { userId, eventId, row, col },
    baseURL: 'http://localhost:8081/api' // 直接调用 Java 服务
  });
  return response.data;
}

/**
 * 获取演出所有座位
 */
export async function getSeats(eventId: number): Promise<Seat[]> {
  const response = await api.get<Seat[]>(`/order/seats/${eventId}`, {
    baseURL: 'http://localhost:8081/api'
  });
  return response.data;
}

/**
 * 获取实时锁定的座位（从 Redis）
 */
export async function getLockedSeats(eventId: number): Promise<Array<{ row: number; col: number }>> {
  const response = await api.get(`/seats/${eventId}`);
  return response.data.locked_seats || [];
}

/**
 * 取消订单
 */
export async function cancelOrder(orderId: number, userId: number): Promise<{ success: boolean; message: string }> {
  const response = await api.post('/order/cancel', null, {
    params: { orderId, userId },
    baseURL: 'http://localhost:8081/api'
  });
  return response.data;
}

export default api;
