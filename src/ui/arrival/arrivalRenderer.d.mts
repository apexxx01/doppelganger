export interface ArrivalFrame {
  seconds: number;
  aimX: number;
  aimY: number;
  dolly: number;
  calm: boolean;
}

export interface ArrivalRenderer {
  resize(width: number, height: number, pixelRatio: number): void;
  draw(frame: ArrivalFrame): void;
  dispose(): void;
}

export function createArrivalRenderer(canvas: HTMLCanvasElement): ArrivalRenderer | null;
