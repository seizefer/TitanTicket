// frontend/src/hooks/useBooking.ts
// 预订状态管理 Hook

import { useState, useCallback } from 'react';
import { BookingStatus, OrderStatus } from '../types';
import { lockSeat, getOrderStatus } from '../api/booking';
import { useInterval } from './useInterval';

interface UseBookingOptions {
  userId: number;
  eventId: number;
  onSuccess?: (orderStatus: OrderStatus) => void;
  onError?: (error: string) => void;
}

interface UseBookingReturn {
  status: BookingStatus;
  orderInfo: OrderStatus | null;
  error: string | null;
  selectedSeat: { row: number; col: number } | null;
  lockSeat: (row: number, col: number) => Promise<void>;
  reset: () => void;
}

export function useBooking({
  userId,
  eventId,
  onSuccess,
  onError
}: UseBookingOptions): UseBookingReturn {
  const [status, setStatus] = useState<BookingStatus>(BookingStatus.IDLE);
  const [orderInfo, setOrderInfo] = useState<OrderStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedSeat, setSelectedSeat] = useState<{ row: number; col: number } | null>(null);

  // 轮询订单状态
  const pollOrderStatus = useCallback(async () => {
    if (!selectedSeat) return;

    try {
      const result = await getOrderStatus(userId, eventId, selectedSeat.row, selectedSeat.col);

      if (result.status === 'PENDING_PAYMENT') {
        // 订单创建成功
        setOrderInfo(result);
        setStatus(BookingStatus.SUCCESS);
        onSuccess?.(result);
      } else if (result.status === 'CANCELLED' || result.status === 'FAILED') {
        // 订单失败
        setError(result.message || 'Booking failed');
        setStatus(BookingStatus.FAILED);
        onError?.(result.message || 'Booking failed');
      }
      // PROCESSING 状态继续轮询
    } catch (err) {
      console.error('Error polling order status:', err);
      // 网络错误不中断轮询
    }
  }, [userId, eventId, selectedSeat, onSuccess, onError]);

  // 使用 useInterval 实现轮询
  // 只在 QUEUING 状态时启用，间隔 1 秒
  useInterval(
    pollOrderStatus,
    status === BookingStatus.QUEUING ? 1000 : null
  );

  // 锁定座位
  const handleLockSeat = useCallback(async (row: number, col: number) => {
    setStatus(BookingStatus.LOCKING);
    setError(null);
    setSelectedSeat({ row, col });

    try {
      const response = await lockSeat({ event_id: eventId, row, col });

      if (response.success) {
        // 锁定成功，开始轮询
        setStatus(BookingStatus.QUEUING);
      } else {
        // 锁定失败（座位已被占）
        setError(response.message);
        setStatus(BookingStatus.FAILED);
        onError?.(response.message);
      }
    } catch (err: any) {
      const errorMsg = err.response?.data?.message || 'Network error';
      setError(errorMsg);
      setStatus(BookingStatus.FAILED);
      onError?.(errorMsg);
    }
  }, [eventId, onError]);

  // 重置状态
  const reset = useCallback(() => {
    setStatus(BookingStatus.IDLE);
    setOrderInfo(null);
    setError(null);
    setSelectedSeat(null);
  }, []);

  return {
    status,
    orderInfo,
    error,
    selectedSeat,
    lockSeat: handleLockSeat,
    reset
  };
}

export default useBooking;
