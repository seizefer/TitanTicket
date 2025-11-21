// frontend/src/hooks/useInterval.ts
// 轮询 Hook - 用于定时查询订单状态

import { useEffect, useRef } from 'react';

/**
 * useInterval Hook
 * 实现可控制的定时器
 *
 * @param callback 回调函数
 * @param delay 间隔时间（毫秒），null 表示暂停
 */
export function useInterval(callback: () => void, delay: number | null) {
  const savedCallback = useRef<() => void>();

  // 保存最新的回调函数
  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  // 设置定时器
  useEffect(() => {
    function tick() {
      savedCallback.current?.();
    }

    if (delay !== null) {
      const id = setInterval(tick, delay);
      return () => clearInterval(id);
    }
  }, [delay]);
}

export default useInterval;
