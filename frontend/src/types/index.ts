// frontend/src/types/index.ts
// TypeScript 类型定义

// 座位状态枚举
export enum SeatStatus {
  AVAILABLE = 0,    // 可选
  LOCKED = 1,       // 已锁定
  SOLD = 2          // 已售
}

// 座位数据
export interface Seat {
  id: number;
  eventId: number;
  section: string;
  rowNum: number;
  colNum: number;
  price: number;
  status: SeatStatus;
}

// 预订状态
export enum BookingStatus {
  IDLE = 'IDLE',
  LOCKING = 'LOCKING',
  QUEUING = 'QUEUING',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED'
}

// 订单状态
export interface OrderStatus {
  status: string;
  orderNo?: string;
  amount?: number;
  timeoutTime?: string;
  message?: string;
}

// 锁定座位请求
export interface LockSeatRequest {
  event_id: number;
  row: number;
  col: number;
}

// 锁定座位响应
export interface LockSeatResponse {
  success: boolean;
  message: string;
  orderId?: string;
}

// Canvas 渲染配置
export interface CanvasConfig {
  seatSize: number;      // 座位方块大小
  seatGap: number;       // 座位间隔
  rows: number;          // 总排数
  cols: number;          // 每排座位数
}
