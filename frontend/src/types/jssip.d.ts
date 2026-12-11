declare module 'jssip' {
  export class WebSocketInterface {
    constructor(url: string);
  }

  export class UA {
    constructor(config: any);
    on(event: string, handler: (...args: any[]) => void): void;
    start(): void;
    stop(): void;
    call(uri: string, options?: any): any;
    removeAllListeners(): void;
    isRegistered(): boolean;
    isConnected(): boolean;
    register(): void;
    unregister(options?: any): void;
  }

  export function debug(namespace: string): void;

  const JsSIP: {
    WebSocketInterface: typeof WebSocketInterface;
    UA: typeof UA;
    debug: typeof debug;
  };

  export default JsSIP;
}
