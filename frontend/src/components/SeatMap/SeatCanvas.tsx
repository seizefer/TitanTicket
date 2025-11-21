// frontend/src/components/SeatMap/SeatCanvas.tsx
// Canvas 座位图组件 - 高性能渲染 2500+ 座位

import React, { useRef, useEffect, useCallback, useMemo } from 'react';
import { Seat, SeatStatus, CanvasConfig } from '../../types';

interface SeatCanvasProps {
  seats: Seat[];
  config: CanvasConfig;
  selectedSeat: { row: number; col: number } | null;
  onSeatClick: (row: number, col: number, seat: Seat | null) => void;
  disabled?: boolean;
}

// 座位颜色配置
const SEAT_COLORS = {
  [SeatStatus.AVAILABLE]: '#4CAF50',   // 绿色 - 可选
  [SeatStatus.LOCKED]: '#FFC107',       // 黄色 - 已锁定
  [SeatStatus.SOLD]: '#9E9E9E',         // 灰色 - 已售
  SELECTED: '#2196F3',                  // 蓝色 - 当前选中
  HOVER: '#81C784'                      // 浅绿 - 悬停
};

export const SeatCanvas: React.FC<SeatCanvasProps> = ({
  seats,
  config,
  selectedSeat,
  onSeatClick,
  disabled = false
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hoveredSeatRef = useRef<{ row: number; col: number } | null>(null);

  // 创建座位矩阵映射，O(1) 查询
  const seatMap = useMemo(() => {
    const map = new Map<string, Seat>();
    seats.forEach(seat => {
      map.set(`${seat.rowNum}-${seat.colNum}`, seat);
    });
    return map;
  }, [seats]);

  // 计算画布尺寸
  const canvasWidth = config.cols * (config.seatSize + config.seatGap) + config.seatGap;
  const canvasHeight = config.rows * (config.seatSize + config.seatGap) + config.seatGap;

  // 将像素坐标转换为座位坐标
  const pixelToSeat = useCallback((x: number, y: number): { row: number; col: number } | null => {
    const col = Math.floor(x / (config.seatSize + config.seatGap));
    const row = Math.floor(y / (config.seatSize + config.seatGap));

    // 检查是否在座位方块内（排除间隔区域）
    const seatX = col * (config.seatSize + config.seatGap) + config.seatGap;
    const seatY = row * (config.seatSize + config.seatGap) + config.seatGap;

    if (
      x >= seatX && x < seatX + config.seatSize &&
      y >= seatY && y < seatY + config.seatSize &&
      row >= 0 && row < config.rows &&
      col >= 0 && col < config.cols
    ) {
      return { row: row + 1, col: col + 1 }; // 转换为1-based索引
    }
    return null;
  }, [config]);

  // 绘制单个座位
  const drawSeat = useCallback((
    ctx: CanvasRenderingContext2D,
    row: number,  // 1-based
    col: number,  // 1-based
    color: string
  ) => {
    const x = (col - 1) * (config.seatSize + config.seatGap) + config.seatGap;
    const y = (row - 1) * (config.seatSize + config.seatGap) + config.seatGap;

    // 绘制圆角矩形
    const radius = 2;
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + config.seatSize - radius, y);
    ctx.quadraticCurveTo(x + config.seatSize, y, x + config.seatSize, y + radius);
    ctx.lineTo(x + config.seatSize, y + config.seatSize - radius);
    ctx.quadraticCurveTo(x + config.seatSize, y + config.seatSize, x + config.seatSize - radius, y + config.seatSize);
    ctx.lineTo(x + radius, y + config.seatSize);
    ctx.quadraticCurveTo(x, y + config.seatSize, x, y + config.seatSize - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();

    ctx.fillStyle = color;
    ctx.fill();
  }, [config]);

  // 完整绘制所有座位
  const drawAllSeats = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 清空画布
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    // 绘制所有座位
    for (let row = 1; row <= config.rows; row++) {
      for (let col = 1; col <= config.cols; col++) {
        const seat = seatMap.get(`${row}-${col}`);
        let color = SEAT_COLORS[SeatStatus.AVAILABLE];

        if (seat) {
          color = SEAT_COLORS[seat.status];
        }

        // 检查是否为选中状态
        if (selectedSeat && selectedSeat.row === row && selectedSeat.col === col) {
          color = SEAT_COLORS.SELECTED;
        }

        // 检查是否为悬停状态
        if (hoveredSeatRef.current &&
            hoveredSeatRef.current.row === row &&
            hoveredSeatRef.current.col === col &&
            (!seat || seat.status === SeatStatus.AVAILABLE)) {
          color = SEAT_COLORS.HOVER;
        }

        drawSeat(ctx, row, col, color);
      }
    }
  }, [config, seatMap, selectedSeat, canvasWidth, canvasHeight, drawSeat]);

  // 初始绘制和数据更新时重绘
  useEffect(() => {
    drawAllSeats();
  }, [drawAllSeats]);

  // 处理点击事件
  const handleClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (disabled) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const seatPos = pixelToSeat(x, y);
    if (seatPos) {
      const seat = seatMap.get(`${seatPos.row}-${seatPos.col}`);

      // 只允许点击可选座位
      if (!seat || seat.status === SeatStatus.AVAILABLE) {
        onSeatClick(seatPos.row, seatPos.col, seat || null);
      }
    }
  }, [disabled, pixelToSeat, seatMap, onSeatClick]);

  // 处理鼠标移动（悬停效果）
  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (disabled) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const seatPos = pixelToSeat(x, y);
    const prevHovered = hoveredSeatRef.current;

    if (seatPos) {
      // 检查是否变化
      if (!prevHovered || prevHovered.row !== seatPos.row || prevHovered.col !== seatPos.col) {
        hoveredSeatRef.current = seatPos;

        // 使用 requestAnimationFrame 优化重绘
        requestAnimationFrame(() => {
          drawAllSeats();
        });
      }
    } else if (prevHovered) {
      hoveredSeatRef.current = null;
      requestAnimationFrame(() => {
        drawAllSeats();
      });
    }

    // 更新光标样式
    const seat = seatPos ? seatMap.get(`${seatPos.row}-${seatPos.col}`) : null;
    if (seatPos && (!seat || seat.status === SeatStatus.AVAILABLE)) {
      canvas.style.cursor = 'pointer';
    } else {
      canvas.style.cursor = 'default';
    }
  }, [disabled, pixelToSeat, seatMap, drawAllSeats]);

  // 鼠标离开画布
  const handleMouseLeave = useCallback(() => {
    if (hoveredSeatRef.current) {
      hoveredSeatRef.current = null;
      requestAnimationFrame(() => {
        drawAllSeats();
      });
    }
  }, [drawAllSeats]);

  return (
    <div className="seat-canvas-container" style={{ overflow: 'auto', maxWidth: '100%' }}>
      {/* 舞台标识 */}
      <div style={{
        textAlign: 'center',
        padding: '10px',
        background: '#333',
        color: '#fff',
        marginBottom: '10px',
        borderRadius: '4px'
      }}>
        STAGE
      </div>

      <canvas
        ref={canvasRef}
        width={canvasWidth}
        height={canvasHeight}
        onClick={handleClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          border: '1px solid #ddd',
          borderRadius: '4px'
        }}
      />

      {/* 图例 */}
      <div style={{ display: 'flex', gap: '20px', marginTop: '10px', justifyContent: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <span style={{ width: '16px', height: '16px', background: SEAT_COLORS[SeatStatus.AVAILABLE], borderRadius: '2px' }}></span>
          <span>Available</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <span style={{ width: '16px', height: '16px', background: SEAT_COLORS[SeatStatus.LOCKED], borderRadius: '2px' }}></span>
          <span>Locked</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <span style={{ width: '16px', height: '16px', background: SEAT_COLORS[SeatStatus.SOLD], borderRadius: '2px' }}></span>
          <span>Sold</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <span style={{ width: '16px', height: '16px', background: SEAT_COLORS.SELECTED, borderRadius: '2px' }}></span>
          <span>Selected</span>
        </div>
      </div>
    </div>
  );
};

export default SeatCanvas;
