// frontend/src/pages/BookingPage.tsx
// 预订页面 - 主界面

import React, { useState, useEffect, useCallback } from 'react';
import { SeatCanvas } from '../components/SeatMap/SeatCanvas';
import { useBooking } from '../hooks/useBooking';
import { getSeats, getLockedSeats } from '../api/booking';
import { Seat, SeatStatus, BookingStatus, CanvasConfig } from '../types';

// 画布配置
const CANVAS_CONFIG: CanvasConfig = {
  seatSize: 12,    // 座位大小（像素）
  seatGap: 2,      // 间隔
  rows: 50,        // 50排
  cols: 50         // 每排50座
};

// 模拟用户ID和演出ID
const USER_ID = 1;
const EVENT_ID = 1;

export const BookingPage: React.FC = () => {
  const [seats, setSeats] = useState<Seat[]>([]);
  const [loading, setLoading] = useState(true);

  // 使用预订 Hook
  const {
    status,
    orderInfo,
    error,
    selectedSeat,
    lockSeat,
    reset
  } = useBooking({
    userId: USER_ID,
    eventId: EVENT_ID,
    onSuccess: (order) => {
      console.log('Booking successful:', order);
      // 刷新座位状态
      fetchSeats();
    },
    onError: (err) => {
      console.error('Booking failed:', err);
    }
  });

  // 获取座位数据
  const fetchSeats = useCallback(async () => {
    try {
      // 从 MySQL 获取基础座位数据
      const dbSeats = await getSeats(EVENT_ID);

      // 从 Redis 获取实时锁定状态
      const lockedSeats = await getLockedSeats(EVENT_ID);
      const lockedSet = new Set(lockedSeats.map(s => `${s.row}-${s.col}`));

      // 合并状态：Redis 锁定优先
      const mergedSeats = dbSeats.map(seat => ({
        ...seat,
        status: lockedSet.has(`${seat.rowNum}-${seat.colNum}`)
          ? SeatStatus.LOCKED
          : seat.status
      }));

      setSeats(mergedSeats);
    } catch (err) {
      console.error('Failed to fetch seats:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // 初始加载
  useEffect(() => {
    fetchSeats();

    // 定时刷新座位状态（每10秒）
    const interval = setInterval(fetchSeats, 10000);
    return () => clearInterval(interval);
  }, [fetchSeats]);

  // 处理座位点击
  const handleSeatClick = useCallback((row: number, col: number, seat: Seat | null) => {
    if (status !== BookingStatus.IDLE) return;

    // 只能选择可用座位
    if (seat && seat.status !== SeatStatus.AVAILABLE) {
      alert('This seat is not available');
      return;
    }

    // 确认选座
    const confirmed = window.confirm(
      `Confirm booking:\nRow ${row}, Seat ${col}\nPrice: ${seat?.price || 'N/A'}`
    );

    if (confirmed) {
      lockSeat(row, col);
    }
  }, [status, lockSeat]);

  // 渲染状态指示器
  const renderStatusIndicator = () => {
    switch (status) {
      case BookingStatus.LOCKING:
        return (
          <div className="status-indicator locking">
            <div className="spinner"></div>
            <span>Locking seat...</span>
          </div>
        );
      case BookingStatus.QUEUING:
        return (
          <div className="status-indicator queuing">
            <div className="spinner"></div>
            <span>Processing order... Please wait</span>
          </div>
        );
      case BookingStatus.SUCCESS:
        return (
          <div className="status-indicator success">
            <span>Booking successful!</span>
            <div className="order-info">
              <p>Order No: {orderInfo?.orderNo}</p>
              <p>Amount: ${orderInfo?.amount}</p>
              <p>Please complete payment before: {orderInfo?.timeoutTime}</p>
            </div>
            <button onClick={reset}>Book Another Seat</button>
          </div>
        );
      case BookingStatus.FAILED:
        return (
          <div className="status-indicator failed">
            <span>Booking failed: {error}</span>
            <button onClick={reset}>Try Again</button>
          </div>
        );
      default:
        return null;
    }
  };

  if (loading) {
    return <div className="loading">Loading seat map...</div>;
  }

  return (
    <div className="booking-page">
      <h1>TitanTicket - Select Your Seat</h1>

      <div className="event-info">
        <h2>Test Concert</h2>
        <p>Date: 2024-06-01 20:00</p>
        <p>Venue: National Stadium</p>
      </div>

      {/* 状态指示器 */}
      {renderStatusIndicator()}

      {/* 座位图 */}
      <SeatCanvas
        seats={seats}
        config={CANVAS_CONFIG}
        selectedSeat={selectedSeat}
        onSeatClick={handleSeatClick}
        disabled={status !== BookingStatus.IDLE}
      />

      {/* 选中座位信息 */}
      {selectedSeat && status === BookingStatus.IDLE && (
        <div className="selected-info">
          Selected: Row {selectedSeat.row}, Seat {selectedSeat.col}
        </div>
      )}

      <style>{`
        .booking-page {
          max-width: 900px;
          margin: 0 auto;
          padding: 20px;
          font-family: Arial, sans-serif;
        }

        h1 {
          text-align: center;
          color: #333;
        }

        .event-info {
          text-align: center;
          margin-bottom: 20px;
          padding: 15px;
          background: #f5f5f5;
          border-radius: 8px;
        }

        .event-info h2 {
          margin: 0 0 10px 0;
        }

        .event-info p {
          margin: 5px 0;
          color: #666;
        }

        .status-indicator {
          padding: 20px;
          border-radius: 8px;
          margin-bottom: 20px;
          text-align: center;
        }

        .status-indicator.locking,
        .status-indicator.queuing {
          background: #fff3cd;
          border: 1px solid #ffc107;
        }

        .status-indicator.success {
          background: #d4edda;
          border: 1px solid #28a745;
        }

        .status-indicator.failed {
          background: #f8d7da;
          border: 1px solid #dc3545;
        }

        .spinner {
          display: inline-block;
          width: 20px;
          height: 20px;
          border: 3px solid #f3f3f3;
          border-top: 3px solid #3498db;
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin-right: 10px;
          vertical-align: middle;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        .order-info {
          margin: 15px 0;
          text-align: left;
          display: inline-block;
        }

        .order-info p {
          margin: 5px 0;
        }

        button {
          padding: 10px 20px;
          background: #2196F3;
          color: white;
          border: none;
          border-radius: 4px;
          cursor: pointer;
          font-size: 14px;
        }

        button:hover {
          background: #1976D2;
        }

        .selected-info {
          text-align: center;
          padding: 10px;
          background: #e3f2fd;
          border-radius: 4px;
          margin-top: 10px;
        }

        .loading {
          text-align: center;
          padding: 50px;
          font-size: 18px;
          color: #666;
        }
      `}</style>
    </div>
  );
};

export default BookingPage;
