import type { Cleanup, Scope } from "./scope.ts";

interface Entry<T> {
  refs: number;
  ready: Promise<T>;
  free?: Cleanup;
}

/**
 * 同一管理器内按键共享加载任务和结果。对象键按引用比较，跨模块复用时可选稳定的字符串键。
 * 持有者通过 Scope 归还引用；最后一个持有者退出后才调用 destroy。
 */
export class AssetManager<Key, T> {
  #entries = new Map<Key, Entry<T>>();
  #load: (key: Key) => T | Promise<T>;
  #destroy: (value: T) => void;

  constructor(load: (key: Key) => T | Promise<T>, destroy: (value: T) => void) {
    this.#load = load;
    this.#destroy = destroy;
  }

  /** 正在加载或仍被持有的不同资源数，不是引用总数。 */
  get size(): number { return this.#entries.size; }

  /**
   * 去重后并行申请。progress 按成功完成顺序通知，结果 Map 按首次出现的键排序。
   * 任一加载失败、进度回调抛错或持有者退出时，本组整体释放，不撤销其他组的引用。
   */
  async acquireGroup(scope: Scope, keys: Iterable<Key>,
    progress?: (loaded: number, total: number, key: Key) => void): Promise<ReadonlyMap<Key, T>> {
    const unique = [...new Set(keys)];
    if (scope.closed) throw new Error("Asset owner disposed");
    if (!unique.length) return new Map();
    const group = scope.child();
    let loaded = 0;
    let settled = false;
    let detach!: Cleanup;
    const cancelled = new Promise<never>((_, reject) => {
      // 即使底层请求没有取消接口，作用域关闭也能让调用方立即结束等待。
      detach = group.defer(() => {
        if (!settled) reject(new Error("Asset owner disposed"));
      });
    });
    try {
      const tasks = unique.map(async key => {
        const value = await this.acquire(group, key);
        if (!group.closed) progress?.(++loaded, unique.length, key);
        return [key, value] as const;
      });
      const entries = await Promise.race([Promise.all(tasks), cancelled]);
      if (group.closed) throw new Error("Asset owner disposed");
      return new Map(entries);
    } catch (error) {
      try { group.dispose(); } catch (cleanup) {
        throw new AggregateError([error, cleanup], "Asset group load and cleanup failed");
      }
      throw error;
    } finally {
      settled = true;
      detach();
    }
  }

  #create(key: Key): Entry<T> {
    const entry: Entry<T> = {
      refs: 0,
      ready: Promise.resolve().then(() => this.#load(key)).then(value => {
        // 全部引用都可能在加载完成前归还；迟到的结果不能重新放回缓存。
        if (entry.refs === 0) this.#destroy(value);
        else entry.free = () => this.#destroy(value);
        return value;
      }, error => {
        // 同一个键可能已开始新一轮加载，旧请求的失败不能删除新条目。
        if (this.#entries.get(key) === entry) this.#entries.delete(key);
        throw error;
      }),
    };
    this.#entries.set(key, entry);
    return entry;
  }

  /** 申请一次引用。先登记释放再等待，失败后允许同键重试；不要手动销毁返回的共享资源。 */
  async acquire(scope: Scope, key: Key): Promise<T> {
    if (scope.closed) throw new Error("Asset owner disposed");
    const entry = this.#entries.get(key) ?? this.#create(key);
    entry.refs++;
    const release = scope.defer(() => {
      if (--entry.refs !== 0) return;
      if (this.#entries.get(key) === entry) this.#entries.delete(key);
      entry.free?.();
    });
    try {
      const asset = await entry.ready;
      if (scope.closed) throw new Error("Asset owner disposed");
      return asset;
    } catch (error) {
      release();
      throw error;
    }
  }
}
